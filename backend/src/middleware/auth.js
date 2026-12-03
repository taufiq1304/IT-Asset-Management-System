const { User, Role, Permission } = require('../models');
const { verifyAccessToken } = require('../utils/crypto');
const { unauthorized, forbidden } = require('../utils/errors');

async function authenticate(req, res, next) {
  try {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) throw unauthorized();
    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (error) {
      throw unauthorized('Invalid or expired token');
    }
    const user = await User.findByPk(payload.sub, {
      include: [{ model: Role, include: [Permission] }],
    });
    if (!user || user.status !== 'ACTIVE' || user.tokenVersion !== payload.tv) {
      throw unauthorized('Session is no longer valid');
    }
    user.role = user.Role;
    const codes = (user.Role?.Permissions || []).map((item) => item.code);
    user.permissions = new Set(codes);
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

function authorize(...codes) {
  return (req, res, next) => {
    if (!req.user) return next(unauthorized());
    const allowed = codes.every((code) => req.user.permissions.has(code));
    if (!allowed) return next(forbidden());
    return next();
  };
}

function authorizeAny(...codes) {
  return (req, res, next) => {
    if (!req.user) return next(unauthorized());
    const allowed = codes.some((code) => req.user.permissions.has(code));
    if (!allowed) return next(forbidden());
    return next();
  };
}

module.exports = { authenticate, authorize, authorizeAny };
