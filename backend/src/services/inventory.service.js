const { InventoryItem, InventoryMovement, AssetCategory, Location, sequelize } = require('../models');
const { audit } = require('./audit.service');
const { notifyRoles } = require('./notification.service');
const { nextCode } = require('./sequence.service');
const { buildListQuery, metaOf } = require('../utils/query');
const { badRequest, notFound } = require('../utils/errors');

async function list(query) {
  const where = {};
  if (query.locationId) where.locationId = query.locationId;
  if (query.itemType) where.itemType = query.itemType;
  const listed = buildListQuery(query, { searchable: ['sku', 'name'], sortable: ['name', 'quantity', 'createdAt'], where });
  const result = await InventoryItem.findAndCountAll({
    ...listed.options,
    include: [
      { model: AssetCategory, attributes: ['id', 'name'] },
      { model: Location, attributes: ['id', 'name'] },
    ],
    distinct: true,
  });
  return { rows: result.rows, meta: metaOf(result.count, listed.page, listed.limit) };
}

async function create(body, actor, req) {
  const row = await sequelize.transaction(async (transaction) => {
    const item = await InventoryItem.create({
      sku: body.sku || await nextCode('inventory', 'INV', transaction),
      name: body.name,
      categoryId: body.categoryId || null,
      locationId: body.locationId || null,
      itemType: body.itemType || 'CONSUMABLE',
      quantity: body.quantity || 0,
      reorderLevel: body.reorderLevel ?? 5,
      unitCost: body.unitCost ?? null,
    }, { transaction });
    if (item.quantity) {
      await InventoryMovement.create({
        itemId: item.id, movementType: 'IN', quantity: item.quantity, reason: 'Opening balance', userId: actor.id, toLocationId: item.locationId,
      }, { transaction });
    }
    await audit({ userId: actor.id, action: 'INVENTORY_CREATE', entityType: 'InventoryItem', entityId: item.id, newValues: { sku: item.sku }, req, transaction });
    return item;
  });
  await checkLowStock(row);
  return row;
}

async function move(id, body, actor, req) {
  const item = await sequelize.transaction(async (transaction) => {
    const current = await InventoryItem.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!current) throw notFound('Inventory item not found');
    const qty = Number(body.quantity);
    if (!qty) throw badRequest('Quantity is required');
    if (body.movementType === 'OUT' && current.quantity < qty) throw badRequest('Not enough stock');
    if (body.movementType === 'ADJUSTMENT') current.quantity = qty;
    else if (body.movementType === 'OUT') current.quantity -= qty;
    else current.quantity += qty;
    if (body.movementType === 'TRANSFER') {
      if (!body.toLocationId) throw badRequest('Destination location is required');
      current.locationId = body.toLocationId;
    }
    if (current.quantity > current.reorderLevel) current.lastLowStockAlertAt = null;
    await current.save({ transaction });
    await InventoryMovement.create({
      itemId: current.id,
      movementType: body.movementType,
      quantity: qty,
      fromLocationId: body.fromLocationId || null,
      toLocationId: body.toLocationId || current.locationId,
      reason: body.reason || null,
      userId: actor.id,
    }, { transaction });
    await audit({ userId: actor.id, action: 'INVENTORY_MOVE', entityType: 'InventoryItem', entityId: id, newValues: { type: body.movementType, quantity: qty, balance: current.quantity }, req, transaction });
    return current;
  });
  await checkLowStock(item);
  return item;
}

async function movements(query) {
  const listed = buildListQuery(query, { searchable: ['reason'], sortable: ['createdAt'], where: query.itemId ? { itemId: query.itemId } : {} });
  const result = await InventoryMovement.findAndCountAll({
    ...listed.options,
    include: [{ model: InventoryItem, attributes: ['id', 'sku', 'name'] }],
  });
  return { rows: result.rows, meta: metaOf(result.count, listed.page, listed.limit) };
}

async function checkLowStock(item) {
  if (!item || item.quantity > item.reorderLevel || item.lastLowStockAlertAt) return;
  item.lastLowStockAlertAt = new Date();
  await item.save();
  await notifyRoles(['PROCUREMENT_OFFICER', 'IT_ASSET_MANAGER'], {
    type: 'LOW_STOCK',
    title: 'Low stock',
    message: `${item.name} (${item.sku}) is at ${item.quantity}. Reorder level is ${item.reorderLevel}.`,
    entityType: 'InventoryItem',
    entityId: item.id,
    sendEmail: true,
  });
}

async function adjustStock({ name, categoryId, locationId, itemType, quantity, unitCost, reason, actor, req, transaction }) {
  let item = await InventoryItem.findOne({ where: { name, locationId: locationId || null, itemType }, transaction, lock: transaction.LOCK.UPDATE });
  if (!item) {
    item = await InventoryItem.create({
      sku: await nextCode('inventory', 'INV', transaction),
      name,
      categoryId: categoryId || null,
      locationId: locationId || null,
      itemType,
      quantity: 0,
      reorderLevel: 5,
      unitCost: unitCost ?? null,
    }, { transaction });
  }
  item.quantity += quantity;
  if (item.quantity > item.reorderLevel) item.lastLowStockAlertAt = null;
  await item.save({ transaction });
  await InventoryMovement.create({
    itemId: item.id, movementType: 'IN', quantity, reason, userId: actor.id, toLocationId: locationId || null,
  }, { transaction });
  await audit({ userId: actor.id, action: 'INVENTORY_MOVE', entityType: 'InventoryItem', entityId: item.id, newValues: { quantity, reason }, req, transaction });
  return item;
}

async function scanLowStock() {
  const items = await InventoryItem.findAll();
  for (const item of items) {
    if (item.quantity <= item.reorderLevel) await checkLowStock(item);
    else if (item.lastLowStockAlertAt) {
      item.lastLowStockAlertAt = null;
      await item.save();
    }
  }
}

module.exports = { list, create, move, movements, adjustStock, scanLowStock };
