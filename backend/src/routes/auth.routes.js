const express = require('express');
const ctrl = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth');
const { authLimiter, csrfProtection } = require('../middleware/security');
const { validate } = require('../middleware/validate');
const { authValidators } = require('../validators');

const router = express.Router();

router.get('/csrf', ctrl.csrf);
router.post('/login', authLimiter, validate(authValidators.login), ctrl.login);
router.post('/refresh', csrfProtection, ctrl.refresh);
router.post('/logout', csrfProtection, ctrl.logout);
router.get('/me', authenticate, ctrl.me);
router.post('/change-password', authenticate, validate(authValidators.changePassword), ctrl.changePassword);
router.post('/forgot-password', authLimiter, validate(authValidators.forgotPassword), ctrl.forgotPassword);
router.post('/reset-password', authLimiter, validate(authValidators.resetPassword), ctrl.resetPassword);

module.exports = router;
