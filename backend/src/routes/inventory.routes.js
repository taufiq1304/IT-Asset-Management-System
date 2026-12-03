const express = require('express');
const ctrl = require('../controllers/inventory.controller');
const { authenticate, authorize, authorizeAny } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { inventoryValidators } = require('../validators');

const router = express.Router();
router.use(authenticate);

router.get('/', authorizeAny('INVENTORY_MANAGE', 'ASSET_VIEW'), ctrl.list);
router.post('/', authorize('INVENTORY_MANAGE'), validate(inventoryValidators.create), ctrl.create);
router.get('/movements', authorizeAny('INVENTORY_MANAGE', 'REPORT_VIEW'), ctrl.movements);
router.post('/:id/move', authorize('INVENTORY_MANAGE'), validate(inventoryValidators.move), ctrl.move);

module.exports = router;
