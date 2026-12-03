const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

function hashPassword(password) {
  return bcrypt.hash(password, config.bcryptRounds);
}

function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, tv: user.tokenVersion, role: user.role?.name || user.roleName },
    config.jwt.accessSecret,
    { expiresIn: config.jwt.accessTtl, issuer: 'itam' },
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, config.jwt.accessSecret, { issuer: 'itam' });
}

function passwordIssues(password) {
  const issues = [];
  if (!password || password.length < 10) issues.push('Password must be at least 10 characters');
  if (!/[a-z]/.test(password || '')) issues.push('Password must include a lowercase letter');
  if (!/[A-Z]/.test(password || '')) issues.push('Password must include an uppercase letter');
  if (!/[0-9]/.test(password || '')) issues.push('Password must include a number');
  if (!/[^A-Za-z0-9]/.test(password || '')) issues.push('Password must include a symbol');
  return issues;
}

module.exports = {
  sha256, randomToken, hashPassword, verifyPassword, signAccessToken, verifyAccessToken, passwordIssues,
};
