const express = require('express');
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const orgRoutes = require('./org.routes');
const assetRoutes = require('./asset.routes');
const warrantyRoutes = require('./warranty.routes');
const operationsRoutes = require('./operations.routes');
const procurementRoutes = require('./procurement.routes');
const inventoryRoutes = require('./inventory.routes');
const systemRoutes = require('./system.routes');
const { ok } = require('../utils/respond');

const router = express.Router();

router.get('/health', (req, res) => {
  return ok(res, 'Service healthy', { status: 'UP', timestamp: new Date().toISOString() });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/org', orgRoutes);
router.use('/assets', assetRoutes);
router.use('/warranties', warrantyRoutes);
router.use('/operations', operationsRoutes);
router.use('/procurement', procurementRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/', systemRoutes);

module.exports = router;
