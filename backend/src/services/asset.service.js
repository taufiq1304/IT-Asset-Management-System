const { Op } = require('sequelize');
const QRCode = require('qrcode');
const config = require('../config');
const {
  sequelize, Asset, AssetCategory, AssetModel, Vendor, Department, Location, User,
  AssetAssignment, AssetTransfer, AssetLifecycleHistory, Warranty, MaintenanceRecord,
} = require('../models');
const { audit } = require('./audit.service');
const { notify } = require('./notification.service');
const { nextCode } = require('./sequence.service');
const { buildListQuery, metaOf, pick } = require('../utils/query');
const { badRequest, notFound, forbidden } = require('../utils/errors');
const { randomToken } = require('../utils/crypto');
const { ASSET_TRANSITIONS, WORKFLOW_ONLY_STATUSES } = require('../constants');
const { assetListWhere, presentAsset, roleName } = require('../utils/access');

const listInclude = [
  { model: AssetCategory, attributes: ['id', 'name', 'code', 'assetType'] },
  { model: AssetModel, attributes: ['id', 'name', 'manufacturer'] },
  { model: Vendor, attributes: ['id', 'name', 'code'] },
  { model: Department, attributes: ['id', 'name', 'code'] },
  { model: Location, attributes: ['id', 'name', 'code'] },
  { model: User, as: 'currentUser', attributes: ['id', 'firstName', 'lastName', 'email', 'employeeCode'] },
];

async function assertVisible(asset, actor) {
  if (!asset) throw notFound('Asset not found');
  const scoped = await Asset.findOne({ where: assetListWhere(actor, { id: asset.id }) });
  if (!scoped) throw forbidden();
  return asset;
}

async function changeStatus(asset, newStatus, actor, { reason, remarks, transaction, req, workflow = false } = {}) {
  const from = asset.status;
  if (from === newStatus) return asset;
  const allowed = ASSET_TRANSITIONS[from] || [];
  if (!allowed.includes(newStatus)) throw badRequest(`Cannot move an asset from ${from} to ${newStatus}`);
  if (!workflow && WORKFLOW_ONLY_STATUSES.has(newStatus)) {
    throw badRequest('This status is controlled by a workflow');
  }
  await AssetLifecycleHistory.create({
    assetId: asset.id,
    oldStatus: from,
    newStatus,
    userId: actor?.id || null,
    reason: reason || null,
    remarks: remarks || null,
  }, { transaction });
  asset.status = newStatus;
  await asset.save({ transaction });
  await audit({
    userId: actor?.id,
    action: 'ASSET_STATUS_CHANGE',
    entityType: 'Asset',
    entityId: asset.id,
    oldValues: { status: from },
    newValues: { status: newStatus, reason, remarks },
    req,
    transaction,
  });
  return asset;
}

async function list(query, actor) {
  const where = assetListWhere(actor, {});
  if (query.status) where.status = query.status;
  if (query.categoryId) where.categoryId = query.categoryId;
  if (query.locationId) where.locationId = query.locationId;
  if (query.departmentId && (roleName(actor) !== 'DEPARTMENT_MANAGER')) where.departmentId = query.departmentId;
  if (query.vendorId) where.vendorId = query.vendorId;
  const listed = buildListQuery(query, {
    searchable: ['assetCode', 'assetTag', 'serialNumber', 'name'],
    sortable: ['assetCode', 'name', 'status', 'purchaseDate', 'createdAt'],
    where,
  });
  const result = await Asset.findAndCountAll({ ...listed.options, include: listInclude, distinct: true });
  return {
    rows: result.rows.map((row) => presentAsset(row, actor)),
    meta: metaOf(result.count, listed.page, listed.limit),
  };
}

async function get(id, actor) {
  const asset = await Asset.findByPk(id, {
    include: [
      ...listInclude,
      { model: Warranty },
      { model: AssetAssignment, include: [{ model: User, as: 'assignee', attributes: ['id', 'firstName', 'lastName', 'email'] }] },
      { model: AssetTransfer },
      { model: MaintenanceRecord },
    ],
  });
  await assertVisible(asset, actor);
  const history = await AssetLifecycleHistory.findAll({
    where: { assetId: id },
    include: [{ model: User, attributes: ['id', 'firstName', 'lastName'] }],
    order: [['createdAt', 'ASC']],
  });
  const json = presentAsset(asset, actor);
  json.history = history;
  return json;
}

async function create(body, actor, req, transaction) {
  const run = async (tx) => {
    if (body.categoryId && !(await AssetCategory.findByPk(body.categoryId, { transaction: tx }))) throw badRequest('Category not found');
    const assetCode = await nextCode('asset', 'AST', tx);
    const asset = await Asset.create({
      assetCode,
      assetTag: body.assetTag || assetCode,
      serialNumber: body.serialNumber || null,
      name: body.name,
      categoryId: body.categoryId || null,
      modelId: body.modelId || null,
      vendorId: body.vendorId || null,
      purchaseOrderId: body.purchaseOrderId || null,
      locationId: body.locationId || null,
      departmentId: body.departmentId || null,
      purchaseDate: body.purchaseDate || null,
      purchaseCost: body.purchaseCost ?? null,
      currency: body.currency || 'USD',
      status: body.status || 'IN_STOCK',
      condition: body.condition || 'GOOD',
      notes: body.notes || null,
      licenseKey: body.licenseKey || null,
      qrToken: randomToken(24),
      usefulLifeYears: body.usefulLifeYears || 4,
      salvageValue: body.salvageValue ?? 0,
    }, { transaction: tx });
    await AssetLifecycleHistory.create({
      assetId: asset.id,
      oldStatus: null,
      newStatus: asset.status,
      userId: actor.id,
      reason: body.reason || 'Asset created',
    }, { transaction: tx });
    await audit({
      userId: actor.id, action: 'ASSET_CREATE', entityType: 'Asset', entityId: asset.id, newValues: presentAsset(asset, actor), req, transaction: tx,
    });
    return asset;
  };
  if (transaction) return run(transaction);
  return sequelize.transaction(run);
}

async function update(id, body, actor, req) {
  const asset = await Asset.findByPk(id);
  await assertVisible(asset, actor);
  const before = presentAsset(asset, actor);
  const fields = pick(body, [
    'name', 'assetTag', 'serialNumber', 'categoryId', 'modelId', 'vendorId', 'locationId', 'departmentId',
    'purchaseDate', 'purchaseCost', 'currency', 'condition', 'notes', 'usefulLifeYears', 'salvageValue',
  ]);
  if (roleName(actor) !== 'EMPLOYEE') {
    if (body.licenseKey !== undefined) fields.licenseKey = body.licenseKey;
  }
  await asset.update(fields);
  await audit({ userId: actor.id, action: 'ASSET_UPDATE', entityType: 'Asset', entityId: id, oldValues: before, newValues: fields, req });
  return get(id, actor);
}

async function remove(id, actor, req) {
  const asset = await Asset.findByPk(id);
  await assertVisible(asset, actor);
  if (['ASSIGNED', 'IN_USE', 'IN_TRANSIT'].includes(asset.status)) throw badRequest('Return or complete the transfer before deleting this asset');
  await asset.destroy();
  await audit({ userId: actor.id, action: 'ASSET_DELETE', entityType: 'Asset', entityId: id, req });
  return true;
}

async function assign(id, body, actor, req) {
  const assigneeEmail = await sequelize.transaction(async (transaction) => {
    const asset = await Asset.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!asset) throw notFound('Asset not found');
    if (asset.status !== 'IN_STOCK') throw badRequest('Only in-stock assets can be assigned');
    const assignee = await User.findByPk(body.userId, { transaction });
    if (!assignee || assignee.status !== 'ACTIVE') throw badRequest('Assignee must be an active user');
    await AssetAssignment.create({
      assetId: asset.id,
      userId: assignee.id,
      departmentId: body.departmentId || assignee.departmentId || asset.departmentId,
      locationId: body.locationId || assignee.locationId || asset.locationId,
      assignedById: actor.id,
      expectedReturnAt: body.expectedReturnAt || null,
      remarks: body.remarks || null,
      status: 'ACTIVE',
    }, { transaction });
    asset.currentUserId = assignee.id;
    if (body.departmentId || assignee.departmentId) asset.departmentId = body.departmentId || assignee.departmentId;
    if (body.locationId || assignee.locationId) asset.locationId = body.locationId || assignee.locationId;
    await changeStatus(asset, 'ASSIGNED', actor, { reason: 'Assigned to user', remarks: body.remarks, transaction, req, workflow: true });
    return { email: assignee.email, assetId: asset.id, assetTag: asset.assetTag, name: asset.name };
  });
  await notify({
    userId: body.userId,
    type: 'ASSET_ASSIGNED',
    title: 'An asset was assigned to you',
    message: `${assigneeEmail.assetTag} (${assigneeEmail.name}) is now assigned to you.`,
    entityType: 'Asset',
    entityId: assigneeEmail.assetId,
    email: assigneeEmail.email,
    sendEmail: true,
  });
  return get(id, actor);
}

async function returnAsset(id, body, actor, req) {
  const finished = await sequelize.transaction(async (transaction) => {
    const asset = await Asset.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!asset) throw notFound('Asset not found');
    if (!['ASSIGNED', 'IN_USE'].includes(asset.status)) throw badRequest('This asset is not assigned');
    const assignment = await AssetAssignment.findOne({ where: { assetId: id, status: 'ACTIVE' }, transaction });
    const previousUser = asset.currentUserId;
    if (assignment) {
      assignment.status = 'RETURNED';
      assignment.returnedAt = new Date();
      assignment.returnCondition = body.condition || asset.condition;
      assignment.remarks = body.remarks || assignment.remarks;
      await assignment.save({ transaction });
    }
    if (body.condition) asset.condition = body.condition;
    if (body.locationId) asset.locationId = body.locationId;
    asset.currentUserId = null;
    await changeStatus(asset, 'IN_STOCK', actor, { reason: 'Returned to stock', remarks: body.remarks, transaction, req, workflow: true });
    return { previousUser, assetTag: asset.assetTag, assetId: asset.id };
  });
  if (finished.previousUser) {
    await notify({
      userId: finished.previousUser,
      type: 'ASSET_RETURNED',
      title: 'Asset return recorded',
      message: `${finished.assetTag} was returned to stock.`,
      entityType: 'Asset',
      entityId: finished.assetId,
    });
  }
  return get(id, actor);
}

async function acknowledge(id, actor, req) {
  const asset = await Asset.findByPk(id);
  if (!asset) throw notFound('Asset not found');
  if (asset.currentUserId !== actor.id && roleName(actor) === 'EMPLOYEE') throw forbidden();
  if (asset.status !== 'ASSIGNED') throw badRequest('Only assigned assets can be acknowledged');
  await changeStatus(asset, 'IN_USE', actor, { reason: 'User acknowledged receipt', req, workflow: true });
  return get(id, actor);
}

async function updateStatus(id, body, actor, req) {
  const asset = await Asset.findByPk(id);
  await assertVisible(asset, actor);
  if (!body.reason) throw badRequest('A reason is required');
  await changeStatus(asset, body.status, actor, { reason: body.reason, remarks: body.remarks, req, workflow: false });
  return get(id, actor);
}

async function history(id, actor) {
  await get(id, actor);
  return AssetLifecycleHistory.findAll({
    where: { assetId: id },
    include: [{ model: User, attributes: ['id', 'firstName', 'lastName'] }],
    order: [['createdAt', 'ASC']],
  });
}

async function qrPng(id, actor) {
  const asset = await Asset.findByPk(id);
  await assertVisible(asset, actor);
  const url = `${config.publicAppUrl}/scan/${asset.qrToken}`;
  return QRCode.toBuffer(url, { width: 320, margin: 1 });
}

async function scan(token, actor) {
  const asset = await Asset.findOne({ where: { qrToken: token }, include: listInclude });
  if (!asset) throw notFound('Asset not found');
  return get(asset.id, actor);
}

async function listAssignments(query, actor) {
  const where = {};
  if (!['SUPER_ADMIN', 'IT_ASSET_MANAGER', 'IT_TECHNICIAN', 'AUDITOR'].includes(roleName(actor))) {
    if (roleName(actor) === 'DEPARTMENT_MANAGER') where.departmentId = actor.departmentId;
    else where.userId = actor.id;
  }
  if (query.status) where.status = query.status;
  const listed = buildListQuery(query, { searchable: [], sortable: ['assignedAt', 'createdAt'], where });
  const result = await AssetAssignment.findAndCountAll({
    ...listed.options,
    include: [
      { model: Asset, attributes: ['id', 'assetCode', 'assetTag', 'name', 'status'] },
      { model: User, as: 'assignee', attributes: ['id', 'firstName', 'lastName', 'email'] },
      { model: Department, attributes: ['id', 'name'] },
      { model: Location, attributes: ['id', 'name'] },
    ],
    distinct: true,
  });
  return { rows: result.rows, meta: metaOf(result.count, listed.page, listed.limit) };
}

const transferInclude = [
  { model: Asset, attributes: ['id', 'assetCode', 'assetTag', 'name', 'status'] },
  { model: User, as: 'fromUser', attributes: ['id', 'firstName', 'lastName'] },
  { model: User, as: 'toUser', attributes: ['id', 'firstName', 'lastName'] },
  { model: Department, as: 'fromDepartment', attributes: ['id', 'name'] },
  { model: Department, as: 'toDepartment', attributes: ['id', 'name'] },
  { model: Location, as: 'fromLocation', attributes: ['id', 'name'] },
  { model: Location, as: 'toLocation', attributes: ['id', 'name'] },
  { model: User, as: 'requestedBy', attributes: ['id', 'firstName', 'lastName'] },
];

async function listTransfers(query) {
  const where = {};
  if (query.status) where.status = query.status;
  const listed = buildListQuery(query, { searchable: ['transferNumber', 'reason'], sortable: ['createdAt', 'status'], where });
  const result = await AssetTransfer.findAndCountAll({ ...listed.options, include: transferInclude, distinct: true });
  return { rows: result.rows, meta: metaOf(result.count, listed.page, listed.limit) };
}

async function requestTransfer(body, actor, req) {
  const created = await sequelize.transaction(async (transaction) => {
    const asset = await Asset.findByPk(body.assetId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!asset) throw notFound('Asset not found');
    if (!['IN_STOCK', 'ASSIGNED', 'IN_USE'].includes(asset.status)) throw badRequest('This asset cannot be transferred');
    if (!body.toUserId && !body.toDepartmentId && !body.toLocationId) throw badRequest('Choose a destination user, department, or location');
    const transfer = await AssetTransfer.create({
      transferNumber: await nextCode('transfer', 'TRF', transaction),
      assetId: asset.id,
      fromUserId: asset.currentUserId,
      toUserId: body.toUserId || null,
      fromDepartmentId: asset.departmentId,
      toDepartmentId: body.toDepartmentId || null,
      fromLocationId: asset.locationId,
      toLocationId: body.toLocationId || null,
      requestedById: actor.id,
      reason: body.reason,
      remarks: body.remarks || null,
      status: 'REQUESTED',
    }, { transaction });
    await audit({ userId: actor.id, action: 'TRANSFER_REQUEST', entityType: 'AssetTransfer', entityId: transfer.id, newValues: { assetId: asset.id }, req, transaction });
    return { id: transfer.id, toUserId: body.toUserId, assetTag: asset.assetTag };
  });
  if (created.toUserId) {
    await notify({
      userId: created.toUserId,
      type: 'TRANSFER',
      title: 'Asset transfer requested',
      message: `${created.assetTag} is awaiting transfer approval.`,
      entityType: 'AssetTransfer',
      entityId: created.id,
    });
  }
  return AssetTransfer.findByPk(created.id, { include: transferInclude });
}

async function transitionTransfer(id, action, actor, req, body = {}) {
  await sequelize.transaction(async (transaction) => {
    const transfer = await AssetTransfer.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!transfer) throw notFound('Transfer not found');
    const asset = await Asset.findByPk(transfer.assetId, { transaction, lock: transaction.LOCK.UPDATE });
    if (action === 'approve') {
      if (transfer.status !== 'REQUESTED') throw badRequest('Only requested transfers can be approved');
      if (transfer.requestedById === actor.id && roleName(actor) !== 'SUPER_ADMIN') throw forbidden('You cannot approve your own transfer');
      transfer.status = 'APPROVED';
      transfer.approvedById = actor.id;
      transfer.approvedAt = new Date();
    } else if (action === 'reject') {
      if (!['REQUESTED', 'APPROVED'].includes(transfer.status)) throw badRequest('This transfer cannot be rejected');
      transfer.status = 'REJECTED';
      transfer.remarks = body.remarks || transfer.remarks;
    } else if (action === 'dispatch') {
      if (transfer.status !== 'APPROVED') throw badRequest('Approve the transfer before dispatch');
      transfer.status = 'IN_TRANSIT';
      transfer.transferredAt = new Date();
      await changeStatus(asset, 'IN_TRANSIT', actor, { reason: 'Transfer dispatched', remarks: transfer.transferNumber, transaction, req, workflow: true });
    } else if (action === 'accept') {
      if (transfer.status !== 'IN_TRANSIT') throw badRequest('The transfer is not in transit');
      const canAccept = actor.id === transfer.toUserId || actor.permissions?.has('ASSET_TRANSFER') || roleName(actor) === 'SUPER_ADMIN';
      if (!canAccept) throw forbidden();
      transfer.status = 'ACCEPTED';
      transfer.acceptedById = actor.id;
      transfer.acceptedAt = new Date();
      if (transfer.toDepartmentId) asset.departmentId = transfer.toDepartmentId;
      if (transfer.toLocationId) asset.locationId = transfer.toLocationId;
      const active = await AssetAssignment.findOne({ where: { assetId: asset.id, status: 'ACTIVE' }, transaction });
      if (active) {
        active.status = 'RETURNED';
        active.returnedAt = new Date();
        active.remarks = `Closed by transfer ${transfer.transferNumber}`;
        await active.save({ transaction });
      }
      if (transfer.toUserId) {
        asset.currentUserId = transfer.toUserId;
        await AssetAssignment.create({
          assetId: asset.id,
          userId: transfer.toUserId,
          departmentId: asset.departmentId,
          locationId: asset.locationId,
          assignedById: actor.id,
          remarks: `Accepted transfer ${transfer.transferNumber}`,
          status: 'ACTIVE',
        }, { transaction });
        await changeStatus(asset, 'ASSIGNED', actor, { reason: 'Transfer accepted', remarks: transfer.transferNumber, transaction, req, workflow: true });
      } else {
        asset.currentUserId = null;
        await changeStatus(asset, 'IN_STOCK', actor, { reason: 'Transfer accepted to stock', remarks: transfer.transferNumber, transaction, req, workflow: true });
      }
    } else if (action === 'cancel') {
      if (['ACCEPTED', 'REJECTED', 'CANCELLED'].includes(transfer.status)) throw badRequest('This transfer is already finished');
      if (transfer.status === 'IN_TRANSIT') {
        const restore = transfer.fromUserId ? 'IN_USE' : 'IN_STOCK';
        await changeStatus(asset, restore, actor, { reason: 'Transfer cancelled', transaction, req, workflow: true });
      }
      transfer.status = 'CANCELLED';
    } else {
      throw badRequest('Unknown transfer action');
    }
    await transfer.save({ transaction });
    await audit({
      userId: actor.id, action: `TRANSFER_${action.toUpperCase()}`, entityType: 'AssetTransfer', entityId: transfer.id, newValues: { status: transfer.status }, req, transaction,
    });
  });
  return AssetTransfer.findByPk(id, { include: transferInclude });
}

async function findOverdueAssignments() {
  return AssetAssignment.findAll({
    where: {
      status: 'ACTIVE',
      overdueNotifiedAt: null,
      expectedReturnAt: { [Op.lt]: new Date() },
    },
    include: [{ model: Asset, attributes: ['id', 'assetTag', 'name'] }],
  });
}

module.exports = {
  list, get, create, update, remove, assign, returnAsset, acknowledge, updateStatus, history,
  qrPng, scan, listAssignments, listTransfers, requestTransfer, transitionTransfer, changeStatus,
  findOverdueAssignments, assertVisible,
};
