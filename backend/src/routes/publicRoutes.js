const express = require('express');
const { pool, syncExpiredListings } = require('../config/db');

const router = express.Router();

// Public impact stats for landing page (calculated strictly from real DB records)
router.get('/stats', async (req, res, next) => {
  try {
    await syncExpiredListings();

    const [[listingStats]] = await pool.query(`
      SELECT
        COUNT(*) AS total_listings,
        SUM(CASE WHEN status = 'Available' THEN 1 ELSE 0 END) AS available_listings,
        SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END) AS completed_pickups,
        COALESCE(SUM(quantity), 0) AS total_quantity_listed,
        COALESCE(SUM(CASE WHEN status = 'Delivered' THEN quantity ELSE 0 END), 0) AS total_quantity_delivered
      FROM food_listings
    `);

    const [[ngoStats]] = await pool.query(`
      SELECT COUNT(*) AS verified_ngos
      FROM organizations
      WHERE org_type = 'ngo' AND verification_status = 'verified'
    `);

    const [[volunteerStats]] = await pool.query(`
      SELECT COUNT(*) AS total_volunteers
      FROM users
      WHERE role = 'volunteer' AND account_status = 'active'
    `);

    const [[donorStats]] = await pool.query(`
      SELECT COUNT(*) AS total_donors
      FROM users
      WHERE role = 'donor' AND account_status = 'active'
    `);

    res.json({
      totalListings: Number(listingStats.total_listings || 0),
      availableListings: Number(listingStats.available_listings || 0),
      completedPickups: Number(listingStats.completed_pickups || 0),
      totalQuantityListed: Number(listingStats.total_quantity_listed || 0),
      totalQuantityDelivered: Number(listingStats.total_quantity_delivered || 0),
      verifiedNgos: Number(ngoStats.verified_ngos || 0),
      totalVolunteers: Number(volunteerStats.total_volunteers || 0),
      totalDonors: Number(donorStats.total_donors || 0),
    });
  } catch (err) {
    next(err);
  }
});

// Food categories
router.get('/categories', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, description FROM food_categories ORDER BY id ASC'
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// Public available food listings preview (hides donor personal phone/email for privacy)
router.get('/listings', async (req, res, next) => {
  try {
    await syncExpiredListings();
    const [rows] = await pool.query(`
      SELECT
        fl.id, fl.food_name, fl.description, fl.quantity, fl.unit,
        fl.prepared_at, fl.collection_deadline, fl.pickup_location,
        fl.latitude, fl.longitude, fl.storage_notes, fl.status, fl.created_at,
        fc.id AS category_id, fc.name AS category_name,
        COALESCE(o.organization_name, u.name) AS donor_display_name,
        (SELECT fi.image_url FROM food_images fi WHERE fi.listing_id = fl.id ORDER BY fi.id ASC LIMIT 1) AS image_url
      FROM food_listings fl
      INNER JOIN food_categories fc ON fc.id = fl.category_id
      INNER JOIN users u ON u.id = fl.donor_id
      LEFT JOIN organizations o ON o.user_id = u.id
      WHERE fl.status = 'Available' AND fl.collection_deadline > NOW()
      ORDER BY fl.collection_deadline ASC
      LIMIT 12
    `);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
