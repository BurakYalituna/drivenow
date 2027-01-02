// npm run db:setup
// Creates the database (if needed), the tables (schema.sql) and demo data.
// WARNING: drops and recreates all DriveNow tables.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const bcrypt = require('bcryptjs');
const { today, addDays } = require('../src/utils/dates');

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL is missing. Copy .env.example to .env first.'); process.exit(1); }

// Creates the database only if it does not exist yet. Hosted databases
// (e.g. Render PostgreSQL) already exist, so for them this just connects and returns.
async function ensureDatabase() {
  const probe = new Client({ connectionString: url });
  try {
    await probe.connect();
    await probe.end();
    return;
  } catch (err) {
    if (err.code !== '3D000') throw err; // 3D000 = database does not exist
  }
  const target = new URL(url);
  const dbName = target.pathname.slice(1);
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const c = new Client({ connectionString: admin.toString() });
  await c.connect();
  await c.query(`CREATE DATABASE "${dbName.replace(/"/g, '')}"`);
  console.log(`Database "${dbName}" created.`);
  await c.end();
}

async function main() {
  await ensureDatabase();
  const db = new Client({ connectionString: url });
  await db.connect();

  await db.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  console.log('Tables created.');

  const cost = Number(process.env.BCRYPT_COST) || 12;
  const adminHash = await bcrypt.hash('Admin1234', cost);
  const demoHash = await bcrypt.hash('Demo1234', cost);

  await db.query(`INSERT INTO users (full_name, email, password_hash, phone, driver_license_no, role) VALUES
    ('DriveNow Admin', 'admin@drivenow.com', $1, '+90 346 111 2233', 'ADMIN-0001', 'admin'),
    ('Ahmet Yılmaz', 'ahmet@example.com', $2, '+90 532 111 2233', 'TR58-123456', 'customer'),
    ('Elif Kaya', 'elif@example.com', $2, '+90 533 444 5566', 'TR06-654321', 'customer'),
    ('Mehmet Demir', 'mehmet@example.com', $2, '+90 535 777 8899', 'TR38-112233', 'customer')`,
  [adminHash, demoHash]);

  await db.query(`INSERT INTO branches (name, city, address, phone) VALUES
    ('Sivas City Center', 'Sivas', 'İstasyon Cd. No:12, Merkez', '+90 346 221 1000'),
    ('Sivas Bus Terminal', 'Sivas', 'Sivas Şehirlerarası Otobüs Terminali', '+90 346 221 2000'),
    ('Ankara Esenboğa Airport', 'Ankara', 'Esenboğa Havalimanı Dış Hatlar Geliş', '+90 312 398 3000'),
    ('Kayseri City Center', 'Kayseri', 'Cumhuriyet Mh. Sivas Cd. No:45', '+90 352 222 4000')`);

  await db.query(`INSERT INTO vehicle_categories (name, daily_rate) VALUES
    ('Economy', 900), ('Compact', 1200), ('SUV', 1800), ('Premium', 2800)`);

  // category, branch, plate, brand, model, year, fuel, gear, seats, km
  const cars = [
    [1, 1, '58 ABC 101', 'Fiat', 'Egea', 2023, 'diesel', 'manual', 5, 24500],
    [1, 1, '58 ABC 102', 'Renault', 'Clio', 2022, 'gasoline', 'manual', 5, 38200],
    [1, 2, '58 ABC 103', 'Hyundai', 'i20', 2023, 'gasoline', 'automatic', 5, 15100],
    [1, 3, '06 DRN 104', 'Fiat', 'Egea', 2024, 'gasoline', 'automatic', 5, 8900],
    [2, 1, '58 CMP 201', 'Toyota', 'Corolla', 2023, 'hybrid', 'automatic', 5, 21000],
    [2, 2, '58 CMP 202', 'Volkswagen', 'Golf', 2022, 'diesel', 'automatic', 5, 45600],
    [2, 3, '06 CMP 203', 'Renault', 'Megane', 2023, 'diesel', 'manual', 5, 30100],
    [2, 4, '38 CMP 204', 'Honda', 'Civic', 2024, 'gasoline', 'automatic', 5, 12300],
    [3, 1, '58 SUV 301', 'Dacia', 'Duster', 2023, 'diesel', 'manual', 5, 27800],
    [3, 3, '06 SUV 302', 'Peugeot', '3008', 2024, 'diesel', 'automatic', 5, 9800],
    [3, 4, '38 SUV 303', 'Toyota', 'RAV4', 2023, 'hybrid', 'automatic', 5, 19400],
    [4, 3, '06 PRM 401', 'BMW', '320i', 2024, 'gasoline', 'automatic', 5, 7600],
    [4, 1, '58 PRM 402', 'Mercedes-Benz', 'C 200', 2023, 'hybrid', 'automatic', 5, 16700],
    [4, 4, '38 PRM 403', 'Tesla', 'Model Y', 2024, 'electric', 'automatic', 5, 11200],
  ];
  for (const c of cars) {
    await db.query(
      `INSERT INTO vehicles (category_id, branch_id, plate, brand, model, year, fuel_type, transmission, seats, mileage)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, c
    );
  }

  // Reservations relative to today, so the demo always works.
  const t = today();
  const R = async (user, vehicle, pb, rb, s, e, price, status, extra = {}) => {
    const { rows } = await db.query(
      `INSERT INTO reservations (user_id, vehicle_id, pickup_branch_id, return_branch_id, start_date, end_date,
         total_price, status, pickup_mileage, return_mileage, actual_return_date, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, NOW() - INTERVAL '20 days') RETURNING reservation_id`,
      [user, vehicle, pb, rb, s, e, price, status, extra.pm ?? null, extra.rm ?? null, extra.ard ?? null]
    );
    return rows[0].reservation_id;
  };
  const pay = (id, amount, method = 'card', last4 = '4242', status = 'paid', when = 'NOW()') =>
    db.query(`INSERT INTO payments (reservation_id, amount, method, card_last4, status, paid_at) VALUES ($1,$2,$3,$4,$5, ${when})`,
      [id, amount, method, method === 'card' ? last4 : null, status]);

  // 1) Completed rentals with reviews (Ahmet, Elif)
  const r1 = await R(2, 5, 1, 1, addDays(t, -20), addDays(t, -17), 3600, 'completed', { pm: 20500, rm: 21000, ard: addDays(t, -17) });
  await pay(r1, 3600, 'card', '4242', 'paid', "NOW() - INTERVAL '20 days'");
  await db.query(`INSERT INTO reviews (reservation_id, user_id, rating, comment) VALUES ($1, 2, 5, 'Very clean car and quick hand-over at the city center office.')`, [r1]);
  const r2 = await R(3, 5, 1, 2, addDays(t, -12), addDays(t, -10), 2400, 'completed', { pm: 21000, rm: 21000, ard: addDays(t, -10) });
  await pay(r2, 2400, 'card', '1881', 'paid', "NOW() - INTERVAL '12 days'");
  await db.query(`INSERT INTO reviews (reservation_id, user_id, rating, comment) VALUES ($1, 3, 4, 'Good hybrid, low fuel cost. Returning at the bus terminal was easy.')`, [r2]);
  const r3 = await R(2, 9, 1, 1, addDays(t, -9), addDays(t, -6), 5400, 'completed', { pm: 27000, rm: 27800, ard: addDays(t, -6) });
  await pay(r3, 5400);

  // 2) Active rental that should have been returned yesterday -> late fee demo
  const r4 = await R(4, 2, 1, 1, addDays(t, -3), addDays(t, -1), 1800, 'active', { pm: 37900 });
  await pay(r4, 1800, 'card', '5100');
  await db.query(`UPDATE vehicles SET status = 'rented' WHERE vehicle_id = 2`);

  // 3) Confirmed rental starting today -> check-out demo
  const r5 = await R(3, 10, 3, 3, t, addDays(t, 3), 5400, 'confirmed');
  await pay(r5, 5400, 'card', '1881');

  // 4) Upcoming confirmed rental for Ahmet -> cancel demo
  const r6 = await R(2, 12, 3, 1, addDays(t, 5), addDays(t, 8), 8400, 'confirmed');
  await pay(r6, 8400);

  // 5) A cancelled one for history
  const r7 = await R(2, 1, 1, 1, addDays(t, -30), addDays(t, -28), 1800, 'cancelled');
  await pay(r7, 1800, 'card', '4242', 'refunded', "NOW() - INTERVAL '31 days'");

  // Maintenance: one finished record and one car currently in service
  await db.query(`INSERT INTO maintenance_records (vehicle_id, service_date, description, cost, completed) VALUES
    (5, $1, 'Periodic service: oil and filter change', 3200, TRUE),
    (7, $2, 'Brake pads replaced', 4500, FALSE)`, [addDays(t, -40), addDays(t, -1)]);
  await db.query(`UPDATE vehicles SET status = 'maintenance' WHERE vehicle_id = 7`);

  await db.end();
  console.log('Demo data inserted.\n');
  console.log('Admin:    admin@drivenow.com / Admin1234');
  console.log('Customer: ahmet@example.com  / Demo1234  (also elif@, mehmet@)');
}

main().catch((err) => {
  const inner = err.errors && err.errors.length ? err.errors[0] : err;
  const code = inner.code || err.code || '';
  console.error('\nDatabase setup failed:', inner.message || err.message || '(no message)', code ? `[${code}]` : '');
  if (code === 'ECONNREFUSED') console.error('-> PostgreSQL is not running. Start the "postgresql-x64-17" service (Windows: Services app) and try again.');
  if (code === '28P01') console.error('-> Wrong PostgreSQL password. Run start-drivenow.bat again and type the correct password.');
  console.error('Check that PostgreSQL is running and DATABASE_URL in .env is correct.');
  process.exit(1);
});
