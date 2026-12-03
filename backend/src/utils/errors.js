class AppError extends Error {
  constructor(message, status = 400, errorCode = 'BAD_REQUEST', details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.errorCode = errorCode;
    this.details = details;
  }
}

const badRequest = (message, details) => new AppError(message, 400, 'BAD_REQUEST', details);
const unauthorized = (message = 'Authentication required') => new AppError(message, 401, 'UNAUTHORIZED');
const forbidden = (message = 'You do not have permission to perform this action') => new AppError(message, 403, 'FORBIDDEN');
const notFound = (message = 'Record not found') => new AppError(message, 404, 'NOT_FOUND');
const conflict = (message) => new AppError(message, 409, 'CONFLICT');

module.exports = { AppError, badRequest, unauthorized, forbidden, notFound, conflict };
