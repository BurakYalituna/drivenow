// Small file logger. Writes to logs/app.log and logs/error.log.
// Personal data (e-mail addresses, phone numbers) is masked before writing.
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', '..', 'logs');
fs.mkdirSync(dir, { recursive: true });
const appLog = path.join(dir, 'app.log');
const errorLog = path.join(dir, 'error.log');

function maskPII(text) {
  return String(text)
    // e-mail -> ***@***.com
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.([A-Za-z]{2,})/g, '***@***.$1')
    // phone numbers (10+ digits, spaces allowed) -> ***masked***
    .replace(/\+?\d[\d ]{8,}\d/g, '***masked***');
}

function write(file, level, message) {
  const line = `${new Date().toISOString()} [${level}] ${maskPII(message)}\n`;
  fs.appendFile(file, line, () => {});
  if (process.env.NODE_ENV !== 'test') process.stdout.write(line);
}

module.exports = {
  maskPII,
  info: (msg) => write(appLog, 'INFO', msg),
  warn: (msg) => write(appLog, 'WARN', msg),
  error: (msg, err) => {
    const detail = err ? `${msg} | ${err.message}\n${err.stack || ''}` : msg;
    write(errorLog, 'ERROR', detail);
  },
};
