const config = require('../config');
const { AppError } = require('../utils/errors');

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  let error = err;
  if (error?.name === 'MulterError') {
    error = new AppError(error.message, 400, 'UPLOAD_ERROR');
  }
  if (error?.name === 'SequelizeUniqueConstraintError') {
    error = new AppError('A record with this value already exists', 409, 'CONFLICT');
  } else if (error?.name === 'SequelizeValidationError') {
    error = new AppError('Validation failed', 422, 'VALIDATION_ERROR', error.errors?.map((item) => ({
      field: item.path,
      message: item.message,
    })));
  } else if (error?.name === 'SequelizeForeignKeyConstraintError') {
    error = new AppError('Related record is missing or still in use', 409, 'CONFLICT');
  }

  const status = error.status || 500;
  if (status >= 500) {
    console.error(error);
  }
  return res.status(status).json({
    success: false,
    message: status >= 500 && config.isProd ? 'Internal server error' : (error.message || 'Internal server error'),
    errorCode: error.errorCode || 'INTERNAL_ERROR',
    ...(error.details ? { errors: error.details } : {}),
  });
}

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: 'The requested resource was not found',
    errorCode: 'NOT_FOUND',
  });
}

module.exports = { errorHandler, notFoundHandler };
