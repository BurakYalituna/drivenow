// First-run helper: creates server/.env by asking for the PostgreSQL password.
// It tests the password right away and asks again if it is wrong.
// The password is only stored in the local .env file (which is git-ignored).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');
const { Client } = require('pg');

const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) { console.log('.env already exists, skipping.'); process.exit(0); }

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
// Line queue: works both when typing and when input is piped
const lines = [];
let waiting = null;
rl.on('line', (l) => { if (waiting) { const w = waiting; waiting = null; w(l.trim()); } else lines.push(l.trim()); });
const ask = (q) => { process.stdout.write(q); return lines.length ? Promise.resolve(lines.shift()) : new Promise((res) => { waiting = res; }); };
const user = 'postgres';
const port = '5432';
const urlFor = (pw, db) => `postgresql://${user}:${encodeURIComponent(pw)}@127.0.0.1:${port}/${db}`;

async function test(pw) {
  const c = new Client({ connectionString: urlFor(pw, 'postgres'), connectionTimeoutMillis: 5000 });
  try { await c.connect(); await c.end(); return null; }
  catch (err) { const e = err.errors?.[0] || err; return e.code || e.message; }
}

(async () => {
  console.log('\n=== DriveNow first-time setup ===');
  for (let attempt = 1; attempt <= 5; attempt++) {
    const pw = await ask('Type your PostgreSQL password (user "postgres") and press Enter: ');
    if (!pw) { console.log('  The password was empty. Please type it, then press Enter.\n'); continue; }
    const problem = await test(pw);
    if (!problem) {
      rl.close();
      fs.writeFileSync(envPath, [
        'PORT=4000',
        `DATABASE_URL=${urlFor(pw, 'drivenow')}`,
        `JWT_SECRET=${crypto.randomBytes(48).toString('hex')}`,
        'JWT_EXPIRES_IN=8h',
        'CLIENT_ORIGIN=http://localhost:5173',
        'BCRYPT_COST=12',
        'LOGIN_RATE_LIMIT=10',
        'DEMO_TX_DELAY_MS=0',
        '',
      ].join('\n'));
      console.log('  Password OK. .env created.\n');
      process.exit(0);
    }
    if (problem === '28P01') console.log('  Wrong password, please try again.\n');
    else if (problem === 'ECONNREFUSED') { console.log('  PostgreSQL is not running on port 5432. Start the "postgresql-x64-17" service and run this file again.'); break; }
    else console.log(`  Could not connect: ${problem}\n`);
  }
  rl.close();
  process.exit(1);
})();
