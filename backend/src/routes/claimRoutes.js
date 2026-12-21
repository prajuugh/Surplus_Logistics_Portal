const express = require('express');
const { pool, withTransaction, syncExpiredListings } = require('../config/db');
const { authenticate, requireRole, requireVerifiedNgo } = require('../middleware/auth');
const { createNotification, notifyRole } = require('../services/notificationService');

const router = express.Router();

// Claim an available, unexpired food listing atomically (FR-09, FR-10, FR-16, Business Rules 2, 6, 7, 10)
router.post('/', authenticate, requireVerifiedNgo, async (req, res, next) => {
  try {
    const { listingId, notes } = req.body;
    const numericListingId = Number(listingId);

    if (!Number.isInteger(numericListingId)) {
      return res.status(400).json({ error: 'Valid listingId is required.' });
    }

    const claimRecord = await withTransaction(async (conn) => {
      await syncExpiredListings(conn);

      const [rows] = await conn.query(
        'SELECT id, donor_id, food_name, quantity, unit, status, collection_deadline FROM food_listings WHERE id = ? FOR UPDATE',
        [numericListingId]
      );

      if (rows.length === 0) {
        const err = new Error('Food listing not found.');
        err.status = 404;
        throw err;
      }

      const listing = rows[0];

      if (new Date(listing.collection_deadline) <= new Date()) {
        if (listing.status === 'Available') {
          await conn.query("UPDATE food_listings SET status = 'Expired' WHERE id = ?", [listing.id]);
        }
        const err = new Error('This listing has expired and can no longer be claimed.');
        err.status = 409;
        throw err;
      }

      if (listing.status !== 'Available') {
        const err = new Error(`Listing is no longer available (current status: ${listing.status}).`);
        err.status = 409;
        throw err;
      }

      // Atomic conditional update to strictly guarantee no duplicate claims
      const [updateRes] = await conn.query(
        `UPDATE food_listings
         SET status = 'Claimed', updated_at = NOW()
         WHERE id = ? AND status = 'Available' AND collection_deadline > NOW()`,
        [numericListingId]
      );

      if (updateRes.affectedRows !== 1) {
        const err = new Error('Listing was just claimed by another organization.');
        err.status = 409;
        throw err;
      }

      const [claimRes] = await conn.query(
        `INSERT INTO claim_requests (listing_id, ngo_id, organization_id, claim_status, notes)
         VALUES (?, ?, ?, 'Active', ?)`,
        [
          numericListingId,
          req.user.id,
          req.user.organization_id,
          notes ? notes.trim() : null,
        ]
      );

      await createNotification(
        {
          recipientId: listing.donor_id,
          title: 'Food Listing Claimed',
          message: `${req.user.organization_name} claimed "${listing.food_name}" (${listing.quantity} ${listing.unit}).`,
          type: 'claim',
          relatedListingId: listing.id,
        },
        conn
      );

      await notifyRole(
        'admin',
        {
          title: 'Claim Needs Volunteer Assignment',
          message: `${req.user.organization_name} claimed "${listing.food_name}". Please assign a volunteer for pickup.`,
          type: 'claim',
          relatedListingId: listing.id,
        },
        conn
      );

      return {
        claimId: claimRes.insertId,
        listingId: listing.id,
        status: 'Claimed',
      };
    });

    res.status(201).json({
      message: 'Food listing claimed successfully. Awaiting volunteer assignment.',
      claim: claimRecord,
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
});

// Get claims belonging to logged-in NGO (FR-15)
router.get('/my', authenticate, requireRole('ngo'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT
        cr.id AS claim_id, cr.listing_id, cr.claim_time, cr.claim_status, cr.notes, cr.confirmed_at,
        fl.food_name, fl.quantity, fl.unit, fl.prepared_at, fl.collection_deadline,
        fl.pickup_location, fl.latitude, fl.longitude, fl.storage_notes, fl.status AS listing_status,
        fc.name AS category_name,
        COALESCE(donor_org.organization_name, donor.name) AS donor_display_name,
        donor.phone AS donor_phone,
        donor.email AS donor_email,
        pl.id AS pickup_id, pl.volunteer_id, pl.assignment_time, pl.pickup_time, pl.delivery_time,
        pl.pickup_notes, pl.status AS pickup_status,
        vol.name AS volunteer_name, vol.phone AS volunteer_phone
      FROM claim_requests cr
      INNER JOIN food_listings fl ON fl.id = cr.listing_id
      INNER JOIN food_categories fc ON fc.id = fl.category_id
      INNER JOIN users donor ON donor.id = fl.donor_id
      LEFT JOIN organizations donor_org ON donor_org.user_id = donor.id
      LEFT JOIN pickup_logistics pl ON pl.claim_id = cr.id
      LEFT JOIN users vol ON vol.id = pl.volunteer_id
      WHERE cr.ngo_id = ?
      ORDER BY cr.claim_time DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// Confirm delivery receipt (FR-13, US-09)
router.post('/:id/confirm-delivery', authenticate, requireRole('ngo'), async (req, res, next) => {
  try {
    const claimId = Number(req.params.id);

    await withTransaction(async (conn) => {
      const [rows] = await conn.query(
        `SELECT cr.*, fl.donor_id, fl.food_name, fl.status AS listing_status,
                pl.id AS pickup_id, pl.volunteer_id
         FROM claim_requests cr
         INNER JOIN food_listings fl ON fl.id = cr.listing_id
         LEFT JOIN pickup_logistics pl ON pl.claim_id = cr.id
         WHERE cr.id = ?
         FOR UPDATE`,
        [claimId]
      );

      if (rows.length === 0) {
        const err = new Error('Claim record not found.');
        err.status = 404;
        throw err;
      }

      const claim = rows[0];
      if (claim.ngo_id !== req.user.id) {
        const err = new Error('You can only confirm delivery for your own organization claims.');
        err.status = 403;
        throw err;
      }

      if (claim.claim_status === 'Completed') {
        const err = new Error('Delivery has already been confirmed for this claim.');
        err.status = 409;
        throw err;
      }

      if (!['Picked Up', 'Delivered', 'Assigned'].includes(claim.listing_status)) {
        const err = new Error(`Delivery cannot be confirmed when listing status is "${claim.listing_status}".`);
        err.status = 409;
        throw err;
      }

      await conn.query(
        "UPDATE claim_requests SET claim_status = 'Completed', confirmed_at = NOW() WHERE id = ?",
        [claimId]
      );

      await conn.query(
        "UPDATE food_listings SET status = 'Delivered', updated_at = NOW() WHERE id = ?",
        [claim.listing_id]
      );

      if (claim.pickup_id) {
        await conn.query(
          "UPDATE pickup_logistics SET status = 'Delivered', delivery_time = COALESCE(delivery_time, NOW()) WHERE id = ?",
          [claim.pickup_id]
        );
      }

      await createNotification(
        {
          recipientId: claim.donor_id,
          title: 'Donation Delivered & Confirmed',
          message: `${req.user.organization_name} confirmed receipt of "${claim.food_name}". Thank you for preventing food waste!`,
          type: 'delivery',
          relatedListingId: claim.listing_id,
        },
        conn
      );

      if (claim.volunteer_id) {
        await createNotification(
          {
            recipientId: claim.volunteer_id,
            title: 'Delivery Receipt Confirmed',
            message: `${req.user.organization_name} confirmed receipt of "${claim.food_name}".`,
            type: 'delivery',
            relatedListingId: claim.listing_id,
          },
          conn
        );
      }
    });

    res.json({ message: 'Delivery confirmed and donation closed.' });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
});

module.exports = router;
