const express = require('express');
const ctrl = require('../controllers/operations.controller');
const { authenticate, authorize, authorizeAny } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { operationsValidators, uuidParam } = require('../validators');

const router = express.Router();
router.use(authenticate);

// Maintenance
router.get('/maintenance', authorizeAny('MAINTENANCE_MANAGE', 'ASSET_REPAIR', 'ASSET_VIEW'), ctrl.listMaintenance);
router.post('/maintenance', authorizeAny('MAINTENANCE_MANAGE', 'ASSET_REPAIR'), validate(operationsValidators.createMaintenance), ctrl.createMaintenance);
router.put('/maintenance/:id', authorizeAny('MAINTENANCE_MANAGE', 'ASSET_REPAIR'), validate(operationsValidators.updateMaintenance), ctrl.updateMaintenance);
router.get('/maintenance/analytics', authorizeAny('MAINTENANCE_MANAGE', 'REPORT_VIEW', 'ASSET_REPAIR'), ctrl.maintenanceAnalytics);

// Service Requests / ITSM
router.get('/tickets', authorizeAny('TICKET_CREATE', 'TICKET_MANAGE'), ctrl.listTickets);
router.post('/tickets', authorize('TICKET_CREATE'), validate(operationsValidators.createTicket), ctrl.createTicket);
router.post('/tickets/:id/transition', authorizeAny('TICKET_MANAGE', 'TICKET_CREATE'), validate(operationsValidators.transitionTicket), ctrl.transitionTicket);

// Retirement & Disposal
router.get('/retirements', authorizeAny('ASSET_RETIRE', 'ASSET_DISPOSE', 'ASSET_VIEW'), ctrl.listRetirements);
router.post('/retirements', authorize('ASSET_RETIRE'), validate(operationsValidators.requestRetirement), ctrl.requestRetirement);
router.post('/retirements/:id/approve', authorizeAny('ASSET_RETIRE', 'REQUEST_APPROVE'), validate([uuidParam('id')]), ctrl.actOnRetirement('approve'));
router.post('/retirements/:id/reject', authorizeAny('ASSET_RETIRE', 'REQUEST_APPROVE'), validate([uuidParam('id')]), ctrl.actOnRetirement('reject'));
router.post('/retirements/:id/verify-wipe', authorizeAny('ASSET_RETIRE', 'ASSET_DISPOSE'), validate([uuidParam('id')]), ctrl.actOnRetirement('verify-wipe'));
router.post('/retirements/:id/dispose', authorize('ASSET_DISPOSE'), validate([uuidParam('id')]), ctrl.actOnRetirement('dispose'));

module.exports = router;
