const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const { getDbConfig } = require('../config/db');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function initDatabase({ reset = false } = {}) {
  const cfg = getDbConfig();
  const dbName = cfg.database;

  console.log(`Connecting to MySQL at ${cfg.user}@${cfg.host}:${cfg.port}/${dbName}...`);

  let connection;
  if (reset) {
    connection = await mysql.createConnection({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      ssl: cfg.ssl,
      multipleStatements: true,
      timezone: 'local',
      allowPublicKeyRetrieval: true,
    });
    await connection.query(`DROP DATABASE IF EXISTS ${connection.escapeId(dbName)}`);
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS ${connection.escapeId(dbName)} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await connection.query(`USE ${connection.escapeId(dbName)}`);
    console.log(`Dropped and recreated database "${dbName}" for clean reset.`);
  } else {
    try {
      connection = await mysql.createConnection({
        ...cfg,
        multipleStatements: true,
        timezone: 'local',
        allowPublicKeyRetrieval: true,
      });
    } catch (err) {
      if (err.code === 'ER_BAD_DB_ERROR') {
        connection = await mysql.createConnection({
          host: cfg.host,
          port: cfg.port,
          user: cfg.user,
          password: cfg.password,
          ssl: cfg.ssl,
          multipleStatements: true,
          timezone: 'local',
          allowPublicKeyRetrieval: true,
        });
        await connection.query(
          `CREATE DATABASE IF NOT EXISTS ${connection.escapeId(dbName)} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
        );
        await connection.query(`USE ${connection.escapeId(dbName)}`);
      } else {
        throw err;
      }
    }
  }

  try {
    const schemaPath = path.resolve(__dirname, '../../../database/schema.sql');
    let schemaSql = fs.readFileSync(schemaPath, 'utf8');
    // Strip CREATE DATABASE / USE statements so managed MySQL hosts (like Railway) never fail on DB privileges
    schemaSql = schemaSql
      .replace(/CREATE DATABASE IF NOT EXISTS[\s\S]*?;/i, '')
      .replace(/USE\s+`?\w+`?\s*;/i, '');

    await connection.query(schemaSql);
    console.log(`Schema initialized for database "${dbName}".`);

    // 1. Seed food categories
    const categories = [
      ['Vegetarian Meals', 'Freshly cooked vegetarian rice, curries, rotis, and thali portions'],
      ['Non-Vegetarian Meals', 'Cooked poultry, egg, or meat meal boxes with cold-chain notes'],
      ['Bakery & Snacks', 'Breads, buns, sandwiches, samosas, and packaged snacks'],
      ['Packaged / Dry Ration', 'Sealed grains, biscuits, bottled water, and dry staples'],
      ['Fruits & Produce', 'Fresh uncut fruits, vegetables, and salad boxes'],
      ['Dairy & Beverages', 'Sealed milk packets, buttermilk, curd, and juice packs'],
    ];

    for (const [name, desc] of categories) {
      await connection.query(
        'INSERT IGNORE INTO food_categories (name, description) VALUES (?, ?)',
        [name, desc]
      );
    }

    // Check if users already seeded
    const [[userCount]] = await connection.query('SELECT COUNT(*) AS cnt FROM users');
    if (userCount.cnt > 0) {
      console.log('Database already contains users; skipping sample data seed.');
      return;
    }

    const demoPasswordHash = await bcrypt.hash('Password@123', 10);

    // 2. Seed Users
    const usersToSeed = [
      {
        name: 'Ramesh Deshpande',
        email: 'donor@kle.edu',
        role: 'donor',
        phone: '+91 98450 11223',
        address: 'KLE Tech University Hostel Mess, Vidyanagar, Hubballi',
        availability: 'offline',
        org: {
          name: 'KLE Central Hostel Mess',
          type: 'donor_institution',
          reg: 'KLE-MESS-01',
          address: 'Vidyanagar Campus, Hubballi 580031',
          status: 'verified',
        },
      },
      {
        name: 'Sneha Joshi',
        email: 'donor2@hubballi.org',
        role: 'donor',
        phone: '+91 98451 22334',
        address: 'Gokul Road Event Convention Hall, Hubballi',
        availability: 'offline',
        org: {
          name: 'Spice Courtyard & Events',
          type: 'donor_institution',
          reg: 'FSSAI-2122401',
          address: 'Gokul Road, Hubballi 580030',
          status: 'verified',
        },
      },
      {
        name: 'Kavita Rao',
        email: 'ngo@akshaya.org',
        role: 'ngo',
        phone: '+91 94481 33445',
        address: 'Shirur Park, Vidyanagar, Hubballi',
        availability: 'offline',
        org: {
          name: 'Akshaya Food Relief Foundation',
          type: 'ngo',
          reg: 'NGO-KA-2021-4418',
          address: 'Plot 14, Shirur Park, Hubballi 580021',
          notes: 'Registered charitable trust serving 4 shelters across Hubballi-Dharwad.',
          status: 'verified',
        },
      },
      {
        name: 'Vikram Shetty',
        email: 'ngo.pending@seva.org',
        role: 'ngo',
        phone: '+91 94482 44556',
        address: 'Unkal Cross, Hubballi',
        availability: 'offline',
        org: {
          name: 'Seva Care Community Shelter',
          type: 'ngo',
          reg: 'NGO-KA-2025-8892',
          address: 'Near Unkal Lake, Hubballi 580031',
          notes: 'Application submitted with trust deed and 80G certificate.',
          status: 'pending',
        },
      },
      {
        name: 'Aarav Patil',
        email: 'volunteer@portal.org',
        role: 'volunteer',
        phone: '+91 99001 55667',
        address: 'Vidyanagar, Hubballi',
        availability: 'available',
      },
      {
        name: 'Meera Kulkarni',
        email: 'volunteer2@portal.org',
        role: 'volunteer',
        phone: '+91 99002 66778',
        address: 'Keshwapur, Hubballi',
        availability: 'available',
      },
      {
        name: 'Portal Coordinator',
        email: 'admin@portal.org',
        role: 'admin',
        phone: '+91 80000 00001',
        address: 'CSE Dept, KLE Technological University, Hubballi',
        availability: 'offline',
      },
    ];

    const userIds = {};
    const orgIds = {};

    for (const u of usersToSeed) {
      const [uRes] = await connection.query(
        `INSERT INTO users (name, email, password_hash, role, phone, address, availability_status, account_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`,
        [u.name, u.email, demoPasswordHash, u.role, u.phone, u.address, u.availability]
      );
      userIds[u.email] = uRes.insertId;

      if (u.org) {
        const [oRes] = await connection.query(
          `INSERT INTO organizations
            (user_id, organization_name, org_type, registration_number, address, contact_phone, contact_email, document_notes, verification_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            uRes.insertId,
            u.org.name,
            u.org.type,
            u.org.reg,
            u.org.address,
            u.phone,
            u.email,
            u.org.notes || null,
            u.org.status,
          ]
        );
        orgIds[u.email] = oRes.insertId;
      }
    }

    // Verification log for verified NGO
    await connection.query(
      `INSERT INTO verification_logs (organization_id, reviewer_id, decision, remarks)
       VALUES (?, ?, 'verified', 'Verified trust registration and shelter capacity.')`,
      [orgIds['ngo@akshaya.org'], userIds['admin@portal.org']]
    );

    // Fetch category map
    const [catRows] = await connection.query('SELECT id, name FROM food_categories');
    const catMap = Object.fromEntries(catRows.map((c) => [c.name, c.id]));

    const now = Date.now();
    const hoursFromNow = (h) => new Date(now + h * 3600 * 1000);
    const hoursAgo = (h) => new Date(now - h * 3600 * 1000);

    // 3. Seed Food Listings across lifecycle stages
    const listings = [
      {
        donorEmail: 'donor@kle.edu',
        category: 'Vegetarian Meals',
        foodName: 'Steamed Rice, Dal Tadka & Chapati Boxes',
        description: 'Fresh surplus lunch prepared for university hostel dining hall. Packed in clean stainless steel containers.',
        quantity: 65,
        unit: 'meal portions',
        preparedAt: hoursAgo(1),
        deadline: hoursFromNow(4),
        location: 'KLE Central Hostel Mess, Vidyanagar, Hubballi',
        lat: 15.3692,
        lng: 75.1217,
        storage: 'Keep hot above 60C; bring insulated carriers.',
        status: 'Available',
      },
      {
        donorEmail: 'donor2@hubballi.org',
        category: 'Bakery & Snacks',
        foodName: 'Assorted Veg Sandwiches & Whole Wheat Buns',
        description: 'Unserved conference tea-break snack trays, individually wrapped.',
        quantity: 40,
        unit: 'packs',
        preparedAt: hoursAgo(2),
        deadline: hoursFromNow(6),
        location: 'Gokul Road Convention Hall, Hubballi',
        lat: 15.3618,
        lng: 75.0849,
        storage: 'Store in dry, cool containers away from sunlight.',
        status: 'Available',
      },
      {
        donorEmail: 'donor@kle.edu',
        category: 'Fruits & Produce',
        foodName: 'Fresh Bananas & Apples Crate',
        description: 'Surplus whole fruits from campus sports meet catering.',
        quantity: 25,
        unit: 'kg',
        preparedAt: hoursAgo(3),
        deadline: hoursFromNow(14),
        location: 'KLE Main Auditorium Gate 2, Vidyanagar, Hubballi',
        lat: 15.3711,
        lng: 75.1235,
        storage: 'Room temperature crates ready for loading.',
        status: 'Available',
      },
      {
        donorEmail: 'donor2@hubballi.org',
        category: 'Vegetarian Meals',
        foodName: 'Veg Pulao & Raita Family Packs',
        description: 'Surplus corporate banquet trays, sealed and labeled with prep timestamp.',
        quantity: 50,
        unit: 'meal portions',
        preparedAt: hoursAgo(1.5),
        deadline: hoursFromNow(3.5),
        location: 'Unkal Lake Front Hotel, Hubballi',
        lat: 15.3784,
        lng: 75.1103,
        storage: 'Refrigerated trays; consume within 4 hours.',
        status: 'Claimed',
      },
      {
        donorEmail: 'donor@kle.edu',
        category: 'Dairy & Beverages',
        foodName: 'Sealed Buttermilk & Mango Tetra Packs',
        description: 'Unopened event beverage cartons within best-before window.',
        quantity: 80,
        unit: 'packets',
        preparedAt: hoursAgo(4),
        deadline: hoursFromNow(18),
        location: 'BVB Campus Canteen Block, Hubballi',
        lat: 15.3685,
        lng: 75.1192,
        storage: 'Chilled cartons; keep below 10C if possible.',
        status: 'Assigned',
      },
      {
        donorEmail: 'donor2@hubballi.org',
        category: 'Packaged / Dry Ration',
        foodName: 'Fortified Biscuit Cartons & Bottled Water',
        description: 'Surplus sealed dry rations from community marathon.',
        quantity: 120,
        unit: 'packets',
        preparedAt: hoursAgo(26),
        deadline: hoursFromNow(48),
        location: 'Keshwapur Community Center, Hubballi',
        lat: 15.3579,
        lng: 75.1411,
        storage: 'Dry storage.',
        status: 'Delivered',
      },
    ];

    const listingIds = [];
    for (const item of listings) {
      const [lRes] = await connection.query(
        `INSERT INTO food_listings
          (donor_id, category_id, food_name, description, quantity, unit, prepared_at, collection_deadline, pickup_location, latitude, longitude, storage_notes, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userIds[item.donorEmail],
          catMap[item.category],
          item.foodName,
          item.description,
          item.quantity,
          item.unit,
          item.preparedAt,
          item.deadline,
          item.location,
          item.lat,
          item.lng,
          item.storage,
          item.status,
        ]
      );
      listingIds.push(lRes.insertId);
    }

    // 4. Create Claims & Pickup Logistics for Claimed (#4), Assigned (#5), Delivered (#6)
    const ngoUserId = userIds['ngo@akshaya.org'];
    const ngoOrgId = orgIds['ngo@akshaya.org'];
    const adminId = userIds['admin@portal.org'];
    const vol1Id = userIds['volunteer@portal.org'];

    // Claimed listing (awaiting volunteer assignment)
    await connection.query(
      `INSERT INTO claim_requests (listing_id, ngo_id, organization_id, claim_status, notes)
       VALUES (?, ?, ?, 'Active', 'Needed for evening shelter meal service.')`,
      [listingIds[3], ngoUserId, ngoOrgId]
    );

    // Assigned listing (volunteer assigned)
    const [assignedClaimRes] = await connection.query(
      `INSERT INTO claim_requests (listing_id, ngo_id, organization_id, claim_status, notes)
       VALUES (?, ?, ?, 'Active', 'For children nutrition center.')`,
      [listingIds[4], ngoUserId, ngoOrgId]
    );
    await connection.query(
      `INSERT INTO pickup_logistics (claim_id, volunteer_id, assigned_by, pickup_notes, status)
       VALUES (?, ?, ?, 'Collect from BVB Canteen rear gate; ask for Ramesh.', 'Assigned')`,
      [assignedClaimRes.insertId, vol1Id, adminId]
    );

    // Delivered listing (completed end-to-end)
    const [deliveredClaimRes] = await connection.query(
      `INSERT INTO claim_requests (listing_id, ngo_id, organization_id, claim_time, claim_status, notes, confirmed_at)
       VALUES (?, ?, ?, ?, 'Completed', 'Received in good condition.', ?)`,
      [listingIds[5], ngoUserId, ngoOrgId, hoursAgo(24), hoursAgo(20)]
    );
    await connection.query(
      `INSERT INTO pickup_logistics (claim_id, volunteer_id, assigned_by, assignment_time, pickup_time, delivery_time, pickup_notes, status)
       VALUES (?, ?, ?, ?, ?, ?, 'All 120 packs handed over to shelter warden.', 'Delivered')`,
      [
        deliveredClaimRes.insertId,
        vol1Id,
        adminId,
        hoursAgo(23),
        hoursAgo(22),
        hoursAgo(21),
      ]
    );

    // 5. Seed Notifications
    await connection.query(
      `INSERT INTO notifications (recipient_id, title, message, type, related_listing_id)
       VALUES
       (?, 'Pending NGO Verification', 'Seva Care Community Shelter is awaiting verification review.', 'verification', NULL),
       (?, 'Claim Needs Volunteer Assignment', 'Akshaya Food Relief Foundation claimed "Veg Pulao & Raita Family Packs".', 'claim', ?),
       (?, 'New Pickup Assignment', 'You were assigned to collect "Sealed Buttermilk & Mango Tetra Packs" from BVB Campus.', 'assignment', ?),
       (?, 'NGO Account Verified', 'Your organization Akshaya Food Relief Foundation is verified and can claim listings.', 'verification', NULL),
       (?, 'Donation Delivered', 'Your listing "Fortified Biscuit Cartons & Bottled Water" was delivered and confirmed.', 'delivery', ?)`,
      [
        adminId,
        adminId,
        listingIds[3],
        vol1Id,
        listingIds[4],
        ngoUserId,
        userIds['donor2@hubballi.org'],
        listingIds[5],
      ]
    );

    console.log('Sample users, organizations, food listings, claims, and logistics seeded successfully.');
    console.log('Demo password for all accounts: Password@123');
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  initDatabase({ reset: process.argv.includes('--reset') }).catch((err) => {
    console.error('Database initialization failed:', err.message);
    process.exit(1);
  });
}

module.exports = { initDatabase };
