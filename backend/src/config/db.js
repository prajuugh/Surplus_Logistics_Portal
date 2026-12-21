const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'surplus_food_portal',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: 'local',
  allowPublicKeyRetrieval: true,
});

/**
 * Execute a callback inside an InnoDB database transaction.
 * Rolls back automatically on any error.
 */
async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Mark any Available listings whose collection_deadline has passed as Expired.
 * Keeps availability accurate on reads and claims (FR-16).
 */
async function syncExpiredListings(executor = pool) {
  await executor.query(
    `UPDATE food_listings
     SET status = 'Expired', updated_at = NOW()
     WHERE status = 'Available' AND collection_deadline <= NOW()`
  );
}

module.exports = {
  pool,
  withTransaction,
  syncExpiredListings,
};
