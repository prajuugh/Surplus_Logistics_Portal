const express = require('express');
const { pool } = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

// Get current user's notifications (FR-14, US-10)
router.get('/', async (req, res, next) => {
  try {
    const [notifications] = await pool.query(
      `SELECT id, title, message, type, related_listing_id, is_read, created_at
       FROM notifications
       WHERE recipient_id = ?
       ORDER BY created_at DESC
       LIMIT 40`,
      [req.user.id]
    );

    const [[countRow]] = await pool.query(
      'SELECT COUNT(*) AS unreadCount FROM notifications WHERE recipient_id = ? AND is_read = 0',
      [req.user.id]
    );

    res.json({
      notifications,
      unreadCount: Number(countRow.unreadCount || 0),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', async (req, res, next) => {
  try {
    await pool.query('UPDATE notifications SET is_read = 1 WHERE recipient_id = ?', [req.user.id]);
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', async (req, res, next) => {
  try {
    const notifId = Number(req.params.id);
    await pool.query('UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_id = ?', [
      notifId,
      req.user.id,
    ]);
    res.json({ message: 'Notification marked as read.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
