// Central error handler. The user always gets a short, friendly message.
// Stack traces and SQL details only go to logs/error.log, never to the browser.
const logger = require('../utils/logger');

const DB_DOWN_CODES = new Set([
  'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EPIPE',
  '57P01', '57P02', '57P03', '08000', '08003', '08006', '08001',
]);

function isDatabaseDown(err) {
  return (
    DB_DOWN_CODES.has(err.code) ||
    /Connection terminated|connection timeout|Client has encountered a connection error/i.test(err.message || '')
  );
}

// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler(err, req, res, next) {
  // Malformed or oversized JSON body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The request is too large.' });
  }
  // Errors we threw on purpose (validation, not found, forbidden ...)
  if (err.status && err.status < 500) {
    return res.status(err.status).json({ error: err.message, ...err.extra });
  }
  // PostgreSQL constraint errors
  if (err.code === '23P01') {
    return res.status(409).json({ error: 'This vehicle is no longer available for the selected dates.' });
  }
  if (err.code === '23505') {
    return res.status(409).json({ error: 'This record already exists.' });
  }
  if (err.code === '23503') {
    return res.status(409).json({ error: 'This record is still used by other data and cannot be changed.' });
  }

  if (isDatabaseDown(err)) {
    const what = req.method === 'GET' ? 'request failed' : 'transaction rolled back, no changes saved';
    logger.error(`ERROR: DB connection refused - ${what} (${req.method} ${req.originalUrl.split('?')[0]})`, err);
    return res.status(503).json({
      error: 'Action could not be completed due to a temporary service interruption. No changes were saved. Please try again shortly.',
    });
  }

  logger.error(`Unhandled error on ${req.method} ${req.originalUrl}`, err);
  return res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
};
