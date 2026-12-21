const express = require('express');
const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../config/db');
const { authenticate, loadUserContext, signToken } = require('../middleware/auth');
const { notifyRole } = require('../services/notificationService');

const router = express.Router();

const ALLOWED_REGISTRATION_ROLES = ['donor', 'ngo', 'volunteer'];

router.post('/register', async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      role,
      phone,
      address,
      organizationName,
      registrationNumber,
      documentNotes,
    } = req.body;

    if (!name || !name.trim() || !email || !email.trim() || !password || !role) {
      return res.status(400).json({ error: 'Name, email, password, and role are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    if (!ALLOWED_REGISTRATION_ROLES.includes(role)) {
      return res.status(400).json({ error: 'Role must be donor, ngo, or volunteer.' });
    }

    if (role === 'ngo' && (!organizationName || !organizationName.trim() || !address || !address.trim() || !phone || !phone.trim())) {
      return res.status(400).json({
        error: 'NGO registration requires organization name, address, and contact phone.',
      });
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [normalizedEmail]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const createdUserId = await withTransaction(async (conn) => {
      const [userRes] = await conn.query(
        `INSERT INTO users (name, email, password_hash, role, phone, address, availability_status, account_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`,
        [
          name.trim(),
          normalizedEmail,
          passwordHash,
          role,
          phone ? phone.trim() : null,
          address ? address.trim() : null,
          role === 'volunteer' ? 'available' : 'offline',
        ]
      );

      const userId = userRes.insertId;

      if (role === 'ngo' || (role === 'donor' && organizationName && organizationName.trim())) {
        await conn.query(
          `INSERT INTO organizations
            (user_id, organization_name, org_type, registration_number, address, contact_phone, contact_email, document_notes, verification_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            userId,
            (organizationName || name).trim(),
            role === 'ngo' ? 'ngo' : 'donor_institution',
            registrationNumber ? registrationNumber.trim() : null,
            (address || 'Hubballi-Dharwad').trim(),
            (phone || 'Not provided').trim(),
            normalizedEmail,
            documentNotes ? documentNotes.trim() : null,
            role === 'ngo' ? 'pending' : 'verified',
          ]
        );
      }

      if (role === 'ngo') {
        await notifyRole(
          'admin',
          {
            title: 'New NGO Verification Request',
            message: `${organizationName.trim()} registered and is awaiting verification review.`,
            type: 'verification',
          },
          conn
        );
      }

      return userId;
    });

    const user = await loadUserContext(createdUserId);
    const token = signToken(user);

    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const [rows] = await pool.query(
      'SELECT id, password_hash, account_status FROM users WHERE email = ? LIMIT 1',
      [normalizedEmail]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const account = rows[0];
    if (account.account_status !== 'active') {
      return res.status(403).json({ error: 'Your account is currently ' + account.account_status + '.' });
    }

    const isMatch = await bcrypt.compare(password, account.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = await loadUserContext(account.id);
    const token = signToken(user);

    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res) => {
  res.json({ user: req.user });
});

router.put('/profile', authenticate, async (req, res, next) => {
  try {
    const { name, phone, address, availabilityStatus, organizationName, registrationNumber, documentNotes } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Name cannot be empty.' });
    }

    await withTransaction(async (conn) => {
      const validAvailability = ['available', 'busy', 'offline'].includes(availabilityStatus)
        ? availabilityStatus
        : req.user.availability_status;

      await conn.query(
        `UPDATE users
         SET name = ?, phone = ?, address = ?, availability_status = ?
         WHERE id = ?`,
        [
          name.trim(),
          phone !== undefined ? (phone ? phone.trim() : null) : req.user.phone,
          address !== undefined ? (address ? address.trim() : null) : req.user.address,
          validAvailability,
          req.user.id,
        ]
      );

      if (req.user.organization_id && (organizationName || registrationNumber !== undefined || documentNotes !== undefined)) {
        await conn.query(
          `UPDATE organizations
           SET organization_name = COALESCE(?, organization_name),
               registration_number = COALESCE(?, registration_number),
               address = COALESCE(?, address),
               contact_phone = COALESCE(?, contact_phone),
               document_notes = COALESCE(?, document_notes)
           WHERE id = ?`,
          [
            organizationName ? organizationName.trim() : null,
            registrationNumber !== undefined ? registrationNumber.trim() : null,
            address ? address.trim() : null,
            phone ? phone.trim() : null,
            documentNotes !== undefined ? documentNotes.trim() : null,
            req.user.organization_id,
          ]
        );
      }
    });

    const updatedUser = await loadUserContext(req.user.id);
    res.json({ user: updatedUser });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
