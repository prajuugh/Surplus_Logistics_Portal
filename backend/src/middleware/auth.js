const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET || 'surplus_food_portal_dev_secret_2026_kle';

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

/**
 * Load fresh user + organization info for the authenticated request.
 */
async function loadUserContext(userId) {
  const [rows] = await pool.query(
    `SELECT u.id, u.name, u.email, u.role, u.phone, u.address,
            u.availability_status, u.account_status, u.created_at,
            o.id AS organization_id, o.organization_name, o.org_type,
            o.registration_number, o.verification_status
     FROM users u
     LEFT JOIN organizations o ON o.user_id = u.id
     WHERE u.id = ?
     LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await loadUserContext(decoded.id);
    if (!user) {
      return res.status(401).json({ error: 'User account not found.' });
    }
    if (user.account_status !== 'active') {
      return res.status(403).json({ error: 'Account is inactive or suspended.' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

async function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }
  try {
    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = await loadUserContext(decoded.id);
  } catch {
    req.user = null;
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied for your role.' });
    }
    next();
  };
}

function requireVerifiedNgo(req, res, next) {
  if (!req.user || req.user.role !== 'ngo') {
    return res.status(403).json({ error: 'NGO access required.' });
  }
  if (!req.user.organization_id || req.user.verification_status !== 'verified') {
    return res.status(403).json({
      error: 'Only verified NGOs can claim food donations. Your verification status is currently: ' +
        (req.user.verification_status || 'pending') + '.',
    });
  }
  next();
}

module.exports = {
  signToken,
  loadUserContext,
  authenticate,
  optionalAuth,
  requireRole,
  requireVerifiedNgo,
};
