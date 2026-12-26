// Express application: security middleware -> routes -> error handler
const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { clientOrigin } = require('./config/env');
const sanitize = require('./middleware/sanitize');
const errorHandler = require('./middleware/errorHandler');
const logger = require('./utils/logger');

const app = express();

// Behind a hosting proxy (Render) the real client IP is in X-Forwarded-For;
// the rate limiter needs this to count requests per user correctly.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);

app.use(helmet());                                  // secure HTTP headers
app.use(cors({ origin: clientOrigin }));            // only our front end may call the API
app.use(express.json({ limit: '20kb' }));           // reject oversized bodies
app.use(sanitize);                                  // strip HTML tags from all input

// Request log (no bodies, so no personal data ends up in the log)
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => logger.info(`${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${Date.now() - start}ms`));
  next();
});

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api', require('./routes/publicRoutes'));
app.use('/api/reservations', require('./routes/reservationRoutes'));
app.use('/api/me', require('./routes/userRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found.' }));

// Serve the built React app (client/dist) so the whole system runs on ONE
// address: http://localhost:4000. In development the Vite server is used instead.
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist));
  app.use((req, res, next) => (req.method === 'GET' ? res.sendFile(path.join(clientDist, 'index.html')) : next()));
}
app.use(errorHandler);

module.exports = app;
