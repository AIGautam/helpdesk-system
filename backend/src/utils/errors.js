class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

module.exports = {
  AppError,
  badRequest: (msg, details) => new AppError(400, msg, details),
  unauthorized: (msg = 'Authentication required') => new AppError(401, msg),
  forbidden: (msg = 'You do not have permission to do this') => new AppError(403, msg),
  notFound: (msg = 'Resource not found') => new AppError(404, msg),
  conflict: (msg) => new AppError(409, msg),
};
