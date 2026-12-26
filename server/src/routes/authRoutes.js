const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const { loginRateLimit } = require('../config/env');
const validate = require('../middleware/validate');
const schemas = require('../validators/schemas');
const c = require('../controllers/authController');

// Brute-force protection: too many attempts -> 429 Too Many Requests
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: loginRateLimit,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

router.post('/register', limiter, validate(schemas.register), c.register);
router.post('/login', limiter, validate(schemas.login), c.login);

module.exports = router;
