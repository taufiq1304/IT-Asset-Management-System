const express = require('express');
const ctrl = require('../controllers/procurement.controller');
const { authenticate, authorize, authorizeAny } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { procurementValidators, uuidParam } = require('../validators');

const router = express.Router();
router.use(authenticate);

router.get('/requests', authorizeAny('PROCUREMENT_MANAGE', 'REQUEST_APPROVE', 'REPORT_VIEW'), ctrl.listRequests);
router.post('/requests', authorizeAny('PROCUREMENT_MANAGE', 'REQUEST_APPROVE'), validate(procurementValidators.createRequest), ctrl.createRequest);
router.get('/requests/:id', authorizeAny('PROCUREMENT_MANAGE', 'REQUEST_APPROVE', 'REPORT_VIEW'), validate([uuidParam('id')]), ctrl.getRequest);
router.post('/requests/:id/submit', authorizeAny('PROCUREMENT_MANAGE', 'REQUEST_APPROVE'), validate([uuidParam('id')]), ctrl.submitRequest);
router.post('/requests/:id/manager-approve', authorize('REQUEST_APPROVE'), validate([uuidParam('id')]), ctrl.managerApprove);
router.post('/requests/:id/procurement-approve', authorize('PROCUREMENT_MANAGE'), validate([uuidParam('id')]), ctrl.procurementApprove);
router.post('/requests/:id/reject', authorizeAny('PROCUREMENT_MANAGE', 'REQUEST_APPROVE'), validate([uuidParam('id')]), ctrl.rejectRequest);

router.get('/orders', authorizeAny('PROCUREMENT_MANAGE', 'REPORT_VIEW'), ctrl.listOrders);
router.post('/orders', authorize('PROCUREMENT_MANAGE'), validate(procurementValidators.createOrder), ctrl.createOrder);
router.post('/orders/:id/issue', authorize('PROCUREMENT_MANAGE'), validate([uuidParam('id')]), ctrl.issueOrder);
router.post('/orders/:id/receive', authorize('PROCUREMENT_MANAGE'), validate([uuidParam('id')]), ctrl.receiveOrder);

module.exports = router;
