// Authentication (who are you?) and authorization (are you allowed?).
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config/env');
const { query } = require('../config/db');
const AppError = require('../utils/AppError');

async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError(401, 'Please log in to continue.');

  let payload;
  try {
    payload = jwt.verify(token, jwtSecret);
  } catch {
    throw new AppError(401, 'Your session has expired. Please log in again.');
  }
  // Make sure the account still exists (it may have been deleted).
  const { rows } = await query(
    'SELECT user_id, full_name, email, role FROM users WHERE user_id = $1',
    [payload.userId]
  );
  if (!rows[0]) throw new AppError(401, 'Account not found. Please log in again.');
  req.user = { id: rows[0].user_id, role: rows[0].role, fullName: rows[0].full_name };
  next();
}

// Role-based access control (FR-04): authorize('admin')
const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    throw new AppError(403, 'You do not have permission to do this.');
  }
  next();
};

module.exports = { authenticate, authorize };
