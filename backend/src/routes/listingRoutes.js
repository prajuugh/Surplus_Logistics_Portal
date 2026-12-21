const express = require('express');
const { pool, withTransaction, syncExpiredListings } = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');
const { createNotification, notifyRole } = require('../services/notificationService');

const router = express.Router();

// Browse / search / filter listings (FR-07, FR-08, FR-06)
router.get('/', authenticate, async (req, res, next) => {
  try {
    await syncExpiredListings();

    const {
      categoryId,
      location,
      minQuantity,
      deadlineBefore,
      status,
      search,
      mine,
    } = req.query;

    const conditions = [];
    const params = [];

    if (mine === 'true' && req.user.role === 'donor') {
      conditions.push('fl.donor_id = ?');
      params.push(req.user.id);
    } else if (status) {
      conditions.push('fl.status = ?');
      params.push(status);
    } else if (req.user.role === 'ngo') {
      // By default NGOs browse Available, unexpired listings
      conditions.push("fl.status = 'Available'");
      conditions.push('fl.collection_deadline > NOW()');
    }

    if (categoryId) {
      conditions.push('fl.category_id = ?');
      params.push(Number(categoryId));
    }

    if (location && location.trim()) {
      conditions.push('fl.pickup_location LIKE ?');
      params.push(`%${location.trim()}%`);
    }

    if (minQuantity && Number(minQuantity) > 0) {
      conditions.push('fl.quantity >= ?');
      params.push(Number(minQuantity));
    }

    if (deadlineBefore) {
      const parsed = new Date(deadlineBefore);
      if (!Number.isNaN(parsed.getTime())) {
        conditions.push('fl.collection_deadline <= ?');
        params.push(parsed);
      }
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push('(fl.food_name LIKE ? OR fl.description LIKE ? OR fl.pickup_location LIKE ? OR fc.name LIKE ?)');
      params.push(term, term, term, term);
    }

    const whereClause = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

    const [rows] = await pool.query(
      `SELECT
        fl.id, fl.donor_id, fl.category_id, fl.food_name, fl.description,
        fl.quantity, fl.unit, fl.prepared_at, fl.collection_deadline,
        fl.pickup_location, fl.latitude, fl.longitude, fl.storage_notes,
        fl.status, fl.created_at, fl.updated_at,
        fc.name AS category_name,
        u.name AS donor_name,
        COALESCE(o.organization_name, u.name) AS donor_display_name,
        u.phone AS donor_phone,
        u.email AS donor_email,
        (SELECT fi.image_url FROM food_images fi WHERE fi.listing_id = fl.id ORDER BY fi.id ASC LIMIT 1) AS image_url,
        cr.id AS active_claim_id,
        cr.ngo_id AS claimed_by_ngo_id,
        cr.claim_time,
        cr.claim_status,
        ngo_org.organization_name AS claimed_by_org_name,
        pl.id AS pickup_id,
        pl.volunteer_id,
        pl.status AS pickup_status,
        vol.name AS volunteer_name,
        vol.phone AS volunteer_phone
      FROM food_listings fl
      INNER JOIN food_categories fc ON fc.id = fl.category_id
      INNER JOIN users u ON u.id = fl.donor_id
      LEFT JOIN organizations o ON o.user_id = u.id
      LEFT JOIN claim_requests cr ON cr.listing_id = fl.id AND cr.claim_status IN ('Active', 'Completed')
      LEFT JOIN organizations ngo_org ON ngo_org.id = cr.organization_id
      LEFT JOIN pickup_logistics pl ON pl.claim_id = cr.id
      LEFT JOIN users vol ON vol.id = pl.volunteer_id
      ${whereClause}
      ORDER BY
        CASE WHEN fl.status = 'Available' THEN 0 ELSE 1 END,
        fl.collection_deadline ASC`,
      params
    );

    // Privacy check: only show donor contact details if admin, owner, claiming NGO, or assigned volunteer
    const sanitized = rows.map((row) => {
      const canSeeDonorContact =
        req.user.role === 'admin' ||
        req.user.id === row.donor_id ||
        (row.claimed_by_ngo_id && req.user.id === row.claimed_by_ngo_id) ||
        (row.volunteer_id && req.user.id === row.volunteer_id);

      return {
        ...row,
        donor_phone: canSeeDonorContact ? row.donor_phone : null,
        donor_email: canSeeDonorContact ? row.donor_email : null,
      };
    });

    res.json(sanitized);
  } catch (err) {
    next(err);
  }
});

// Single listing detail
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    await syncExpiredListings();
    const listingId = Number(req.params.id);
    if (!Number.isInteger(listingId)) {
      return res.status(400).json({ error: 'Invalid listing ID.' });
    }

    const [rows] = await pool.query(
      `SELECT
        fl.*,
        fc.name AS category_name,
        u.name AS donor_name,
        COALESCE(o.organization_name, u.name) AS donor_display_name,
        u.phone AS donor_phone,
        u.email AS donor_email,
        cr.id AS active_claim_id,
        cr.ngo_id AS claimed_by_ngo_id,
        cr.claim_time,
        cr.claim_status,
        cr.confirmed_at,
        ngo_org.organization_name AS claimed_by_org_name,
        pl.id AS pickup_id,
        pl.volunteer_id,
        pl.assignment_time,
        pl.pickup_time,
        pl.delivery_time,
        pl.pickup_notes,
        pl.status AS pickup_status,
        vol.name AS volunteer_name,
        vol.phone AS volunteer_phone
      FROM food_listings fl
      INNER JOIN food_categories fc ON fc.id = fl.category_id
      INNER JOIN users u ON u.id = fl.donor_id
      LEFT JOIN organizations o ON o.user_id = u.id
      LEFT JOIN claim_requests cr ON cr.listing_id = fl.id AND cr.claim_status IN ('Active', 'Completed')
      LEFT JOIN organizations ngo_org ON ngo_org.id = cr.organization_id
      LEFT JOIN pickup_logistics pl ON pl.claim_id = cr.id
      LEFT JOIN users vol ON vol.id = pl.volunteer_id
      WHERE fl.id = ?
      LIMIT 1`,
      [listingId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Food listing not found.' });
    }

    const row = rows[0];
    const [images] = await pool.query(
      'SELECT id, image_url, caption FROM food_images WHERE listing_id = ?',
      [listingId]
    );

    const canSeeDonorContact =
      req.user.role === 'admin' ||
      req.user.id === row.donor_id ||
      (row.claimed_by_ngo_id && req.user.id === row.claimed_by_ngo_id) ||
      (row.volunteer_id && req.user.id === row.volunteer_id);

    res.json({
      ...row,
      donor_phone: canSeeDonorContact ? row.donor_phone : null,
      donor_email: canSeeDonorContact ? row.donor_email : null,
      images,
    });
  } catch (err) {
    next(err);
  }
});

// Create food listing (FR-05, Business Rules 3-5)
router.post('/', authenticate, requireRole('donor'), async (req, res, next) => {
  try {
    const {
      foodName,
      categoryId,
      description,
      quantity,
      unit,
      preparedAt,
      collectionDeadline,
      pickupLocation,
      latitude,
      longitude,
      storageNotes,
      imageUrl,
    } = req.body;

    if (!foodName || !foodName.trim() || !categoryId || !quantity || !unit || !preparedAt || !collectionDeadline || !pickupLocation || !pickupLocation.trim()) {
      return res.status(400).json({
        error: 'Food name, category, quantity, unit, preparation time, collection deadline, and pickup location are required.',
      });
    }

    const qtyNum = Number(quantity);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      return res.status(400).json({ error: 'Quantity must be a positive number.' });
    }

    const prepDate = new Date(preparedAt);
    const deadlineDate = new Date(collectionDeadline);
    const now = new Date();

    if (Number.isNaN(prepDate.getTime()) || Number.isNaN(deadlineDate.getTime())) {
      return res.status(400).json({ error: 'Invalid preparation time or collection deadline.' });
    }

    if (deadlineDate <= prepDate) {
      return res.status(400).json({ error: 'Collection deadline must be later than the preparation time.' });
    }

    if (deadlineDate <= now) {
      return res.status(400).json({ error: 'Collection deadline must be in the future.' });
    }

    const [catRows] = await pool.query('SELECT id FROM food_categories WHERE id = ? LIMIT 1', [Number(categoryId)]);
    if (catRows.length === 0) {
      return res.status(400).json({ error: 'Selected food category does not exist.' });
    }

    const createdId = await withTransaction(async (conn) => {
      const [result] = await conn.query(
        `INSERT INTO food_listings
          (donor_id, category_id, food_name, description, quantity, unit, prepared_at, collection_deadline, pickup_location, latitude, longitude, storage_notes, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Available')`,
        [
          req.user.id,
          Number(categoryId),
          foodName.trim(),
          description ? description.trim() : null,
          qtyNum,
          unit.trim(),
          prepDate,
          deadlineDate,
          pickupLocation.trim(),
          latitude !== undefined && latitude !== '' ? Number(latitude) : 15.3692,
          longitude !== undefined && longitude !== '' ? Number(longitude) : 75.1217,
          storageNotes ? storageNotes.trim() : null,
        ]
      );

      const listingId = result.insertId;

      if (imageUrl && imageUrl.trim()) {
        await conn.query(
          'INSERT INTO food_images (listing_id, image_url, caption) VALUES (?, ?, ?)',
          [listingId, imageUrl.trim(), foodName.trim()]
        );
      }

      await notifyRole(
        'ngo',
        {
          title: 'New Surplus Food Available',
          message: `${foodName.trim()} (${qtyNum} ${unit.trim()}) posted at ${pickupLocation.trim()}.`,
          type: 'listing',
          relatedListingId: listingId,
          onlyVerifiedNgo: true,
        },
        conn
      );

      return listingId;
    });

    const [[created]] = await pool.query(
      `SELECT fl.*, fc.name AS category_name
       FROM food_listings fl
       INNER JOIN food_categories fc ON fc.id = fl.category_id
       WHERE fl.id = ?`,
      [createdId]
    );

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// Edit own listing while Available (FR-06)
router.put('/:id', authenticate, requireRole('donor', 'admin'), async (req, res, next) => {
  try {
    const listingId = Number(req.params.id);
    const [rows] = await pool.query('SELECT * FROM food_listings WHERE id = ? LIMIT 1', [listingId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Listing not found.' });
    }
    const existing = rows[0];

    if (req.user.role === 'donor' && existing.donor_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only edit your own listings.' });
    }
    if (existing.status !== 'Available') {
      return res.status(409).json({ error: `Cannot edit a listing with status "${existing.status}".` });
    }

    const {
      foodName,
      categoryId,
      description,
      quantity,
      unit,
      preparedAt,
      collectionDeadline,
      pickupLocation,
      latitude,
      longitude,
      storageNotes,
    } = req.body;

    const nextQty = quantity !== undefined ? Number(quantity) : Number(existing.quantity);
    if (!Number.isFinite(nextQty) || nextQty <= 0) {
      return res.status(400).json({ error: 'Quantity must be positive.' });
    }

    const nextPrep = preparedAt ? new Date(preparedAt) : new Date(existing.prepared_at);
    const nextDeadline = collectionDeadline ? new Date(collectionDeadline) : new Date(existing.collection_deadline);
    if (nextDeadline <= nextPrep || nextDeadline <= new Date()) {
      return res.status(400).json({ error: 'Collection deadline must be later than preparation time and current time.' });
    }

    await pool.query(
      `UPDATE food_listings
       SET food_name = ?, category_id = ?, description = ?, quantity = ?, unit = ?,
           prepared_at = ?, collection_deadline = ?, pickup_location = ?,
           latitude = ?, longitude = ?, storage_notes = ?
       WHERE id = ?`,
      [
        foodName ? foodName.trim() : existing.food_name,
        categoryId ? Number(categoryId) : existing.category_id,
        description !== undefined ? (description ? description.trim() : null) : existing.description,
        nextQty,
        unit ? unit.trim() : existing.unit,
        nextPrep,
        nextDeadline,
        pickupLocation ? pickupLocation.trim() : existing.pickup_location,
        latitude !== undefined && latitude !== '' ? Number(latitude) : existing.latitude,
        longitude !== undefined && longitude !== '' ? Number(longitude) : existing.longitude,
        storageNotes !== undefined ? (storageNotes ? storageNotes.trim() : null) : existing.storage_notes,
        listingId,
      ]
    );

    const [[updated]] = await pool.query('SELECT * FROM food_listings WHERE id = ?', [listingId]);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// Cancel listing (Donor owner or Admin, if not Picked Up / Delivered)
router.patch('/:id/cancel', authenticate, requireRole('donor', 'admin'), async (req, res, next) => {
  try {
    const listingId = Number(req.params.id);

    await withTransaction(async (conn) => {
      const [rows] = await conn.query('SELECT * FROM food_listings WHERE id = ? FOR UPDATE', [listingId]);
      if (rows.length === 0) {
        const err = new Error('Listing not found.');
        err.status = 404;
        throw err;
      }
      const listing = rows[0];

      if (req.user.role === 'donor' && listing.donor_id !== req.user.id) {
        const err = new Error('You can only cancel your own listings.');
        err.status = 403;
        throw err;
      }

      if (['Picked Up', 'Delivered', 'Cancelled', 'Expired'].includes(listing.status)) {
        const err = new Error(`Listing in "${listing.status}" status cannot be cancelled.`);
        err.status = 409;
        throw err;
      }

      await conn.query("UPDATE food_listings SET status = 'Cancelled' WHERE id = ?", [listingId]);

      const [claims] = await conn.query(
        "SELECT id, ngo_id FROM claim_requests WHERE listing_id = ? AND claim_status = 'Active'",
        [listingId]
      );

      if (claims.length > 0) {
        const claim = claims[0];
        await conn.query("UPDATE claim_requests SET claim_status = 'Cancelled' WHERE id = ?", [claim.id]);
        await conn.query("UPDATE pickup_logistics SET status = 'Cancelled' WHERE claim_id = ?", [claim.id]);

        await createNotification(
          {
            recipientId: claim.ngo_id,
            title: 'Claimed Listing Cancelled',
            message: `The listing "${listing.food_name}" was cancelled before pickup.`,
            type: 'claim',
            relatedListingId: listingId,
          },
          conn
        );
      }
    });

    res.json({ message: 'Listing cancelled successfully.' });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
});

// Report a listing issue (uses reports table from Section 5.7)
router.post('/:id/report', authenticate, async (req, res, next) => {
  try {
    const listingId = Number(req.params.id);
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({ error: 'Please enter a reason for reporting.' });
    }

    const [rows] = await pool.query('SELECT id, food_name FROM food_listings WHERE id = ? LIMIT 1', [listingId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Listing not found.' });
    }

    await pool.query(
      'INSERT INTO reports (reporter_id, listing_id, reason) VALUES (?, ?, ?)',
      [req.user.id, listingId, reason.trim()]
    );

    await notifyRole('admin', {
      title: 'Listing Reported',
      message: `${req.user.name} reported "${rows[0].food_name}": ${reason.trim()}`,
      type: 'system',
      relatedListingId: listingId,
    });

    res.status(201).json({ message: 'Report submitted for administrator review.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
