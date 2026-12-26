const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { jwtSecret, jwtExpiresIn, bcryptCost } = require('../config/env');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

function makeToken(user) {
  return jwt.sign({ userId: user.user_id, role: user.role }, jwtSecret, { expiresIn: jwtExpiresIn });
}
const publicUser = (u) => ({ id: u.user_id, fullName: u.full_name, email: u.email, role: u.role });

// FR-01, FR-02
async function register(data) {
  const exists = await query('SELECT 1 FROM users WHERE email = $1', [data.email]);
  if (exists.rowCount) throw new AppError(409, 'An account with this e-mail already exists.');

  const hash = await bcrypt.hash(data.password, bcryptCost); // bcrypt, cost factor 12
  const { rows } = await query(
    `INSERT INTO users (full_name, email, password_hash, phone, driver_license_no, marketing_opt_in)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING user_id, full_name, email, role`,
    [data.fullName, data.email, hash, data.phone, data.driverLicenseNo, data.marketingOptIn]
  );
  logger.info(`New user registered: user_id=${rows[0].user_id}, email=${rows[0].email}`);
  return { token: makeToken(rows[0]), user: publicUser(rows[0]) };
}

// FR-03
async function login({ email, password }) {
  const { rows } = await query(
    'SELECT user_id, full_name, email, role, password_hash FROM users WHERE email = $1',
    [email]
  );
  const user = rows[0];
  // Same message for "no such user" and "wrong password" so attackers
  // cannot find out which e-mails are registered.
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    logger.warn(`Failed login attempt for email=${email}`);
    throw new AppError(401, 'E-mail or password is incorrect.');
  }
  logger.info(`User logged in: user_id=${user.user_id}, email=${user.email}`);
  return { token: makeToken(user), user: publicUser(user) };
}

module.exports = { register, login };
