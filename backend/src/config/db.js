const path = require('path');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function getDbConfig() {
  const connectionUrl = process.env.MYSQL_URL || process.env.DATABASE_URL;
  const sslEnabled = process.env.DB_SSL === 'true';

  if (connectionUrl) {
    const parsed = new URL(connectionUrl);
    return {
      host: parsed.hostname,
      port: Number(parsed.port || 3306),
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, '') || 'railway',
      ...(sslEnabled ? { ssl: { rejectUnauthorized: false } } : {}),
    };
  }

  return {
    host: process.env.DB_HOST || process.env.MYSQLHOST || 'localhost',
    port: Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306),
    user: process.env.DB_USER || process.env.MYSQLUSER || 'root',
    password:
      process.env.DB_PASSWORD !== undefined && process.env.DB_PASSWORD !== ''
        ? process.env.DB_PASSWORD
        : process.env.MYSQLPASSWORD || '',
    database: process.env.DB_NAME || process.env.MYSQLDATABASE || 'surplus_food_portal',
    ...(sslEnabled ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

const dbConfig = getDbConfig();

const pool = mysql.createPool({
  ...dbConfig,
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
  getDbConfig,
  withTransaction,
  syncExpiredListings,
};
