const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProd = NODE_ENV === 'production';
const isTest = NODE_ENV === 'test';

function required(name) {
  const value = process.env[name];
  if (!value || String(value).trim().length < 16) {
    throw new Error(`${name} must be set to a value of at least 16 characters in production`);
  }
  return value;
}

const devAccess = 'dev-only-access-secret-not-for-production';
const devRefresh = 'dev-only-refresh-secret-not-for-production';
const devCookie = 'dev-only-cookie-secret-not-for-production';

const config = {
  env: NODE_ENV,
  isProd,
  isTest,
  port: parseInt(process.env.PORT || '4000', 10),
  trustProxy: process.env.TRUST_PROXY !== 'false',
  serveClient: process.env.SERVE_CLIENT === 'true',
  clientDist: path.join(__dirname, '../../../frontend/dist'),
  db: {
    dialect: isTest ? (process.env.DB_DIALECT || 'sqlite') : (process.env.DB_DIALECT || 'mysql'),
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    database: process.env.DB_NAME || 'itam',
    username: process.env.DB_USER || 'itam',
    password: isProd ? required('DB_PASSWORD') : (process.env.DB_PASSWORD || 'itam_password'),
    storage: process.env.DB_STORAGE || (isTest ? ':memory:' : path.join(__dirname, '../../data/dev.sqlite')),
    logging: process.env.DB_LOGGING === 'true' ? console.log : false,
  },
  jwt: {
    accessSecret: isProd ? required('JWT_ACCESS_SECRET') : (process.env.JWT_ACCESS_SECRET || devAccess),
    refreshSecret: isProd ? required('JWT_REFRESH_SECRET') : (process.env.JWT_REFRESH_SECRET || devRefresh),
    accessTtl: process.env.JWT_ACCESS_TTL || '15m',
    refreshTtlDays: parseInt(process.env.JWT_REFRESH_TTL_DAYS || '7', 10),
  },
  cookie: {
    secret: isProd ? required('COOKIE_SECRET') : (process.env.COOKIE_SECRET || devCookie),
    secure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : isProd,
  },
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean),
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '12', 10),
  lockout: {
    maxAttempts: parseInt(process.env.LOCKOUT_MAX_ATTEMPTS || '5', 10),
    minutes: parseInt(process.env.LOCKOUT_MINUTES || '15', 10),
  },
  upload: {
    dir: path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads')),
    maxBytes: parseInt(process.env.UPLOAD_MAX_BYTES || String(10 * 1024 * 1024), 10),
  },
  publicAppUrl: process.env.PUBLIC_APP_URL || 'http://localhost:5173',
  mail: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'IT Asset Management <noreply@localhost>',
  },
  admin: {
    email: (process.env.ADMIN_EMAIL || 'admin@itam.local').toLowerCase(),
    password: process.env.ADMIN_PASSWORD || '',
    firstName: process.env.ADMIN_FIRST_NAME || 'System',
    lastName: process.env.ADMIN_LAST_NAME || 'Administrator',
  },
  seedDemo: isProd ? process.env.SEED_DEMO === 'true' : process.env.SEED_DEMO !== 'false',
};

if (isProd) {
  if (config.jwt.accessSecret.length < 32 || config.jwt.refreshSecret.length < 32) {
    throw new Error('JWT secrets must be at least 32 characters in production');
  }
  if (config.db.dialect !== 'mysql') {
    throw new Error('Production deployments must use MySQL');
  }
}

module.exports = config;
