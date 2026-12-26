// PostgreSQL connection pool. Every query in the project uses $1, $2 ...
// placeholders (parameterized queries), never string concatenation.
const { Pool, types } = require('pg');

// Return DATE columns as 'YYYY-MM-DD' strings and NUMERIC as numbers.
types.setTypeParser(1082, (v) => v);
types.setTypeParser(1700, (v) => parseFloat(v));
const { databaseUrl } = require('./env');
const logger = require('../utils/logger');

const pool = new Pool({
  connectionString: databaseUrl,
  max: 10,
  connectionTimeoutMillis: 5000, // give up connecting after 5 s instead of hanging
  query_timeout: 10000,          // no single query may hang longer than 10 s
  idleTimeoutMillis: 30000,
});

// If the database goes down, idle clients emit an error. Without this
// handler Node.js would crash; with it we just log and keep running.
pool.on('error', (err) => {
  logger.error('PostgreSQL pool error (database may be down)', err);
});

const query = (text, params) => pool.query(text, params);

/**
 * Runs several queries as ONE atomic transaction.
 * BEGIN -> work -> COMMIT, or ROLLBACK if anything throws.
 */
async function withTransaction(work) {
  const client = await pool.connect(); // if the DB is down this throws -> 503
  // While we hold the client, a lost connection is reported as an 'error'
  // event. Listening to it keeps Node.js from crashing; the failed query
  // below then throws and we roll back.
  const onError = (err) => logger.error('ERROR: DB connection lost during a transaction', err);
  client.on('error', onError);
  let failed = false;
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    failed = true;
    try {
      await client.query('ROLLBACK');
      logger.warn(`Transaction rolled back: ${err.message}`);
    } catch (rollbackErr) {
      // Connection is already dead: PostgreSQL discards the unfinished
      // transaction itself, so nothing is saved either way.
      logger.error('ERROR: DB connection lost - transaction rolled back by the server', rollbackErr);
    }
    throw err;
  } finally {
    client.removeListener('error', onError);
    client.release(failed); // a failed client is destroyed instead of reused
  }
}

module.exports = { pool, query, withTransaction };
