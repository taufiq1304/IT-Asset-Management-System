const inventoryService = require('../services/inventory.service');
const { asyncHandler, ok, created } = require('../utils/respond');

const list = asyncHandler(async (req, res) => {
  const result = await inventoryService.list(req.query);
  return ok(res, 'Inventory items retrieved', result.rows, result.meta);
});

const create = asyncHandler(async (req, res) => {
  const row = await inventoryService.create(req.body, req.user, req);
  return created(res, 'Inventory item created', row);
});

const move = asyncHandler(async (req, res) => {
  const row = await inventoryService.move(req.params.id, req.body, req.user, req);
  return ok(res, 'Inventory movement recorded', row);
});

const movements = asyncHandler(async (req, res) => {
  const result = await inventoryService.movements(req.query);
  return ok(res, 'Inventory movements retrieved', result.rows, result.meta);
});

module.exports = { list, create, move, movements };
