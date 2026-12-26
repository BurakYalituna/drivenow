const { query } = require('../config/db');
const AppError = require('../utils/AppError');
const { today } = require('../utils/dates');

const BASE_SELECT = `
  SELECT v.vehicle_id, v.plate, v.brand, v.model, v.year, v.fuel_type, v.transmission,
         v.seats, v.mileage, v.status, v.image_url,
         c.category_id, c.name AS category, c.daily_rate,
         b.branch_id, b.name AS branch, b.city
  FROM vehicles v
  JOIN vehicle_categories c ON c.category_id = v.category_id
  JOIN branches b ON b.branch_id = v.branch_id`;

// FR-05 (filters) and FR-06 (availability for a date range).
// The query is built from fixed SQL pieces; user values only go into
// the params array ($1, $2 ...), so SQL injection is not possible.
async function search(f) {
  const where = [`v.status NOT IN ('maintenance', 'inactive')`, 'b.is_active = TRUE'];
  const params = [];
  const add = (sql, value) => { params.push(value); where.push(sql.replace('?', `$${params.length}`)); };

  if (f.branchId) add('v.branch_id = ?', f.branchId);
  if (f.categoryId) add('v.category_id = ?', f.categoryId);
  if (f.transmission) add('v.transmission = ?', f.transmission);
  if (f.fuelType) add('v.fuel_type = ?', f.fuelType);
  if (f.maxPrice) add('c.daily_rate <= ?', f.maxPrice);

  // A car that is overdue (still out after its return date) is not offered
  where.push(`NOT EXISTS (SELECT 1 FROM reservations od WHERE od.vehicle_id = v.vehicle_id
                AND od.status = 'active' AND od.end_date < CURRENT_DATE)`);

  if (f.startDate) {
    validateRange(f.startDate, f.endDate);
    params.push(f.startDate, f.endDate);
    where.push(`NOT EXISTS (
      SELECT 1 FROM reservations r
      WHERE r.vehicle_id = v.vehicle_id
        AND r.status IN ('confirmed', 'active')
        AND daterange(r.start_date, r.end_date, '[)') && daterange($${params.length - 1}::date, $${params.length}::date, '[)'))`);
  }

  const { rows } = await query(
    `${BASE_SELECT} WHERE ${where.join(' AND ')} ORDER BY c.daily_rate, v.brand, v.model`,
    params
  );
  return rows;
}

// FR-10
function validateRange(startDate, endDate) {
  if (startDate < today()) throw new AppError(400, 'Pick-up date cannot be in the past.');
  if (endDate <= startDate) throw new AppError(400, 'Return date must be after the pick-up date.');
}

// FR-07: details + reviews. Reviewers are shown as "Burak Y." (privacy).
async function getById(id) {
  const { rows } = await query(`${BASE_SELECT} WHERE v.vehicle_id = $1 AND v.status <> 'inactive'`, [id]);
  if (!rows[0]) throw new AppError(404, 'Vehicle not found.');
  const reviews = await query(
    `SELECT rv.rating, rv.comment, rv.created_at,
            split_part(u.full_name, ' ', 1) || ' ' || left(split_part(u.full_name, ' ', 2), 1) || '.' AS reviewer
     FROM reviews rv
     JOIN reservations r ON r.reservation_id = rv.reservation_id
     JOIN users u ON u.user_id = rv.user_id
     WHERE r.vehicle_id = $1
     ORDER BY rv.created_at DESC`,
    [id]
  );
  const ratings = reviews.rows.map((r) => r.rating);
  const avg = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;
  return { ...rows[0], reviews: reviews.rows, averageRating: avg && Math.round(avg * 10) / 10 };
}

async function listBranches() {
  const { rows } = await query(
    'SELECT branch_id, name, city, address, phone FROM branches WHERE is_active = TRUE ORDER BY city, name'
  );
  return rows;
}

async function listCategories() {
  const { rows } = await query('SELECT category_id, name, daily_rate FROM vehicle_categories ORDER BY daily_rate');
  return rows;
}

module.exports = { search, getById, listBranches, listCategories, validateRange };
