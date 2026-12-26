// Server-side schema validation with Zod. Invalid input -> 400 Bad Request.
const AppError = require('../utils/AppError');

const validate = (schema, source = 'body') => (req, res, next) => {
  const input = source === 'query' ? req.cleanQuery : source === 'params' ? req.params : req.body;
  const result = schema.safeParse(input ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({
      field: i.path.join('.'),
      message: i.message,
    }));
    throw new AppError(400, details[0]?.message || 'Invalid input.', { details });
  }
  if (source === 'query') req.validQuery = result.data;
  else if (source === 'params') req.validParams = result.data;
  else req.body = result.data;
  next();
};

module.exports = validate;
