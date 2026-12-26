// Strips HTML tags from every string the client sends (body and query),
// so text like <script>alert(1)</script> is stored as harmless plain text.
const sanitizeHtml = require('sanitize-html');

function clean(value) {
  if (typeof value === 'string') {
    return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} }).trim();
  }
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = clean(v);
    return out;
  }
  return value;
}

module.exports = function sanitize(req, res, next) {
  if (req.body) req.body = clean(req.body);
  // req.query is read-only in Express 5, so we store the cleaned copy separately
  req.cleanQuery = clean({ ...req.query });
  next();
};
