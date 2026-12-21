const express = require('express');
const { pool, withTransaction, syncExpiredListings } = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');
const { createNotification } = require('../services/notificationService');

const router = express.Router();

router.use(authenticate, requireRole('admin'));

// List all NGO organizations for verification (FR-04)
router.get('/ngos', async (req, res, next) => {
  try {
    const [ngos] = await pool.query(
      `SELECT
        o.*,
        u.name AS owner_name,
        u.email AS owner_email,
        u.account_status,
        (SELECT COUNT(*) FROM claim_requests cr WHERE cr.organization_id = o.id) AS total_claims
       FROM organizations o
       INNER JOIN users u ON u.id = o.user_id
       WHERE o.org_type = 'ngo'
       ORDER BY
         CASE o.verification_status
           WHEN 'pending' THEN 0
           WHEN 'verified' THEN 1
           ELSE 2
         END,
         o.created_at DESC`
    );

    const [logs] = await pool.query(
      `SELECT vl.*, o.organization_name, rev.name AS reviewer_name
       FROM verification_logs vl
       INNER JOIN organizations o ON o.id = vl.organization_id
       INNER JOIN users rev ON rev.id = vl.reviewer_id
       ORDER BY vl.decision_time DESC
       LIMIT 30`
    );

    res.json({ ngos, logs });
  } catch (err) {
    next(err);
  }
});

// Verify or reject NGO (FR-04, US-04, Business Rule 8)
router.patch('/ngos/:orgId/verify', async (req, res, next) => {
  try {
    const orgId = Number(req.params.orgId);
    const { decision, remarks } = req.body;

    if (!['verified', 'rejected', 'pending'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be verified, rejected, or pending.' });
    }

    await withTransaction(async (conn) => {
      const [rows] = await conn.query('SELECT * FROM organizations WHERE id = ? FOR UPDATE', [orgId]);
      if (rows.length === 0) {
        const err = new Error('Organization not found.');
        err.status = 404;
        throw err;
      }

      const org = rows[0];
      await conn.query('UPDATE organizations SET verification_status = ? WHERE id = ?', [decision, orgId]);

      await conn.query(
        'INSERT INTO verification_logs (organization_id, reviewer_id, decision, remarks) VALUES (?, ?, ?, ?)',
        [orgId, req.user.id, decision, remarks ? remarks.trim() : null]
      );

      await createNotification(
        {
          recipientId: org.user_id,
          title: decision === 'verified' ? 'NGO Account Verified' : `NGO Verification: ${decision}`,
          message:
            decision === 'verified'
              ? `Congratulations! ${org.organization_name} is now verified and can claim surplus food listings.`
              : `Your organization verification status was updated to "${decision}".` +
                (remarks ? ` Remarks: ${remarks.trim()}` : ''),
          type: 'verification',
        },
        conn
      );
    });

    res.json({ message: `Organization status updated to ${decision}.` });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
});

// Claims & volunteer assignment data (FR-11, US-07)
router.get('/assignments', async (req, res, next) => {
  try {
    const [claims] = await pool.query(
      `SELECT
        cr.id AS claim_id, cr.listing_id, cr.claim_time, cr.claim_status, cr.notes,
        fl.food_name, fl.quantity, fl.unit, fl.collection_deadline, fl.pickup_location, fl.status AS listing_status,
        COALESCE(donor_org.organization_name, donor.name) AS donor_name,
        ngo_org.organization_name AS ngo_name,
        ngo_org.address AS ngo_address,
        pl.id AS pickup_id, pl.volunteer_id, pl.status AS pickup_status, pl.assignment_time,
        vol.name AS volunteer_name
       FROM claim_requests cr
       INNER JOIN food_listings fl ON fl.id = cr.listing_id
       INNER JOIN users donor ON donor.id = fl.donor_id
       LEFT JOIN organizations donor_org ON donor_org.user_id = donor.id
       INNER JOIN organizations ngo_org ON ngo_org.id = cr.organization_id
       LEFT JOIN pickup_logistics pl ON pl.claim_id = cr.id
       LEFT JOIN users vol ON vol.id = pl.volunteer_id
       WHERE cr.claim_status IN ('Active', 'Completed')
       ORDER BY
         CASE WHEN pl.id IS NULL THEN 0 ELSE 1 END,
         cr.claim_time DESC`
    );

    const [volunteers] = await pool.query(
      `SELECT
        u.id, u.name, u.email, u.phone, u.address, u.availability_status,
        (SELECT COUNT(*) FROM pickup_logistics pl WHERE pl.volunteer_id = u.id AND pl.status IN ('Assigned', 'Picked Up')) AS active_tasks
       FROM users u
       WHERE u.role = 'volunteer' AND u.account_status = 'active'
       ORDER BY
         CASE u.availability_status WHEN 'available' THEN 0 WHEN 'busy' THEN 1 ELSE 2 END,
         active_tasks ASC`
    );

    res.json({ claims, volunteers });
  } catch (err) {
    next(err);
  }
});

// Assign volunteer to claimed donation (FR-11, US-07, Business Rule 8)
router.post('/assignments', async (req, res, next) => {
  try {
    const { claimId, volunteerId, pickupNotes } = req.body;
    const numericClaimId = Number(claimId);
    const numericVolunteerId = Number(volunteerId);

    if (!Number.isInteger(numericClaimId) || !Number.isInteger(numericVolunteerId)) {
      return res.status(400).json({ error: 'Valid claimId and volunteerId are required.' });
    }

    await withTransaction(async (conn) => {
      const [claimRows] = await conn.query(
        `SELECT cr.*, fl.donor_id, fl.food_name, fl.pickup_location, fl.status AS listing_status,
                ngo_org.organization_name AS ngo_name
         FROM claim_requests cr
         INNER JOIN food_listings fl ON fl.id = cr.listing_id
         INNER JOIN organizations ngo_org ON ngo_org.id = cr.organization_id
         WHERE cr.id = ?
         FOR UPDATE`,
        [numericClaimId]
      );

      if (claimRows.length === 0) {
        const err = new Error('Claim record not found.');
        err.status = 404;
        throw err;
      }

      const claim = claimRows[0];
      if (claim.listing_status !== 'Claimed' || claim.claim_status !== 'Active') {
        const err = new Error(`Only active claims in "Claimed" status can be assigned (current: ${claim.listing_status}).`);
        err.status = 409;
        throw err;
      }

      const [volRows] = await conn.query(
        "SELECT id, name, role, account_status FROM users WHERE id = ? AND role = 'volunteer' AND account_status = 'active' LIMIT 1",
        [numericVolunteerId]
      );
      if (volRows.length === 0) {
        const err = new Error('Selected user is not an active volunteer.');
        err.status = 400;
        throw err;
      }

      const volunteer = volRows[0];

      const [existingPickup] = await conn.query(
        'SELECT id FROM pickup_logistics WHERE claim_id = ? LIMIT 1',
        [numericClaimId]
      );
      if (existingPickup.length > 0) {
        const err = new Error('A volunteer is already assigned to this claim.');
        err.status = 409;
        throw err;
      }

      await conn.query(
        `INSERT INTO pickup_logistics (claim_id, volunteer_id, assigned_by, pickup_notes, status)
         VALUES (?, ?, ?, ?, 'Assigned')`,
        [numericClaimId, numericVolunteerId, req.user.id, pickupNotes ? pickupNotes.trim() : null]
      );

      await conn.query("UPDATE food_listings SET status = 'Assigned', updated_at = NOW() WHERE id = ?", [
        claim.listing_id,
      ]);

      await createNotification(
        {
          recipientId: numericVolunteerId,
          title: 'New Pickup Assignment',
          message: `You were assigned to pick up "${claim.food_name}" from ${claim.pickup_location} for ${claim.ngo_name}.`,
          type: 'assignment',
          relatedListingId: claim.listing_id,
        },
        conn
      );

      await createNotification(
        {
          recipientId: claim.ngo_id,
          title: 'Volunteer Assigned to Your Claim',
          message: `Volunteer ${volunteer.name} has been assigned to collect "${claim.food_name}".`,
          type: 'assignment',
          relatedListingId: claim.listing_id,
        },
        conn
      );

      await createNotification(
        {
          recipientId: claim.donor_id,
          title: 'Volunteer Assigned for Pickup',
          message: `Volunteer ${volunteer.name} will collect "${claim.food_name}".`,
          type: 'assignment',
          relatedListingId: claim.listing_id,
        },
        conn
      );
    });

    res.status(201).json({ message: 'Volunteer assigned successfully.' });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
});

// User management
router.get('/users', async (req, res, next) => {
  try {
    const [users] = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.phone, u.address, u.availability_status, u.account_status, u.created_at,
              o.organization_name, o.verification_status
       FROM users u
       LEFT JOIN organizations o ON o.user_id = u.id
       ORDER BY u.created_at DESC`
    );
    res.json(users);
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:userId/status', async (req, res, next) => {
  try {
    const userId = Number(req.params.userId);
    const { accountStatus } = req.body;
    if (!['active', 'inactive', 'suspended'].includes(accountStatus)) {
      return res.status(400).json({ error: 'Invalid account status.' });
    }
    if (userId === req.user.id) {
      return res.status(400).json({ error: 'You cannot deactivate your own admin account.' });
    }
    await pool.query('UPDATE users SET account_status = ? WHERE id = ?', [accountStatus, userId]);
    res.json({ message: 'User account status updated.' });
  } catch (err) {
    next(err);
  }
});

// Administrative reports & analytics (FR-17, PPTX Slide 33: distinguish listed vs delivered quantity)
router.get('/analytics', async (req, res, next) => {
  try {
    await syncExpiredListings();

    const [[summary]] = await pool.query(`
      SELECT
        COUNT(*) AS total_listings,
        COALESCE(SUM(quantity), 0) AS total_listed_quantity,
        COALESCE(SUM(CASE WHEN status = 'Delivered' THEN quantity ELSE 0 END), 0) AS total_delivered_quantity,
        SUM(CASE WHEN status = 'Available' THEN 1 ELSE 0 END) AS available_count,
        SUM(CASE WHEN status = 'Claimed' THEN 1 ELSE 0 END) AS claimed_count,
        SUM(CASE WHEN status = 'Assigned' THEN 1 ELSE 0 END) AS assigned_count,
        SUM(CASE WHEN status = 'Picked Up' THEN 1 ELSE 0 END) AS picked_up_count,
        SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END) AS delivered_count,
        SUM(CASE WHEN status = 'Expired' THEN 1 ELSE 0 END) AS expired_count,
        SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled_count
      FROM food_listings
    `);

    const [byCategory] = await pool.query(`
      SELECT
        fc.name AS category_name,
        COUNT(fl.id) AS listing_count,
        COALESCE(SUM(fl.quantity), 0) AS listed_quantity,
        COALESCE(SUM(CASE WHEN fl.status = 'Delivered' THEN fl.quantity ELSE 0 END), 0) AS delivered_quantity
      FROM food_categories fc
      LEFT JOIN food_listings fl ON fl.category_id = fc.id
      GROUP BY fc.id, fc.name
      ORDER BY listing_count DESC
    `);

    const [roleCounts] = await pool.query(`
      SELECT role, COUNT(*) AS count
      FROM users
      GROUP BY role
    `);

    const [recentReports] = await pool.query(`
      SELECT r.*, u.name AS reporter_name, fl.food_name
      FROM reports r
      INNER JOIN users u ON u.id = r.reporter_id
      INNER JOIN food_listings fl ON fl.id = r.listing_id
      ORDER BY r.created_at DESC
      LIMIT 20
    `);

    res.json({
      summary,
      byCategory,
      roleCounts,
      recentReports,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/reports/:reportId', async (req, res, next) => {
  try {
    const reportId = Number(req.params.reportId);
    const { reviewStatus, adminNotes } = req.body;
    if (!['open', 'reviewed', 'resolved', 'dismissed'].includes(reviewStatus)) {
      return res.status(400).json({ error: 'Invalid review status.' });
    }
    await pool.query(
      'UPDATE reports SET review_status = ?, admin_notes = ? WHERE id = ?',
      [reviewStatus, adminNotes ? adminNotes.trim() : null, reportId]
    );
    res.json({ message: 'Report updated.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
