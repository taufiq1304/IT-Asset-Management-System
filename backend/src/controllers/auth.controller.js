const authService = require('../services/auth.service');
const { asyncHandler, ok } = require('../utils/respond');
const { setCsrfCookie, refreshCookieOptions } = require('../middleware/security');

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body.email, req.body.password, req);
  res.cookie('refreshToken', result.refreshToken, refreshCookieOptions());
  const csrfToken = setCsrfCookie(res);
  return ok(res, 'Logged in successfully', {
    accessToken: result.accessToken,
    csrfToken,
    user: result.user,
  });
});

const csrf = asyncHandler(async (req, res) => {
  const csrfToken = setCsrfCookie(res);
  return ok(res, 'CSRF token issued', { csrfToken });
});

const refresh = asyncHandler(async (req, res) => {
  const raw = req.cookies?.refreshToken;
  const result = await authService.refresh(raw, req);
  res.cookie('refreshToken', result.refreshToken, refreshCookieOptions());
  const csrfToken = setCsrfCookie(res);
  return ok(res, 'Token refreshed', {
    accessToken: result.accessToken,
    csrfToken,
    user: result.user,
  });
});

const logout = asyncHandler(async (req, res) => {
  const raw = req.cookies?.refreshToken;
  await authService.logout(raw, req);
  res.clearCookie('refreshToken', { path: '/api/v1/auth' });
  res.clearCookie('csrfToken', { path: '/' });
  return ok(res, 'Logged out successfully');
});

const me = asyncHandler(async (req, res) => {
  const user = await authService.me(req.user.id);
  return ok(res, 'Authenticated user profile', user);
});

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user.id, req.body.currentPassword, req.body.newPassword, req);
  res.clearCookie('refreshToken', { path: '/api/v1/auth' });
  return ok(res, 'Password changed successfully. Please log in again.');
});

const forgotPassword = asyncHandler(async (req, res) => {
  await authService.forgotPassword(req.body.email, req);
  return ok(res, 'If an account matches that email, a reset link has been sent.');
});

const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body.token, req.body.newPassword, req);
  return ok(res, 'Password has been reset successfully.');
});

module.exports = {
  login, csrf, refresh, logout, me, changePassword, forgotPassword, resetPassword,
};
