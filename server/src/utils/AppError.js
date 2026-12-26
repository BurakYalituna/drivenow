// An error we throw on purpose, with an HTTP status and a safe message
// that can be shown to the user.
class AppError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}
module.exports = AppError;
