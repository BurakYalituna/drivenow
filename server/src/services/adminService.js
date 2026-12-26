// Administrator features: fleet, branches, categories, check-out/in,
// maintenance, dashboard and reservation search (FR-16 .. FR-22).
const { query, withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const { today } = require('../utils/dates');
const { calculateLateFee } = require('./pricingService');

// ---------- Vehicles (FR-16) ----------
async function listVehicles() {
  const { rows } = await query(
    `SELECT v.*, c.name AS category, c.daily_rate, b.name AS branch
     FROM vehicles v
     JOIN vehicle_categories c ON c.category_id = v.category_id
     JOIN branches b ON b.branch_id = v.branch_id
     ORDER BY v.vehicle_id`
  );
  return rows;
}

const vehicleParams = (d) => [d.categoryId, d.branchId, d.plate, d.brand, d.model, d.year,
  d.fuelType, d.transmission, d.seats, d.mileage, d.imageUrl || null];

async function createVehicle(d) {
  const { rows } = await query(
    `INSERT INTO vehicles (category_id, branch_id, plate, brand, model, year, fuel_type, transmission, seats, mileage, image_url)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING vehicle_id`,
    vehicleParams(d)
  );
  logger.info(`Vehicle ${rows[0].vehicle_id} (${d.plate}) added`);
  return rows[0];
}

async function updateVehicle(id, d) {
  const { rowCount } = await query(
    `UPDATE vehicles SET category_id=$1, branch_id=$2, plate=$3, brand=$4, model=$5, year=$6,
       fuel_type=$7, transmission=$8, seats=$9, mileage=$10, image_url=$11
     WHERE vehicle_id = $12`,
    [...vehicleParams(d), id]
  );
  if (!rowCount) throw new AppError(404, 'Vehicle not found.');
}

// Deactivate / reactivate. A car with upcoming bookings cannot be deactivated.
async function setVehicleStatus(id, status) {
  const { rows } = await query('SELECT status FROM vehicles WHERE vehicle_id = $1', [id]);
  if (!rows[0]) throw new AppError(404, 'Vehicle not found.');
  if (rows[0].status === 'rented') throw new AppError(409, 'The vehicle is currently rented.');
  if (status === 'inactive') {
    const future = await query(
      `SELECT 1 FROM reservations WHERE vehicle_id = $1 AND status IN ('confirmed','active') AND end_date >= CURRENT_DATE`,
      [id]
    );
    if (future.rowCount) throw new AppError(409, 'This vehicle has upcoming reservations and cannot be deactivated.');
  }
  await query('UPDATE vehicles SET status = $1 WHERE vehicle_id = $2', [status, id]);
}

// ---------- Maintenance (FR-20) ----------
async function listMaintenance(vehicleId) {
  const { rows } = await query(
    'SELECT * FROM maintenance_records WHERE vehicle_id = $1 ORDER BY service_date DESC', [vehicleId]
  );
  return rows;
}

async function addMaintenance(vehicleId, d) {
  await withTransaction(async (client) => {
    const { rows } = await client.query('SELECT status FROM vehicles WHERE vehicle_id = $1 FOR UPDATE', [vehicleId]);
    if (!rows[0]) throw new AppError(404, 'Vehicle not found.');
    if (rows[0].status === 'rented') throw new AppError(409, 'The vehicle is rented; record maintenance after it is returned.');
    await client.query(
      'INSERT INTO maintenance_records (vehicle_id, service_date, description, cost) VALUES ($1, $2, $3, $4)',
      [vehicleId, d.serviceDate, d.description, d.cost]
    );
    // A car in maintenance disappears from the search results.
    await client.query(`UPDATE vehicles SET status = 'maintenance' WHERE vehicle_id = $1`, [vehicleId]);
  });
}

async function finishMaintenance(vehicleId) {
  await withTransaction(async (client) => {
    const { rows } = await client.query('SELECT status FROM vehicles WHERE vehicle_id = $1 FOR UPDATE', [vehicleId]);
    if (!rows[0]) throw new AppError(404, 'Vehicle not found.');
    if (rows[0].status !== 'maintenance') throw new AppError(409, 'The vehicle is not in maintenance.');
    await client.query('UPDATE maintenance_records SET completed = TRUE WHERE vehicle_id = $1', [vehicleId]);
    await client.query(`UPDATE vehicles SET status = 'available' WHERE vehicle_id = $1`, [vehicleId]);
  });
}

// ---------- Branches and categories (FR-17) ----------
async function listAllBranches() {
  const { rows } = await query('SELECT * FROM branches ORDER BY branch_id');
  return rows;
}
async function createBranch(d) {
  const { rows } = await query(
    'INSERT INTO branches (name, city, address, phone, is_active) VALUES ($1,$2,$3,$4,$5) RETURNING branch_id',
    [d.name, d.city, d.address, d.phone, d.isActive]
  );
  return rows[0];
}
async function updateBranch(id, d) {
  const { rowCount } = await query(
    'UPDATE branches SET name=$1, city=$2, address=$3, phone=$4, is_active=$5 WHERE branch_id=$6',
    [d.name, d.city, d.address, d.phone, d.isActive, id]
  );
  if (!rowCount) throw new AppError(404, 'Branch not found.');
}
async function createCategory(d) {
  const { rows } = await query(
    'INSERT INTO vehicle_categories (name, daily_rate) VALUES ($1, $2) RETURNING category_id', [d.name, d.dailyRate]
  );
  return rows[0];
}
async function updateCategory(id, d) {
  const { rowCount } = await query(
    'UPDATE vehicle_categories SET name=$1, daily_rate=$2 WHERE category_id=$3', [d.name, d.dailyRate, id]
  );
  if (!rowCount) throw new AppError(404, 'Category not found.');
}

// ---------- Reservations (FR-18, FR-19, FR-22) ----------
async function searchReservations({ q, status, date }) {
  const where = ['TRUE'];
  const params = [];
  if (q) {
    params.push(`%${q}%`);
    where.push(`(u.full_name ILIKE $${params.length} OR v.plate ILIKE $${params.length} OR r.reservation_id::text = $${params.length + 1})`);
    params.push(q.trim());
  }
  if (status) { params.push(status); where.push(`r.status = $${params.length}`); }
  if (date) { params.push(date); where.push(`$${params.length}::date BETWEEN r.start_date AND r.end_date`); }

  // PII (phone, license) is returned only on this admin-only endpoint (RBAC).
  const { rows } = await query(
    `SELECT r.*, u.full_name, u.email, u.phone, u.driver_license_no,
            v.plate, v.brand, v.model, v.mileage,
            pb.name AS pickup_branch, rb.name AS return_branch
     FROM reservations r
     JOIN users u ON u.user_id = r.user_id
     JOIN vehicles v ON v.vehicle_id = r.vehicle_id
     JOIN branches pb ON pb.branch_id = r.pickup_branch_id
     JOIN branches rb ON rb.branch_id = r.return_branch_id
     WHERE ${where.join(' AND ')}
     ORDER BY r.start_date DESC, r.reservation_id DESC
     LIMIT 200`,
    params
  );
  return rows;
}

// FR-18: Confirmed -> Active, vehicle -> Rented
async function checkOut(id, { pickupMileage }) {
  await withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT r.status, r.start_date, r.vehicle_id, v.mileage
       FROM reservations r JOIN vehicles v ON v.vehicle_id = r.vehicle_id
       WHERE r.reservation_id = $1 FOR UPDATE OF r, v`, [id]
    );
    const r = rows[0];
    if (!r) throw new AppError(404, 'Reservation not found.');
    if (r.status !== 'confirmed') throw new AppError(409, 'Only confirmed reservations can be checked out.');
    if (r.start_date > today()) throw new AppError(409, 'The car can only be handed over on or after the pick-up date.');
    if (pickupMileage < r.mileage) throw new AppError(400, `Mileage cannot be lower than the last recorded value (${r.mileage} km).`);
    await client.query(`UPDATE reservations SET status='active', pickup_mileage=$1 WHERE reservation_id=$2`, [pickupMileage, id]);
    await client.query(`UPDATE vehicles SET status='rented', mileage=$1 WHERE vehicle_id=$2`, [pickupMileage, r.vehicle_id]);
  });
  logger.info(`Reservation ${id} checked out`);
}

// FR-19: Active -> Completed, late fee, vehicle back to Available
async function checkIn(id, { returnMileage, returnDate }) {
  const actual = returnDate || today();
  const result = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT r.*, c.daily_rate FROM reservations r
       JOIN vehicles v ON v.vehicle_id = r.vehicle_id
       JOIN vehicle_categories c ON c.category_id = v.category_id
       WHERE r.reservation_id = $1 FOR UPDATE OF r, v`, [id]
    );
    const r = rows[0];
    if (!r) throw new AppError(404, 'Reservation not found.');
    if (r.status !== 'active') throw new AppError(409, 'Only active rentals can be checked in.');
    if (returnMileage < r.pickup_mileage) throw new AppError(400, `Return mileage cannot be lower than the pick-up mileage (${r.pickup_mileage} km).`);
    if (actual < r.start_date) throw new AppError(400, 'Return date cannot be before the pick-up date.');

    const late = calculateLateFee(r.end_date, actual, r.daily_rate);
    if (late.fee > 0) {
      await client.query(
        `INSERT INTO payments (reservation_id, amount, method) VALUES ($1, $2, 'cash')`, [id, late.fee]
      );
    }
    await client.query(
      `UPDATE reservations SET status='completed', return_mileage=$1, actual_return_date=$2 WHERE reservation_id=$3`,
      [returnMileage, actual, id]
    );
    // The car stays at the branch it was returned to.
    await client.query(
      `UPDATE vehicles SET status='available', mileage=$1, branch_id=$2 WHERE vehicle_id=$3`,
      [returnMileage, r.return_branch_id, r.vehicle_id]
    );
    return late;
  });
  logger.info(`Reservation ${id} checked in (late days: ${result.lateDays})`);
  return result;
}

// No-show: admin cancels without refund
async function cancelNoShow(id) {
  const { rowCount } = await query(
    `UPDATE reservations SET status='cancelled' WHERE reservation_id=$1 AND status IN ('pending','confirmed')`, [id]
  );
  if (!rowCount) throw new AppError(409, 'Only pending or confirmed reservations can be cancelled.');
}

// ---------- Dashboard (FR-21) ----------
async function dashboard() {
  const [counts, revenue, categories, fleet, recent] = await Promise.all([
    query(`SELECT
             COUNT(*) FILTER (WHERE status='active') AS active_rentals,
             COUNT(*) FILTER (WHERE status='confirmed') AS upcoming,
             COUNT(*) FILTER (WHERE status='confirmed' AND start_date <= CURRENT_DATE) AS to_check_out,
             COUNT(*) FILTER (WHERE status='active' AND end_date <= CURRENT_DATE) AS to_check_in
           FROM reservations`),
    query(`SELECT COALESCE(SUM(amount),0) AS this_month FROM payments
           WHERE status='paid' AND date_trunc('month', paid_at) = date_trunc('month', NOW())`),
    query(`SELECT c.name, COUNT(r.reservation_id)::int AS rentals
           FROM vehicle_categories c
           LEFT JOIN vehicles v ON v.category_id = c.category_id
           LEFT JOIN reservations r ON r.vehicle_id = v.vehicle_id AND r.status <> 'cancelled'
           GROUP BY c.name ORDER BY rentals DESC`),
    query(`SELECT status, COUNT(*)::int AS count FROM vehicles GROUP BY status`),
    query(`SELECT r.reservation_id, r.start_date, r.end_date, r.status, u.full_name, v.plate
           FROM reservations r JOIN users u ON u.user_id=r.user_id JOIN vehicles v ON v.vehicle_id=r.vehicle_id
           ORDER BY r.created_at DESC LIMIT 6`),
  ]);
  const c = counts.rows[0];
  return {
    activeRentals: Number(c.active_rentals),
    upcoming: Number(c.upcoming),
    toCheckOut: Number(c.to_check_out),
    toCheckIn: Number(c.to_check_in),
    revenueThisMonth: revenue.rows[0].this_month,
    categories: categories.rows,
    fleet: fleet.rows,
    recent: recent.rows,
  };
}

module.exports = {
  listVehicles, createVehicle, updateVehicle, setVehicleStatus,
  listMaintenance, addMaintenance, finishMaintenance,
  listAllBranches, createBranch, updateBranch, createCategory, updateCategory,
  searchReservations, checkOut, checkIn, cancelNoShow, dashboard,
};
