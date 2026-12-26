// Customer side of the rental life cycle:
// Pending -> Confirmed -> (Active -> Completed by admin) or Cancelled
const { query, withTransaction } = require('../config/db');
const { demoTxDelayMs } = require('../config/env');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const { today } = require('../utils/dates');
const { calculatePrice, chargeCard } = require('./pricingService');
const { validateRange } = require('./vehicleService');

const PENDING_MINUTES = 15;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Locks the vehicle row and checks it is free for the dates (FR-11).
// FOR UPDATE makes two customers booking the same car at the same moment
// wait for each other, so only one of them can succeed.
async function lockAndCheckVehicle(client, vehicleId, startDate, endDate) {
  const { rows } = await client.query(
    `SELECT v.vehicle_id, v.branch_id, v.status, c.daily_rate
     FROM vehicles v JOIN vehicle_categories c ON c.category_id = v.category_id
     WHERE v.vehicle_id = $1 FOR UPDATE OF v`,
    [vehicleId]
  );
  const vehicle = rows[0];
  if (!vehicle || vehicle.status === 'inactive') throw new AppError(404, 'Vehicle not found.');
  if (vehicle.status === 'maintenance') throw new AppError(409, 'This vehicle is in maintenance and cannot be booked.');

  const overlap = await client.query(
    `SELECT 1 FROM reservations
     WHERE vehicle_id = $1 AND status IN ('confirmed', 'active')
       AND daterange(start_date, end_date, '[)') && daterange($2::date, $3::date, '[)')`,
    [vehicleId, startDate, endDate]
  );
  if (overlap.rowCount) throw new AppError(409, 'This vehicle is no longer available for the selected dates.');
  const overdue = await client.query(
    `SELECT 1 FROM reservations WHERE vehicle_id = $1 AND status = 'active' AND end_date < CURRENT_DATE`, [vehicleId]
  );
  if (overdue.rowCount) throw new AppError(409, 'This vehicle has not been returned yet and cannot be booked right now.');
  return vehicle;
}

// Records a successful payment and confirms the reservation (FR-12).
async function payAndConfirm(client, reservationId, amount, card) {
  const charge = chargeCard(card, amount);
  if (!charge.success) return charge;
  await client.query(
    `INSERT INTO payments (reservation_id, amount, method, card_last4) VALUES ($1, $2, 'card', $3)`,
    [reservationId, amount, charge.last4]
  );
  await client.query(`UPDATE reservations SET status = 'confirmed' WHERE reservation_id = $1`, [reservationId]);
  return charge;
}

// FR-08 .. FR-12: create a reservation and pay for it in ONE transaction
async function create(userId, data) {
  validateRange(data.startDate, data.endDate);

  const result = await withTransaction(async (client) => {
    const vehicle = await lockAndCheckVehicle(client, data.vehicleId, data.startDate, data.endDate);

    const branch = await client.query('SELECT 1 FROM branches WHERE branch_id = $1 AND is_active', [data.returnBranchId]);
    if (!branch.rowCount) throw new AppError(400, 'Please choose a valid return branch.');

    const { days, total } = calculatePrice(data.startDate, data.endDate, vehicle.daily_rate);
    const { rows } = await client.query(
      `INSERT INTO reservations (user_id, vehicle_id, pickup_branch_id, return_branch_id, start_date, end_date, total_price)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING reservation_id`,
      [userId, data.vehicleId, vehicle.branch_id, data.returnBranchId, data.startDate, data.endDate, total]
    );
    const reservationId = rows[0].reservation_id;

    const charge = await payAndConfirm(client, reservationId, total, data.payment);

    if (demoTxDelayMs > 0) {
      // Presentation only: gives time to stop PostgreSQL before COMMIT.
      logger.warn(`DEMO: waiting ${demoTxDelayMs} ms before COMMIT of reservation ${reservationId}`);
      await sleep(demoTxDelayMs);
    }
    return { reservationId, days, total, charge };
  });

  if (!result.charge.success) {
    // The reservation is kept as Pending for 15 minutes so the customer can retry.
    logger.info(`Payment declined, reservation ${result.reservationId} kept as pending`);
    throw new AppError(402, `${result.charge.reason} Your reservation is kept for ${PENDING_MINUTES} minutes; you can try another card from My Reservations.`, {
      reservationId: result.reservationId,
    });
  }
  logger.info(`Reservation ${result.reservationId} confirmed for user_id=${userId}`);
  return { reservationId: result.reservationId, days: result.days, total: result.total, status: 'confirmed' };
}

// Retry payment for a Pending reservation
async function pay(userId, reservationId, card) {
  const result = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT * FROM reservations WHERE reservation_id = $1 AND user_id = $2 FOR UPDATE`,
      [reservationId, userId]
    );
    const r = rows[0];
    if (!r) throw new AppError(404, 'Reservation not found.');
    if (r.status !== 'pending') throw new AppError(409, 'This reservation does not need a payment.');
    if (Date.now() - new Date(r.created_at).getTime() > PENDING_MINUTES * 60000) {
      await client.query(`UPDATE reservations SET status = 'cancelled' WHERE reservation_id = $1`, [reservationId]);
      return { expired: true };
    }
    await lockAndCheckVehicle(client, r.vehicle_id, r.start_date, r.end_date);
    return payAndConfirm(client, reservationId, r.total_price, card);
  });
  if (result.expired) throw new AppError(409, 'This reservation expired because it was not paid within 15 minutes.');
  if (!result.success) throw new AppError(402, result.reason);
  return { reservationId, status: 'confirmed' };
}

// FR-13: cancel up to one day before pick-up; payment is marked refunded
async function cancel(userId, reservationId) {
  await withTransaction(async (client) => {
    const { rows } = await client.query(
      'SELECT status, start_date FROM reservations WHERE reservation_id = $1 AND user_id = $2 FOR UPDATE',
      [reservationId, userId]
    );
    const r = rows[0];
    if (!r) throw new AppError(404, 'Reservation not found.');
    if (!['pending', 'confirmed'].includes(r.status)) {
      throw new AppError(409, 'Only pending or confirmed reservations can be cancelled.');
    }
    if (r.status === 'confirmed' && r.start_date <= today()) {
      throw new AppError(409, 'Reservations can only be cancelled at least 24 hours before pick-up.');
    }
    await client.query(`UPDATE reservations SET status = 'cancelled' WHERE reservation_id = $1`, [reservationId]);
    await client.query(`UPDATE payments SET status = 'refunded' WHERE reservation_id = $1`, [reservationId]);
  });
  logger.info(`Reservation ${reservationId} cancelled by user_id=${userId}`);
}

// FR-14
async function listMine(userId) {
  const { rows } = await query(
    `SELECT r.reservation_id, r.start_date, r.end_date, r.total_price, r.status, r.created_at,
            v.vehicle_id, v.brand, v.model, v.plate, v.image_url, c.name AS category,
            pb.name AS pickup_branch, rb.name AS return_branch,
            (rv.review_id IS NOT NULL) AS has_review,
            COALESCE((SELECT SUM(amount) FROM payments p WHERE p.reservation_id = r.reservation_id AND p.status = 'paid'), 0) AS paid
     FROM reservations r
     JOIN vehicles v ON v.vehicle_id = r.vehicle_id
     JOIN vehicle_categories c ON c.category_id = v.category_id
     JOIN branches pb ON pb.branch_id = r.pickup_branch_id
     JOIN branches rb ON rb.branch_id = r.return_branch_id
     LEFT JOIN reviews rv ON rv.reservation_id = r.reservation_id
     WHERE r.user_id = $1
     ORDER BY r.start_date DESC`,
    [userId]
  );
  return rows;
}

// FR-15: one review per completed rental
async function addReview(userId, reservationId, { rating, comment }) {
  const { rows } = await query(
    'SELECT status FROM reservations WHERE reservation_id = $1 AND user_id = $2',
    [reservationId, userId]
  );
  if (!rows[0]) throw new AppError(404, 'Reservation not found.');
  if (rows[0].status !== 'completed') throw new AppError(409, 'You can only review completed rentals.');
  try {
    await query(
      'INSERT INTO reviews (reservation_id, user_id, rating, comment) VALUES ($1, $2, $3, $4)',
      [reservationId, userId, rating, comment]
    );
  } catch (err) {
    if (err.code === '23505') throw new AppError(409, 'You have already reviewed this rental.');
    throw err;
  }
}

// Pending reservations that were never paid are cancelled after 15 minutes.
async function expirePending() {
  try {
    const { rowCount } = await query(
      `UPDATE reservations SET status = 'cancelled'
       WHERE status = 'pending' AND created_at < NOW() - INTERVAL '${PENDING_MINUTES} minutes'`
    );
    if (rowCount) logger.info(`Expired ${rowCount} unpaid pending reservation(s)`);
  } catch (err) {
    logger.error('Could not expire pending reservations (database unavailable?)', err);
  }
}

module.exports = { create, pay, cancel, listMine, addReview, expirePending };
