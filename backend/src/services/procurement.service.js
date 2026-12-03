const {
  sequelize, ProcurementRequest, ProcurementItem, PurchaseOrder, PurchaseOrderItem,
  AssetCategory, Vendor, Department, User, Location,
} = require('../models');
const { audit } = require('./audit.service');
const { notify } = require('./notification.service');
const { nextCode } = require('./sequence.service');
const { create: createAsset, changeStatus } = require('./asset.service');
const { create: createWarranty } = require('./warranty.service');
const { buildListQuery, metaOf, money } = require('../utils/query');
const { badRequest, notFound, forbidden } = require('../utils/errors');
const { roleName } = require('../utils/access');
const { adjustStock } = require('./inventory.service');

function totals(items) {
  return items.reduce((sum, item) => {
    const net = Number(item.quantity) * Number(item.unitPrice || 0);
    const tax = net * (Number(item.taxRate || 0) / 100);
    return { net: money(sum.net + net), tax: money(sum.tax + tax), total: money(sum.total + net + tax) };
  }, { net: 0, tax: 0, total: 0 });
}

const requestInclude = [
  { model: ProcurementItem, include: [{ model: AssetCategory, attributes: ['id', 'name', 'assetType'] }] },
  { model: User, as: 'requester', attributes: ['id', 'firstName', 'lastName'] },
  { model: Department, attributes: ['id', 'name', 'managerId'] },
  { model: Vendor, attributes: ['id', 'name'] },
];

async function listRequests(query) {
  const where = {};
  if (query.status) where.status = query.status;
  const listed = buildListQuery(query, { searchable: ['requestNumber', 'title'], sortable: ['createdAt', 'status'], where });
  const result = await ProcurementRequest.findAndCountAll({ ...listed.options, include: requestInclude, distinct: true });
  return { rows: result.rows, meta: metaOf(result.count, listed.page, listed.limit) };
}

async function getRequest(id) {
  const row = await ProcurementRequest.findByPk(id, { include: requestInclude });
  if (!row) throw notFound('Purchase request not found');
  return row;
}

async function createRequest(body, actor, req) {
  if (!Array.isArray(body.items) || !body.items.length) throw badRequest('Add at least one item');
  const estimate = totals(body.items);
  const row = await sequelize.transaction(async (transaction) => {
    const request = await ProcurementRequest.create({
      requestNumber: await nextCode('procurement', 'PR', transaction),
      requesterId: actor.id,
      departmentId: body.departmentId || actor.departmentId,
      title: body.title,
      justification: body.justification,
      neededBy: body.neededBy || null,
      notes: body.notes || null,
      vendorId: body.vendorId || null,
      totalEstimate: estimate.total,
      status: body.submit ? 'SUBMITTED' : 'DRAFT',
    }, { transaction });
    await ProcurementItem.bulkCreate(body.items.map((item) => ({
      requestId: request.id,
      description: item.description,
      categoryId: item.categoryId || null,
      modelId: item.modelId || null,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      taxRate: item.taxRate || 0,
    })), { transaction });
    await audit({ userId: actor.id, action: 'PROCUREMENT_CREATE', entityType: 'ProcurementRequest', entityId: request.id, newValues: { requestNumber: request.requestNumber }, req, transaction });
    return request;
  });
  return getRequest(row.id);
}

async function submitRequest(id, actor, req) {
  const row = await getRequest(id);
  if (row.status !== 'DRAFT') throw badRequest('Only drafts can be submitted');
  if (row.requesterId !== actor.id && !actor.permissions.has('PROCUREMENT_MANAGE')) throw forbidden();
  row.status = 'SUBMITTED';
  await row.save();
  await audit({ userId: actor.id, action: 'PROCUREMENT_SUBMIT', entityType: 'ProcurementRequest', entityId: id, req });
  if (row.Department?.managerId) {
    await notify({ userId: row.Department.managerId, type: 'APPROVAL', title: 'Purchase request submitted', message: `${row.requestNumber} needs your approval.`, entityType: 'ProcurementRequest', entityId: row.id });
  }
  return row;
}

async function managerApprove(id, actor, req) {
  const row = await getRequest(id);
  if (row.status !== 'SUBMITTED') throw badRequest('The request is not waiting for manager approval');
  const isManager = row.Department?.managerId === actor.id || (actor.permissions.has('REQUEST_APPROVE') && actor.departmentId && actor.departmentId === row.departmentId);
  if (!isManager && roleName(actor) !== 'SUPER_ADMIN') throw forbidden();
  if (row.requesterId === actor.id && roleName(actor) !== 'SUPER_ADMIN') throw forbidden('You cannot approve your own request');
  row.status = 'MANAGER_APPROVED';
  row.managerApprovedById = actor.id;
  row.managerApprovedAt = new Date();
  await row.save();
  await audit({ userId: actor.id, action: 'PROCUREMENT_MANAGER_APPROVE', entityType: 'ProcurementRequest', entityId: id, req });
  return row;
}

async function procurementApprove(id, actor, req) {
  const row = await getRequest(id);
  if (row.status !== 'MANAGER_APPROVED') throw badRequest('Manager approval is required first');
  row.status = 'PROCUREMENT_APPROVED';
  row.procurementApprovedById = actor.id;
  row.procurementApprovedAt = new Date();
  await row.save();
  await audit({ userId: actor.id, action: 'PROCUREMENT_APPROVE', entityType: 'ProcurementRequest', entityId: id, req });
  await notify({ userId: row.requesterId, type: 'APPROVAL', title: 'Purchase request approved', message: `${row.requestNumber} was approved by procurement.`, entityType: 'ProcurementRequest', entityId: row.id });
  return row;
}

async function rejectRequest(id, body, actor, req) {
  const row = await getRequest(id);
  if (['COMPLETED', 'REJECTED', 'CANCELLED', 'RECEIVED'].includes(row.status)) throw badRequest('This request can no longer be rejected');
  row.status = 'REJECTED';
  row.rejectedById = actor.id;
  row.rejectionReason = body.reason || 'Rejected';
  await row.save();
  await audit({ userId: actor.id, action: 'PROCUREMENT_REJECT', entityType: 'ProcurementRequest', entityId: id, newValues: { reason: row.rejectionReason }, req });
  await notify({ userId: row.requesterId, type: 'APPROVAL', title: 'Purchase request rejected', message: row.rejectionReason, entityType: 'ProcurementRequest', entityId: row.id });
  return row;
}

const poInclude = [
  { model: PurchaseOrderItem, include: [AssetCategory, Location] },
  { model: Vendor },
  { model: ProcurementRequest, attributes: ['id', 'requestNumber', 'title'] },
];

async function listOrders(query) {
  const where = {};
  if (query.status) where.status = query.status;
  const listed = buildListQuery(query, { searchable: ['poNumber', 'invoiceNumber'], sortable: ['createdAt', 'status', 'total'], where });
  const result = await PurchaseOrder.findAndCountAll({ ...listed.options, include: poInclude, distinct: true });
  return { rows: result.rows, meta: metaOf(result.count, listed.page, listed.limit) };
}

async function createOrder(body, actor, req) {
  const request = body.requestId ? await getRequest(body.requestId) : null;
  if (request && request.status !== 'PROCUREMENT_APPROVED') throw badRequest('The purchase request is not approved');
  const sourceItems = body.items || request?.ProcurementItems || [];
  if (!sourceItems.length) throw badRequest('A purchase order needs items');
  const vendorId = body.vendorId || request?.vendorId;
  if (!vendorId) throw badRequest('Vendor is required');
  const figures = totals(sourceItems);
  const order = await sequelize.transaction(async (transaction) => {
    const po = await PurchaseOrder.create({
      poNumber: await nextCode('purchase_order', 'PO', transaction),
      requestId: request?.id || null,
      vendorId,
      status: 'DRAFT',
      orderDate: body.orderDate || new Date().toISOString().slice(0, 10),
      expectedDelivery: body.expectedDelivery || null,
      subtotal: figures.net,
      taxTotal: figures.tax,
      total: figures.total,
      createdById: actor.id,
    }, { transaction });
    await PurchaseOrderItem.bulkCreate(sourceItems.map((item) => ({
      purchaseOrderId: po.id,
      description: item.description,
      categoryId: item.categoryId || null,
      modelId: item.modelId || null,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      taxRate: item.taxRate || 0,
      warrantyMonths: item.warrantyMonths ?? 12,
      locationId: item.locationId || null,
      unitName: item.unitName || item.description,
    })), { transaction });
    if (request) {
      request.status = 'ORDERED';
      await request.save({ transaction });
    }
    await audit({ userId: actor.id, action: 'PO_CREATE', entityType: 'PurchaseOrder', entityId: po.id, newValues: { poNumber: po.poNumber }, req, transaction });
    return po;
  });
  return PurchaseOrder.findByPk(order.id, { include: poInclude });
}

async function issueOrder(id, actor, req) {
  const order = await PurchaseOrder.findByPk(id);
  if (!order) throw notFound('Purchase order not found');
  if (order.status !== 'DRAFT') throw badRequest('Only draft orders can be issued');
  order.status = 'ISSUED';
  await order.save();
  await audit({ userId: actor.id, action: 'PO_ISSUE', entityType: 'PurchaseOrder', entityId: id, req });
  return order;
}

async function receiveOrder(id, body, actor, req) {
  const created = [];
  await sequelize.transaction(async (transaction) => {
    const order = await PurchaseOrder.findByPk(id, {
      include: [{ model: PurchaseOrderItem, include: [AssetCategory] }, Vendor],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!order) throw notFound('Purchase order not found');
    if (!['ISSUED', 'PARTIAL'].includes(order.status)) throw badRequest('This purchase order cannot be received');
    for (const item of order.PurchaseOrderItems) {
      const remaining = item.quantity - item.receivedQty;
      if (remaining <= 0) continue;
      const type = item.AssetCategory?.assetType || 'HARDWARE';
      if (type === 'ACCESSORY' || type === 'CONSUMABLE') {
        await adjustStock({
          name: item.description,
          categoryId: item.categoryId,
          locationId: item.locationId,
          itemType: type,
          quantity: remaining,
          unitCost: item.unitPrice,
          reason: `Receipt ${order.poNumber}`,
          actor,
          req,
          transaction,
        });
      } else {
        for (let index = 0; index < remaining; index += 1) {
          const asset = await createAsset({
            name: item.unitName || item.description,
            categoryId: item.categoryId,
            modelId: item.modelId,
            vendorId: order.vendorId,
            purchaseOrderId: order.id,
            locationId: item.locationId,
            purchaseCost: Number(item.unitPrice),
            purchaseDate: new Date().toISOString().slice(0, 10),
            status: 'RECEIVED',
            condition: 'NEW',
            reason: `Received on ${order.poNumber}`,
          }, actor, req, transaction);
          await changeStatus(asset, 'VERIFIED', actor, { reason: 'Receipt verification', transaction, req, workflow: true });
          await changeStatus(asset, 'IN_STOCK', actor, { reason: 'Stocked after receipt', transaction, req, workflow: true });
          if (item.warrantyMonths > 0) {
            const start = new Date();
            const end = new Date(start);
            end.setMonth(end.getMonth() + item.warrantyMonths);
            await createWarranty({
              assetId: asset.id,
              vendorId: order.vendorId,
              type: 'MANUFACTURER',
              startDate: start.toISOString().slice(0, 10),
              endDate: end.toISOString().slice(0, 10),
              coverage: 'Standard manufacturer warranty from goods receipt',
              supportContact: order.Vendor?.supportEmail || null,
            }, actor, req, transaction);
          }
          created.push(asset.id);
        }
      }
      item.receivedQty = item.quantity;
      await item.save({ transaction });
    }
    order.status = 'RECEIVED';
    order.receivedAt = new Date();
    order.invoiceNumber = body.invoiceNumber || order.invoiceNumber;
    order.deliveryNotes = body.deliveryNotes || order.deliveryNotes;
    await order.save({ transaction });
    if (order.requestId) {
      const request = await ProcurementRequest.findByPk(order.requestId, { transaction });
      if (request) {
        request.status = 'RECEIVED';
        await request.save({ transaction });
      }
    }
    await audit({ userId: actor.id, action: 'PO_RECEIVE', entityType: 'PurchaseOrder', entityId: order.id, newValues: { assets: created.length }, req, transaction });
  });
  return { assetIds: created, order: await PurchaseOrder.findByPk(id, { include: poInclude }) };
}

module.exports = {
  listRequests, getRequest, createRequest, submitRequest, managerApprove, procurementApprove, rejectRequest,
  listOrders, createOrder, issueOrder, receiveOrder,
};
