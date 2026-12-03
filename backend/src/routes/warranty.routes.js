const express = require('express');
const ctrl = require('../controllers/warranty.controller');
const { authenticate, authorize, authorizeAny } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { warrantyValidators, uuidParam } = require('../validators');

const router = express.Router();
router.use(authenticate);

router.get('/claims', authorizeAny('WARRANTY_VIEW', 'WARRANTY_CLAIM'), ctrl.listClaims);
router.get('/claims/:id', authorizeAny('WARRANTY_VIEW', 'WARRANTY_CLAIM'), validate([uuidParam('id')]), ctrl.getClaim);
router.post('/claims', authorize('WARRANTY_CLAIM'), validate(warrantyValidators.createClaim), ctrl.createClaim);
router.post('/claims/:id/transition', authorize('WARRANTY_CLAIM'), validate(warrantyValidators.transitionClaim), ctrl.transitionClaim);

router.post('/scan-expiry', authorizeAny('WARRANTY_EDIT', 'SETTINGS_MANAGE'), ctrl.scanExpiry);

router.get('/', authorize('WARRANTY_VIEW'), ctrl.list);
router.post('/', authorize('WARRANTY_CREATE'), validate(warrantyValidators.create), ctrl.create);
router.get('/:id', authorize('WARRANTY_VIEW'), validate([uuidParam('id')]), ctrl.get);
router.put('/:id', authorize('WARRANTY_EDIT'), validate(warrantyValidators.update), ctrl.update);

module.exports = router;
