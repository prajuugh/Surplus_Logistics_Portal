const { pool } = require('../config/db');

async function createNotification(
  { recipientId, title, message, type = 'system', relatedListingId = null },
  executor = pool
) {
  if (!recipientId) return;
  await executor.query(
    `INSERT INTO notifications (recipient_id, title, message, type, related_listing_id)
     VALUES (?, ?, ?, ?, ?)`,
    [recipientId, title, message, type, relatedListingId]
  );
}

async function notifyRole(
  role,
  { title, message, type = 'system', relatedListingId = null, onlyVerifiedNgo = false },
  executor = pool
) {
  let sql = `SELECT u.id FROM users u`;
  if (onlyVerifiedNgo) {
    sql += ` INNER JOIN organizations o ON o.user_id = u.id WHERE u.role = ? AND u.account_status = 'active' AND o.verification_status = 'verified'`;
  } else {
    sql += ` WHERE u.role = ? AND u.account_status = 'active'`;
  }
  const [users] = await executor.query(sql, [role]);
  for (const user of users) {
    await createNotification(
      { recipientId: user.id, title, message, type, relatedListingId },
      executor
    );
  }
}

module.exports = {
  createNotification,
  notifyRole,
};
