const config = require('../config');
const {
  User, Role, Permission, RefreshToken, PasswordResetToken, sequelize,
} = require('../models');
const { audit } = require('./audit.service');
const { sendMail } = require('./mailer');
const {
  hashPassword, verifyPassword, signAccessToken, randomToken, sha256, passwordIssues,
} = require('../utils/crypto');
const { unauthorized, forbidden, badRequest, AppError } = require('../utils/errors');
const { addDays } = require('../utils/query');

let dummyHashPromise;

function dummyHash() {
  if (!dummyHashPromise) dummyHashPromise = hashPassword(`dummy-${randomToken(8)}`);
  return dummyHashPromise;
}

function presentUser(user) {
  const json = user.toJSON();
  delete json.passwordHash;
  const role = user.role || user.Role;
  json.role = role ? { id: role.id, name: role.name, description: role.description } : null;
  json.permissions = (role?.Permissions || []).map((item) => item.code).sort();
  delete json.Role;
  return json;
}

async function loadAuthUser(id) {
  const user = await User.unscoped().findByPk(id, {
    include: [{ model: Role, include: [Permission] }],
  });
  if (user) user.role = user.Role;
  return user;
}

async function issueRefreshToken(user, req, transaction) {
  const raw = randomToken(48);
  const row = await RefreshToken.create({
    userId: user.id,
    tokenHash: sha256(raw),
    expiresAt: addDays(new Date(), config.jwt.refreshTtlDays),
    ipAddress: req?.ip || null,
    userAgent: req?.get?.('user-agent')?.slice(0, 255) || null,
  }, { transaction });
  return { raw, row };
}

async function login(email, password, req) {
  const normalized = String(email || '').toLowerCase().trim();
  const user = await User.unscoped().findOne({
    where: { email: normalized },
    include: [{ model: Role, include: [Permission] }],
  });
  if (!user) {
    await verifyPassword(password || '', await dummyHash());
    await audit({ action: 'LOGIN_FAILED', entityType: 'User', newValues: { email: normalized }, req });
    throw unauthorized('Invalid email or password');
  }
  user.role = user.Role;
  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
    await audit({ userId: user.id, action: 'LOGIN_LOCKED', entityType: 'User', entityId: user.id, req });
    throw new AppError('Account is temporarily locked. Try again later.', 423, 'LOCKED');
  }
  const matches = await verifyPassword(password || '', user.passwordHash);
  if (!matches) {
    user.failedLoginAttempts += 1;
    let lockedNow = false;
    if (user.failedLoginAttempts >= config.lockout.maxAttempts) {
      user.failedLoginAttempts = 0;
      user.lockedUntil = new Date(Date.now() + config.lockout.minutes * 60 * 1000);
      if (user.status === 'ACTIVE') user.status = 'LOCKED';
      lockedNow = true;
    }
    await user.save();
    await audit({
      userId: user.id,
      action: lockedNow ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILED',
      entityType: 'User',
      entityId: user.id,
      req,
    });
    if (lockedNow) throw new AppError('Account is temporarily locked. Try again later.', 423, 'LOCKED');
    throw unauthorized('Invalid email or password');
  }
  if (user.status === 'INACTIVE' || user.status === 'PENDING') {
    await audit({ userId: user.id, action: 'LOGIN_INACTIVE', entityType: 'User', entityId: user.id, req });
    throw forbidden('Account is not active');
  }
  if (user.status === 'LOCKED') user.status = 'ACTIVE';
  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  user.lastLoginAt = new Date();
  await user.save();
  const accessToken = signAccessToken(user);
  const refresh = await issueRefreshToken(user, req);
  await audit({ userId: user.id, action: 'LOGIN', entityType: 'User', entityId: user.id, req });
  return { accessToken, refreshToken: refresh.raw, user: presentUser(user) };
}

async function refresh(rawToken, req) {
  if (!rawToken) throw unauthorized('Refresh token is required');
  const row = await RefreshToken.findOne({ where: { tokenHash: sha256(rawToken) } });
  if (!row) throw unauthorized('Refresh token is invalid');
  if (row.revokedAt) {
    await RefreshToken.update({ revokedAt: new Date() }, { where: { userId: row.userId, revokedAt: null } });
    await audit({ userId: row.userId, action: 'REFRESH_REUSE', entityType: 'User', entityId: row.userId, req });
    throw unauthorized('Refresh token reuse detected');
  }
  if (new Date(row.expiresAt).getTime() <= Date.now()) throw unauthorized('Refresh token expired');
  const user = await loadAuthUser(row.userId);
  if (!user || user.status !== 'ACTIVE') throw unauthorized('Session is no longer valid');
  const next = await sequelize.transaction(async (transaction) => {
    const issued = await issueRefreshToken(user, req, transaction);
    row.revokedAt = new Date();
    row.replacedById = issued.row.id;
    await row.save({ transaction });
    return issued.raw;
  });
  return { accessToken: signAccessToken(user), refreshToken: next, user: presentUser(user) };
}

async function logout(rawToken, req) {
  if (rawToken) {
    const row = await RefreshToken.findOne({ where: { tokenHash: sha256(rawToken) } });
    if (row && !row.revokedAt) {
      row.revokedAt = new Date();
      await row.save();
      await audit({ userId: row.userId, action: 'LOGOUT', entityType: 'User', entityId: row.userId, req });
    }
  }
  return true;
}

async function revokeAll(userId, transaction) {
  await RefreshToken.update({ revokedAt: new Date() }, { where: { userId, revokedAt: null }, transaction });
}

async function changePassword(userId, currentPassword, newPassword, req) {
  const issues = passwordIssues(newPassword);
  if (issues.length) throw badRequest('Password does not meet the policy', issues.map((message) => ({ field: 'newPassword', message })));
  const user = await loadAuthUser(userId);
  if (!user) throw unauthorized();
  const matches = await verifyPassword(currentPassword || '', user.passwordHash);
  if (!matches) throw unauthorized('Current password is incorrect');
  if (currentPassword === newPassword) throw badRequest('New password must be different');
  user.passwordHash = await hashPassword(newPassword);
  user.tokenVersion += 1;
  user.mustChangePassword = false;
  user.passwordChangedAt = new Date();
  await sequelize.transaction(async (transaction) => {
    await user.save({ transaction });
    await revokeAll(user.id, transaction);
    await audit({
      userId: user.id, action: 'PASSWORD_CHANGE', entityType: 'User', entityId: user.id, req, transaction,
    });
  });
  return true;
}

async function forgotPassword(email, req) {
  const normalized = String(email || '').toLowerCase().trim();
  const user = await User.unscoped().findOne({ where: { email: normalized } });
  if (user && (user.status === 'ACTIVE' || user.status === 'LOCKED')) {
    const raw = randomToken(32);
    await PasswordResetToken.update({ usedAt: new Date() }, { where: { userId: user.id, usedAt: null } });
    await PasswordResetToken.create({
      userId: user.id,
      tokenHash: sha256(raw),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    });
    const link = `${config.publicAppUrl}/reset-password?token=${raw}`;
    await sendMail({
      to: user.email,
      subject: 'Reset your IT Asset Management password',
      text: `A password reset was requested. This link expires in 30 minutes: ${link}`,
    });
    await audit({ userId: user.id, action: 'PASSWORD_RESET_REQUEST', entityType: 'User', entityId: user.id, req });
  }
  return true;
}

async function resetPassword(token, newPassword, req) {
  const issues = passwordIssues(newPassword);
  if (issues.length) throw badRequest('Password does not meet the policy', issues.map((message) => ({ field: 'newPassword', message })));
  if (!token) throw badRequest('Reset token is required');
  const row = await PasswordResetToken.findOne({ where: { tokenHash: sha256(token), usedAt: null } });
  if (!row || new Date(row.expiresAt).getTime() <= Date.now()) throw badRequest('Reset token is invalid or expired');
  const user = await loadAuthUser(row.userId);
  if (!user || user.status === 'INACTIVE') throw badRequest('Reset token is invalid or expired');
  user.passwordHash = await hashPassword(newPassword);
  user.tokenVersion += 1;
  user.mustChangePassword = false;
  user.passwordChangedAt = new Date();
  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  if (user.status === 'LOCKED' || user.status === 'PENDING') user.status = 'ACTIVE';
  await sequelize.transaction(async (transaction) => {
    await user.save({ transaction });
    row.usedAt = new Date();
    await row.save({ transaction });
    await revokeAll(user.id, transaction);
    await audit({ userId: user.id, action: 'PASSWORD_RESET', entityType: 'User', entityId: user.id, req, transaction });
  });
  return true;
}

async function me(userId) {
  const user = await loadAuthUser(userId);
  if (!user) throw unauthorized();
  return presentUser(user);
}

module.exports = {
  login, refresh, logout, changePassword, forgotPassword, resetPassword, me, presentUser, revokeAll,
};
