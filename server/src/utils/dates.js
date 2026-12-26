// Date helpers. Dates are handled as 'YYYY-MM-DD' strings (no time zones).
function toDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function daysBetween(start, end) {
  return Math.round((toDate(end) - toDate(start)) / 86400000);
}
function today() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}
function addDays(str, n) {
  const d = toDate(str);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
module.exports = { daysBetween, today, addDays };
