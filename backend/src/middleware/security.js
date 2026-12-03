const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');
const config = require('../config');
const { randomToken } = require('../utils/crypto');
const { AppError } = require('../utils/errors');

function limiter({ windowMs, max }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => config.isTest,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        message: 'Too many requests. Try again later.',
        errorCode: 'RATE_LIMITED',
      });
    },
  });
}

const apiLimiter = limiter({ windowMs: 15 * 60 * 1000, max: config.isProd ? 600 : 2000 });
const authLimiter = limiter({ windowMs: 15 * 60 * 1000, max: config.isProd ? 20 : 200 });

function securityHeaders() {
  return helmet({
    hsts: config.isProd ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
    contentSecurityPolicy: config.isProd ? undefined : false,
    crossOriginEmbedderPolicy: false,
  });
}

function corsPolicy() {
  return cors({
    origin(origin, callback) {
      if (!origin || config.corsOrigins.includes(origin)) return callback(null, true);
      return callback(new AppError('Origin is not allowed', 403, 'CORS_REJECTED'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  });
}

function setCsrfCookie(res) {
  const token = randomToken(24);
  res.cookie('csrfToken', token, {
    httpOnly: false,
    secure: config.cookie.secure,
    sameSite: 'lax',
    path: '/',
  });
  return token;
}

function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: config.jwt.refreshTtlDays * 24 * 60 * 60 * 1000,
  };
}

function csrfProtection(req, res, next) {
  const cookie = req.cookies?.csrfToken;
  const header = req.get('x-csrf-token');
  if (!cookie || !header || cookie.length !== header.length || !timingSafeEqual(cookie, header)) {
    return next(new AppError('Invalid CSRF token', 403, 'CSRF_REJECTED'));
  }
  return next();
}

function timingSafeEqual(left, right) {
  const crypto = require('crypto');
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

module.exports = {
  apiLimiter,
  authLimiter,
  limiter,
  securityHeaders,
  corsPolicy,
  setCsrfCookie,
  refreshCookieOptions,
  csrfProtection,
};
