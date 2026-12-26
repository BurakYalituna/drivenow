// Integration tests: real HTTP requests against the Express app and a real
// PostgreSQL test database. They also prove the security rules from the
// presentation (SQL injection, XSS, RBAC, double booking, rate limiting).
//
// Run:  TEST_DATABASE_URL=postgresql://postgres:pw@127.0.0.1:5432/drivenow_test npm run test:integration
// The test database is wiped and re-seeded first, so NEVER point it at real data.
const test = require('node:test');
const assert = require('node:assert');
const { execSync } = require('node:child_process');
const path = require('node:path');

const TEST_DB = process.env.TEST_DATABASE_URL;
if (!TEST_DB) {
  test('integration tests', { skip: 'TEST_DATABASE_URL is not set' }, () => {});
  return;
}
process.env.DATABASE_URL = TEST_DB;
process.env.JWT_SECRET = process.env.JWT_SECRET || 'integration-test-secret';
process.env.LOGIN_RATE_LIMIT = '30';
process.env.BCRYPT_COST = '4'; // faster hashing in tests only
process.env.NODE_ENV = 'test';

execSync('node db/setup.js', { cwd: path.join(__dirname, '..'), env: process.env, stdio: 'ignore' });

const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/config/db');
const { today, addDays } = require('../src/utils/dates');

const card = { cardHolder: 'Test User', cardNumber: '4242 4242 4242 4242', expiry: '12/29', cvc: '123' };
const login = async (email, password) => (await request(app).post('/api/auth/login').send({ email, password })).body.token;
let customer;
let admin;

test.before(async () => {
  customer = await login('ahmet@example.com', 'Demo1234');
  admin = await login('admin@drivenow.com', 'Admin1234');
});
test.after(() => pool.end());

test('health check works', async () => {
  const res = await request(app).get('/api/health');
  assert.strictEqual(res.status, 200);
});

test('SECURITY: SQL injection in login is rejected by validation (400)', async () => {
  const res = await request(app).post('/api/auth/login')
    .send({ email: "' OR '1'='1'; DROP TABLE users;--", password: 'x' });
  assert.strictEqual(res.status, 400);
  const users = await pool.query('SELECT COUNT(*)::int AS n FROM users');
  assert.ok(users.rows[0].n > 0, 'users table still exists');
});

test('SECURITY: wrong password gives one generic message (401)', async () => {
  const res = await request(app).post('/api/auth/login').send({ email: 'ahmet@example.com', password: 'wrong123' });
  assert.strictEqual(res.status, 401);
  assert.strictEqual(res.body.error, 'E-mail or password is incorrect.');
});

test('SECURITY: unknown fields such as "role" are rejected on register', async () => {
  const res = await request(app).post('/api/auth/register').send({
    fullName: 'Eve Hacker', email: 'eve@example.com', phone: '+90 555 000 0000',
    password: 'abc12345', driverLicenseNo: 'TR-99999', role: 'admin',
  });
  assert.strictEqual(res.status, 400);
});

test('RBAC: no token -> 401, customer on admin endpoint -> 403, admin -> 200', async () => {
  assert.strictEqual((await request(app).get('/api/reservations/me')).status, 401);
  assert.strictEqual((await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${customer}`)).status, 403);
  assert.strictEqual((await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${admin}`)).status, 200);
});

test('privacy: stored passwords are bcrypt hashes, never plain text', async () => {
  const { rows } = await pool.query(`SELECT password_hash FROM users WHERE email = 'ahmet@example.com'`);
  assert.match(rows[0].password_hash, /^\$2[aby]\$/);
  assert.notStrictEqual(rows[0].password_hash, 'Demo1234');
});

test('FR-10: return date before pick-up date is rejected (400)', async () => {
  const res = await request(app).post('/api/reservations').set('Authorization', `Bearer ${customer}`)
    .send({ vehicleId: 3, startDate: addDays(today(), 5), endDate: addDays(today(), 3), returnBranchId: 1, payment: card });
  assert.strictEqual(res.status, 400);
});

test('FR-08/09/11: booking works once, the same car for overlapping dates is refused (409)', async () => {
  const body = { vehicleId: 3, startDate: addDays(today(), 10), endDate: addDays(today(), 13), returnBranchId: 1, payment: card };
  const first = await request(app).post('/api/reservations').set('Authorization', `Bearer ${customer}`).send(body);
  assert.strictEqual(first.status, 201);
  assert.strictEqual(first.body.total, 3 * 900); // 3 days x Economy daily rate

  const overlap = { ...body, startDate: addDays(today(), 12), endDate: addDays(today(), 15) };
  const second = await request(app).post('/api/reservations').set('Authorization', `Bearer ${customer}`).send(overlap);
  assert.strictEqual(second.status, 409);
});

test('FR-11: the database itself refuses an overlapping booking (exclusion constraint)', async () => {
  await assert.rejects(
    pool.query(
      `INSERT INTO reservations (user_id, vehicle_id, pickup_branch_id, return_branch_id, start_date, end_date, total_price, status)
       VALUES (2, 3, 2, 2, $1, $2, 900, 'confirmed')`,
      [addDays(today(), 11), addDays(today(), 12)]
    ),
    (err) => err.code === '23P01'
  );
});

test('FR-12: a declined card keeps the reservation pending (402)', async () => {
  const res = await request(app).post('/api/reservations').set('Authorization', `Bearer ${customer}`)
    .send({ vehicleId: 4, startDate: addDays(today(), 20), endDate: addDays(today(), 22), returnBranchId: 3,
      payment: { ...card, cardNumber: '4000 0000 0000 0002' } });
  assert.strictEqual(res.status, 402);
  const { rows } = await pool.query('SELECT status FROM reservations WHERE reservation_id = $1', [res.body.reservationId]);
  assert.strictEqual(rows[0].status, 'pending');
});

test('SECURITY: HTML/script in a review is stripped before it is stored (XSS)', async () => {
  // reservation 3 = Ahmet's completed rental of vehicle 9 in the demo data
  const res = await request(app).post('/api/reservations/3/review').set('Authorization', `Bearer ${customer}`)
    .send({ rating: 4, comment: '<script>alert(document.cookie)</script>Nice SUV' });
  assert.strictEqual(res.status, 201);
  const detail = await request(app).get('/api/vehicles/9');
  const comment = detail.body.reviews.find((r) => r.comment.includes('Nice SUV')).comment;
  assert.ok(!comment.includes('<script>'), 'script tag removed');
});

test('FR-19: checking in an overdue rental adds a late fee', async () => {
  // reservation 4 = Mehmet's active rental that ended yesterday
  const res = await request(app).patch('/api/admin/reservations/4/checkin').set('Authorization', `Bearer ${admin}`)
    .send({ returnMileage: 38500 });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.lateDays, 1);
  assert.strictEqual(res.body.fee, 900);
});

test('ETHICS: a customer can delete their account and data in one request', async () => {
  const reg = await request(app).post('/api/auth/register').send({
    fullName: 'Delete Me', email: 'deleteme@example.com', phone: '+90 555 111 2222',
    password: 'abc12345', driverLicenseNo: 'TR-55555',
  });
  assert.strictEqual(reg.status, 201);
  const del = await request(app).delete('/api/me').set('Authorization', `Bearer ${reg.body.token}`);
  assert.strictEqual(del.status, 200);
  const { rowCount } = await pool.query(`SELECT 1 FROM users WHERE email = 'deleteme@example.com'`);
  assert.strictEqual(rowCount, 0);
});

test('SECURITY: brute-force login attempts are rate limited (429)', async () => {
  let last;
  for (let i = 0; i < 31; i++) {
    last = await request(app).post('/api/auth/login').send({ email: 'x@example.com', password: 'bad' });
  }
  assert.strictEqual(last.status, 429);
});
