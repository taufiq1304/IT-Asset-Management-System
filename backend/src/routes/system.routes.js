const express = require('express');
const docCtrl = require('../controllers/document.controller');
const notifCtrl = require('../controllers/notification.controller');
const auditCtrl = require('../controllers/audit.controller');
const dashCtrl = require('../controllers/dashboard.controller');
const reportCtrl = require('../controllers/report.controller');
const settingsCtrl = require('../controllers/settings.controller');
const { authenticate, authorize, authorizeAny } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { validate } = require('../middleware/validate');
const { uuidParam } = require('../validators');

const router = express.Router();
router.use(authenticate);

// Dashboard
router.get('/dashboard', authorize('DASHBOARD_VIEW'), dashCtrl.get);

// Notifications
router.get('/notifications', notifCtrl.list);
router.patch('/notifications/read-all', notifCtrl.markAllRead);
router.patch('/notifications/:id/read', validate([uuidParam('id')]), notifCtrl.markRead);

// Documents
router.get('/documents', authorizeAny('ASSET_VIEW', 'WARRANTY_VIEW', 'PROCUREMENT_MANAGE'), docCtrl.list);
router.post('/documents', authorizeAny('ASSET_EDIT', 'WARRANTY_EDIT', 'WARRANTY_CLAIM', 'PROCUREMENT_MANAGE', 'ASSET_RETIRE'), upload.single('file'), docCtrl.upload);
router.get('/documents/:id/download', authorizeAny('ASSET_VIEW', 'WARRANTY_VIEW', 'PROCUREMENT_MANAGE'), validate([uuidParam('id')]), docCtrl.download);
router.delete('/documents/:id', authorizeAny('ASSET_EDIT', 'WARRANTY_EDIT', 'SETTINGS_MANAGE'), validate([uuidParam('id')]), docCtrl.remove);

// Reports
router.get('/reports', authorize('REPORT_VIEW'), reportCtrl.listTypes);
router.get('/reports/:type', authorize('REPORT_VIEW'), reportCtrl.getReport);

// Audit Logs
router.get('/audit-logs', authorize('AUDIT_VIEW'), auditCtrl.list);

// Settings & Maintenance Scans
router.get('/settings', authorizeAny('SETTINGS_MANAGE', 'DASHBOARD_VIEW'), settingsCtrl.list);
router.put('/settings', authorize('SETTINGS_MANAGE'), settingsCtrl.update);
router.post('/settings/run-scans', authorize('SETTINGS_MANAGE'), settingsCtrl.runScans);

module.exports = router;
