const { validationResult } = require('express-validator');
const { AppError } = require('../utils/errors');

const sensitiveKeys = new Set(['password', 'currentPassword', 'newPassword', 'token']);

function cleanValue(value, key) {
  if (typeof value === 'string') {
    const stripped = value.replace(/\0/g, '');
    return sensitiveKeys.has(key) ? stripped : stripped.trim();
  }
  if (Array.isArray(value)) return value.map((item) => cleanValue(item, key));
  if (value && typeof value === 'object') {
    Object.keys(value).forEach((child) => {
      value[child] = cleanValue(value[child], child);
    });
  }
  return value;
}

function sanitize(req, res, next) {
  if (req.body && typeof req.body === 'object') cleanValue(req.body, '');
  next();
}

function validate(checks) {
  return async (req, res, next) => {
    await Promise.all(checks.map((check) => check.run(req)));
    const result = validationResult(req);
    if (!result.isEmpty()) {
      return next(new AppError(
        'Validation failed',
        422,
        'VALIDATION_ERROR',
        result.array().map((item) => ({ field: item.path, message: item.msg })),
      ));
    }
    return next();
  };
}

module.exports = { sanitize, validate };
