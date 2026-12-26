const app = require('./app');
const { port } = require('./config/env');
const logger = require('./utils/logger');
const { expirePending } = require('./services/reservationService');

app.listen(port, () => logger.info(`DriveNow API running on http://localhost:${port}`));

// Every minute: cancel pending reservations that were not paid in 15 minutes
setInterval(expirePending, 60 * 1000);

// Last line of defence: log unexpected errors instead of crashing silently
process.on('unhandledRejection', (err) => logger.error('Unhandled promise rejection', err));
