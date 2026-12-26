// All secrets and settings come from environment variables (.env file),
// never from the source code. See .env.example for the list.
require('dotenv').config();

const required = ['DATABASE_URL', 'JWT_SECRET'];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing environment variable ${key}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
}

module.exports = {
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  bcryptCost: Number(process.env.BCRYPT_COST) || 12,
  loginRateLimit: Number(process.env.LOGIN_RATE_LIMIT) || 10,
  // Only for the presentation: waits inside the booking transaction so the
  // database can be stopped "mid-transaction". Keep 0 in normal use.
  demoTxDelayMs: Number(process.env.DEMO_TX_DELAY_MS) || 0,
};
