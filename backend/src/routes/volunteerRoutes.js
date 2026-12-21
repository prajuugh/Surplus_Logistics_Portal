const express = require('express');
const { pool, withTransaction } = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');
const { createNotification, notifyRole } = require('../services/notificationService');

const router = express.Router();

// Get assigned pickup tasks for logged-in volunteer (FR-12, US-08)
router.get('/tasks', authenticate, requireRole('volunteer'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT
        pl.id AS pickup_id, pl.claim_id, pl.assignment_time, pl.pickup_time, pl.delivery_time,
        pl.pickup_notes, pl.status AS pickup_status,
        cr.listing_id, cr.claim_status, cr.notes AS claim_notes,
        fl.food_name, fl.quantity, fl.unit, fl.prepared_at, fl.collection_deadline,
        fl.pickup_location, fl.latitude, fl.longitude, fl.storage_notes, fl.status AS listing_status,
        fc.name AS category_name,
        COALESCE(donor_org.organization_name, donor.name) AS donor_display_name,
        donor.phone AS donor_phone,
        ngo_org.organization_name AS ngo_name,
        ngo_org.address AS ngo_address,
        ngo_org.contact_phone AS ngo_phone
      FROM pickup_logistics pl
      INNER JOIN claim_requests cr ON cr.id = pl.claim_id
      INNER JOIN food_listings fl ON fl.id = cr.listing_id
      INNER JOIN food_categories fc ON fc.id = fl.category_id
      INNER JOIN users donor ON donor.id = fl.donor_id
      LEFT JOIN organizations donor_org ON donor_org.user_id = donor.id
      INNER JOIN organizations ngo_org ON ngo_org.id = cr.organization_id
      WHERE pl.volunteer_id = ?
      ORDER BY
        CASE pl.status
          WHEN 'Assigned' THEN 0
          WHEN 'Picked Up' THEN 1
          WHEN 'Delivered' THEN 2
          ELSE 3
        END,
        fl.collection_deadline ASC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// Toggle volunteer availability
router.patch('/availability', authenticate, requireRole('volunteer'), async (req, res, next) => {
  try {
    const { availabilityStatus } = req.body;
    if (!['available', 'busy', 'offline'].includes(availabilityStatus)) {
      return res.status(400).json({ error: 'Invalid availability status.' });
    }
    await pool.query('UPDATE users SET availability_status = ? WHERE id = ?', [
      availabilityStatus,
      req.user.id,
    ]);
    res.json({ availabilityStatus });
  } catch (err) {
    next(err);
  }
});

// Update pickup/delivery status (Assigned -> Picked Up -> Delivered)
router.patch('/tasks/:pickupId/status', authenticate, requireRole('volunteer'), async (req, res, next) => {
  try {
    const pickupId = Number(req.params.pickupId);
    const { status, pickupNotes } = req.body;

    if (!['Picked Up', 'Delivered'].includes(status)) {
      return res.status(400).json({ error: 'Status must be "Picked Up" or "Delivered".' });
    }

    await withTransaction(async (conn) => {
      const [rows] = await conn.query(
        `SELECT pl.*, cr.listing_id, cr.ngo_id, fl.donor_id, fl.food_name
         FROM pickup_logistics pl
         INNER JOIN claim_requests cr ON cr.id = pl.claim_id
         INNER JOIN food_listings fl ON fl.id = cr.listing_id
         WHERE pl.id = ?
         FOR UPDATE`,
        [pickupId]
      );

      if (rows.length === 0) {
        const err = new Error('Pickup assignment not found.');
        err.status = 404;
        throw err;
      }

      const task = rows[0];
      if (task.volunteer_id !== req.user.id) {
        const err = new Error('Only the assigned volunteer can update this pickup status.');
        err.status = 403;
        throw err;
      }

      // Enforce valid state machine transitions (Slide 36)
      if (status === 'Picked Up' && task.status !== 'Assigned') {
        const err = new Error(`Cannot mark as Picked Up from status "${task.status}".`);
        err.status = 409;
        throw err;
      }
      if (status === 'Delivered' && task.status !== 'Picked Up') {
        const err = new Error('Food must be marked "Picked Up" before it can be marked "Delivered".');
        err.status = 409;
        throw err;
      }

      if (status === 'Picked Up') {
        await conn.query(
          `UPDATE pickup_logistics
           SET status = 'Picked Up', pickup_time = NOW(), pickup_notes = COALESCE(?, pickup_notes)
           WHERE id = ?`,
          [pickupNotes ? pickupNotes.trim() : null, pickupId]
        );
        await conn.query("UPDATE food_listings SET status = 'Picked Up' WHERE id = ?", [task.listing_id]);
      } else {
        await conn.query(
          `UPDATE pickup_logistics
           SET status = 'Delivered', delivery_time = NOW(), pickup_notes = COALESCE(?, pickup_notes)
           WHERE id = ?`,
          [pickupNotes ? pickupNotes.trim() : null, pickupId]
        );
        await conn.query("UPDATE food_listings SET status = 'Delivered' WHERE id = ?", [task.listing_id]);
      }

      const statusLabel = status === 'Picked Up' ? 'picked up from donor' : 'delivered to NGO (awaiting NGO confirmation)';

      await createNotification(
        {
          recipientId: task.donor_id,
          title: `Food ${status}`,
          message: `"${task.food_name}" has been ${statusLabel} by volunteer ${req.user.name}.`,
          type: status === 'Picked Up' ? 'pickup' : 'delivery',
          relatedListingId: task.listing_id,
        },
        conn
      );

      await createNotification(
        {
          recipientId: task.ngo_id,
          title: `Pickup Update: ${status}`,
          message: `"${task.food_name}" has been ${statusLabel}.` +
            (status === 'Delivered' ? ' Please confirm receipt in your NGO dashboard.' : ''),
          type: status === 'Picked Up' ? 'pickup' : 'delivery',
          relatedListingId: task.listing_id,
        },
        conn
      );

      await notifyRole(
        'admin',
        {
          title: `Logistics Update: ${status}`,
          message: `Volunteer ${req.user.name} marked "${task.food_name}" as ${status}.`,
          type: status === 'Picked Up' ? 'pickup' : 'delivery',
          relatedListingId: task.listing_id,
        },
        conn
      );
    });

    res.json({ message: `Pickup status updated to ${status}.` });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
});

module.exports = router;
