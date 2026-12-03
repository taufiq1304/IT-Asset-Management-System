const express = require('express');
const ctrl = require('../controllers/asset.controller');
const { authenticate, authorize, authorizeAny } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { assetValidators, uuidParam } = require('../validators');

const router = express.Router();
router.use(authenticate);

router.get('/scan/:token', authorize('ASSET_VIEW'), ctrl.scan);
router.get('/assignments', authorizeAny('ASSET_VIEW', 'ASSET_ASSIGN'), ctrl.listAssignments);
router.get('/transfers', authorizeAny('ASSET_VIEW', 'ASSET_TRANSFER'), ctrl.listTransfers);
router.post('/transfers', authorize('ASSET_TRANSFER'), validate(assetValidators.transferRequest), ctrl.requestTransfer);
router.post('/transfers/:id/approve', authorizeAny('ASSET_TRANSFER', 'REQUEST_APPROVE'), validate([uuidParam('id')]), ctrl.transitionTransfer('approve'));
router.post('/transfers/:id/reject', authorizeAny('ASSET_TRANSFER', 'REQUEST_APPROVE'), validate([uuidParam('id')]), ctrl.transitionTransfer('reject'));
router.post('/transfers/:id/dispatch', authorize('ASSET_TRANSFER'), validate([uuidParam('id')]), ctrl.transitionTransfer('dispatch'));
router.post('/transfers/:id/accept', authorizeAny('ASSET_TRANSFER', 'ASSET_VIEW'), validate([uuidParam('id')]), ctrl.transitionTransfer('accept'));
router.post('/transfers/:id/cancel', authorize('ASSET_TRANSFER'), validate([uuidParam('id')]), ctrl.transitionTransfer('cancel'));

router.get('/', authorize('ASSET_VIEW'), ctrl.list);
router.post('/', authorize('ASSET_CREATE'), validate(assetValidators.create), ctrl.create);
router.get('/:id', authorize('ASSET_VIEW'), validate([uuidParam('id')]), ctrl.get);
router.put('/:id', authorize('ASSET_EDIT'), validate(assetValidators.update), ctrl.update);
router.delete('/:id', authorize('ASSET_DELETE'), validate([uuidParam('id')]), ctrl.remove);

router.post('/:id/assign', authorize('ASSET_ASSIGN'), validate(assetValidators.assign), ctrl.assign);
router.post('/:id/return', authorize('ASSET_ASSIGN'), validate(assetValidators.returnAsset), ctrl.returnAsset);
router.post('/:id/acknowledge', authorize('ASSET_VIEW'), validate([uuidParam('id')]), ctrl.acknowledge);
router.post('/:id/status', authorize('ASSET_EDIT'), validate(assetValidators.statusChange), ctrl.updateStatus);
router.get('/:id/history', authorize('ASSET_VIEW'), validate([uuidParam('id')]), ctrl.history);
router.get('/:id/qr', authorize('ASSET_VIEW'), validate([uuidParam('id')]), ctrl.qrPng);

module.exports = router;
