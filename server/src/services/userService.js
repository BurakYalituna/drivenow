// The user's own data: profile, export and account deletion.
const { query, withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

async function getProfile(userId) {
  const { rows } = await query(
    `SELECT user_id, full_name, email, phone, driver_license_no, role, marketing_opt_in, created_at
     FROM users WHERE user_id = $1`, [userId]
  );
  return rows[0];
}

// "Download my data": everything we store about the user (except the password hash)
async function exportData(userId) {
  const profile = await getProfile(userId);
  const reservations = await query(
    `SELECT r.reservation_id, r.start_date, r.end_date, r.total_price, r.status, v.brand, v.model, v.plate
     FROM reservations r JOIN vehicles v ON v.vehicle_id = r.vehicle_id WHERE r.user_id = $1`, [userId]
  );
  const payments = await query(
    `SELECT p.payment_id, p.reservation_id, p.amount, p.method, p.card_last4, p.paid_at, p.status
     FROM payments p JOIN reservations r ON r.reservation_id = p.reservation_id WHERE r.user_id = $1`, [userId]
  );
  const reviews = await query('SELECT reservation_id, rating, comment, created_at FROM reviews WHERE user_id = $1', [userId]);
  return { exportedAt: new Date().toISOString(), profile, reservations: reservations.rows, payments: payments.rows, reviews: reviews.rows };
}

// "Delete My Account & Data": one step, everything removed in one transaction.
async function deleteAccount(userId) {
  await withTransaction(async (client) => {
    const { rows } = await client.query('SELECT role FROM users WHERE user_id = $1 FOR UPDATE', [userId]);
    if (rows[0]?.role === 'admin') throw new AppError(409, 'Administrator accounts cannot be deleted here.');
    const open = await client.query(
      `SELECT 1 FROM reservations WHERE user_id = $1 AND status IN ('confirmed', 'active')`, [userId]
    );
    if (open.rowCount) {
      throw new AppError(409, 'You have an upcoming or active rental. Please cancel or complete it before deleting your account.');
    }
    // reservations, payments and reviews are removed by ON DELETE CASCADE
    await client.query('DELETE FROM users WHERE user_id = $1', [userId]);
  });
  logger.info(`Account deleted: user_id=${userId}`);
}

module.exports = { getProfile, exportData, deleteAccount };
