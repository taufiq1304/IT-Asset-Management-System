const { Op } = require('sequelize');
const {
  sequelize, MaintenanceRecord, ServiceRequest, AssetRetirement, Asset, AssetModel, AssetAssignment, User, Vendor,
} = require('../models');
const { audit } = require('./audit.service');
const { notify, notifyRoles } = require('./notification.service');
const { nextCode } = require('./sequence.service');
const { changeStatus } = require('./asset.service');
const { buildListQuery, metaOf } = require('../utils/query');
const { badRequest, notFound, forbidden } = require('../utils/errors');
const { TICKET_TRANSITIONS, SLA_HOURS } = require('../constants');
const { roleName, seesAllRecords } = require('../utils/access');

async function listMaintenance(query) {
  const where = {};
  if (query.status) where.status = query.status;
  if (query.assetId) where.assetId = query.assetId;
  if (query.maintenanceType) where.maintenanceType = query.maintenanceType;
  const listed = buildListQuery(query, { searchable: ['recordNumber', 'problem'], sortable: ['createdAt', 'priority', 'status'], where });
  const result = await MaintenanceRecord.findAndCountAll({
    ...listed.options,
    include: [
      { model: Asset, attributes: ['id', 'assetTag', 'name', 'status'] },
      { model: User, as: 'technician', attributes: ['id', 'firstName', 'lastName'] },
      { model: Vendor, attributes: ['id', 'name'] },
    ],
    distinct: true,
  });
  return { rows: result.rows, meta: metaOf(result.count, listed.page, listed.limit) };
}

async function createMaintenance(body, actor, req) {
  const asset = await Asset.findByPk(body.assetId);
  if (!asset) throw notFound('Asset not found');
  const row = await sequelize.transaction(async (transaction) => {
    const record = await MaintenanceRecord.create({
      recordNumber: await nextCode('maintenance', 'MNT', transaction),
      assetId: asset.id,
      maintenanceType: body.maintenanceType,
      problem: body.problem,
      priority: body.priority || 'MEDIUM',
      technicianId: body.technicianId || null,
      vendorId: body.vendorId || null,
      scheduledAt: body.scheduledAt || null,
      cost: body.cost ?? null,
      parts: body.parts || [],
      warrantyCovered: Boolean(body.warrantyCovered),
      warrantyClaimId: body.warrantyClaimId || null,
      nextDueAt: body.nextDueAt || null,
      status: 'OPEN',
    }, { transaction });
    await audit({ userId: actor.id, action: 'MAINTENANCE_CREATE', entityType: 'MaintenanceRecord', entityId: record.id, newValues: { recordNumber: record.recordNumber }, req, transaction });
    return record;
  });
  if (body.technicianId) {
    const tech = await User.findByPk(body.technicianId);
    await notify({
      userId: body.technicianId,
      type: 'MAINTENANCE',
      title: 'Maintenance assigned',
      message: `${row.recordNumber}: ${body.problem}`,
      entityType: 'MaintenanceRecord',
      entityId: row.id,
      email: tech?.email,
      sendEmail: true,
    });
  }
  return MaintenanceRecord.findByPk(row.id, { include: [Asset] });
}

async function updateMaintenance(id, body, actor, req) {
  const row = await MaintenanceRecord.findByPk(id);
  if (!row) throw notFound('Maintenance record not found');
  const before = row.toJSON();
  ['problem', 'priority', 'technicianId', 'vendorId', 'scheduledAt', 'cost', 'parts', 'resolution', 'warrantyCovered', 'nextDueAt', 'status'].forEach((field) => {
    if (body[field] !== undefined) row[field] = body[field];
  });
  if (body.status === 'IN_PROGRESS' && !row.startedAt) row.startedAt = new Date();
  if (body.status === 'COMPLETED') row.completedAt = new Date();
  await sequelize.transaction(async (transaction) => {
    await row.save({ transaction });
    const asset = await Asset.findByPk(row.assetId, { transaction, lock: transaction.LOCK.UPDATE });
    if (body.status === 'IN_PROGRESS' && row.maintenanceType === 'CORRECTIVE' && ['IN_USE', 'ASSIGNED'].includes(asset.status)) {
      await changeStatus(asset, 'UNDER_REPAIR', actor, { reason: row.recordNumber, transaction, req, workflow: true });
    }
    if (body.status === 'COMPLETED' && asset.status === 'UNDER_REPAIR') {
      await changeStatus(asset, 'IN_USE', actor, { reason: 'Repair completed', remarks: row.recordNumber, transaction, req, workflow: true });
    }
    await audit({ userId: actor.id, action: 'MAINTENANCE_UPDATE', entityType: 'MaintenanceRecord', entityId: id, oldValues: before, newValues: row.toJSON(), req, transaction });
  });
  return MaintenanceRecord.findByPk(id);
}

async function maintenanceAnalytics() {
  const rows = await MaintenanceRecord.findAll({
    where: { status: 'COMPLETED' },
    include: [
      {
        model: Asset,
        attributes: ['id', 'name', 'assetTag', 'modelId', 'vendorId'],
        include: [
          { model: AssetModel, attributes: ['id', 'name', 'manufacturer'] },
          { model: Vendor, attributes: ['id', 'name'] },
        ],
      },
      { model: Vendor, attributes: ['id', 'name'] },
    ],
  });
  const durations = rows.filter((row) => row.startedAt && row.completedAt).map((row) => (new Date(row.completedAt) - new Date(row.startedAt)) / 3600000);
  const byAsset = {};
  const byModel = {};
  const byVendor = {};
  rows.forEach((row) => {
    const cost = Number(row.cost || 0);
    const key = row.assetId;
    byAsset[key] = byAsset[key] || { assetId: key, assetTag: row.Asset?.assetTag, name: row.Asset?.name, count: 0, cost: 0 };
    byAsset[key].count += 1;
    byAsset[key].cost = Math.round((byAsset[key].cost + cost) * 100) / 100;

    if (row.Asset?.modelId) {
      const mKey = row.Asset.modelId;
      byModel[mKey] = byModel[mKey] || {
        modelId: mKey,
        name: row.Asset.AssetModel?.name || 'Unknown model',
        manufacturer: row.Asset.AssetModel?.manufacturer || null,
        count: 0,
        cost: 0,
      };
      byModel[mKey].count += 1;
      byModel[mKey].cost = Math.round((byModel[mKey].cost + cost) * 100) / 100;
    }

    const vId = row.vendorId || row.Asset?.vendorId;
    if (vId) {
      const vName = row.Vendor?.name || row.Asset?.Vendor?.name || 'Unknown vendor';
      byVendor[vId] = byVendor[vId] || { vendorId: vId, name: vName, count: 0, cost: 0 };
      byVendor[vId].count += 1;
      byVendor[vId].cost = Math.round((byVendor[vId].cost + cost) * 100) / 100;
    }
  });
  const totalCost = rows.reduce((sum, row) => sum + Number(row.cost || 0), 0);
  return {
    repairCount: rows.length,
    repairCost: Math.round(totalCost * 100) / 100,
    averageRepairHours: durations.length ? Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 10) / 10 : 0,
    problematicAssets: Object.values(byAsset).sort((a, b) => b.count - a.count).slice(0, 10),
    problematicModels: Object.values(byModel).sort((a, b) => b.count - a.count).slice(0, 10),
    problematicVendors: Object.values(byVendor).sort((a, b) => b.count - a.count).slice(0, 10),
  };
}

async function listTickets(query, actor) {
  const where = {};
  if (!seesAllRecords(actor) && !actor.permissions.has('TICKET_MANAGE')) where.requesterId = actor.id;
  else if (roleName(actor) === 'DEPARTMENT_MANAGER') {
    const people = await User.findAll({ where: { departmentId: actor.departmentId }, attributes: ['id'] });
    where.requesterId = { [Op.in]: people.map((person) => person.id).concat(actor.id) };
  }
  if (roleName(actor) === 'EMPLOYEE') where.requesterId = actor.id;
  if (query.status) where.status = query.status;
  if (query.priority) where.priority = query.priority;
  const listed = buildListQuery(query, { searchable: ['ticketNumber', 'description'], sortable: ['createdAt', 'priority', 'status'], where });
  const result = await ServiceRequest.findAndCountAll({
    ...listed.options,
    include: [
      { model: User, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email'] },
      { model: User, as: 'technician', attributes: ['id', 'firstName', 'lastName'] },
      { model: Asset, attributes: ['id', 'assetTag', 'name'] },
    ],
    distinct: true,
  });
  return { rows: result.rows, meta: metaOf(result.count, listed.page, listed.limit) };
}

async function createTicket(body, actor, req) {
  if (body.assetId) {
    const asset = await Asset.findByPk(body.assetId);
    if (!asset) throw notFound('Asset not found');
  }
  const priority = body.priority || 'MEDIUM';
  const row = await sequelize.transaction(async (transaction) => {
    const ticket = await ServiceRequest.create({
      ticketNumber: await nextCode('ticket', 'TKT', transaction),
      requesterId: actor.id,
      assetId: body.assetId || null,
      category: body.category,
      priority,
      description: body.description,
      slaDueAt: new Date(Date.now() + (SLA_HOURS[priority] || 48) * 3600000),
      status: 'OPEN',
    }, { transaction });
    await audit({ userId: actor.id, action: 'TICKET_CREATE', entityType: 'ServiceRequest', entityId: ticket.id, newValues: { ticketNumber: ticket.ticketNumber }, req, transaction });
    return ticket;
  });
  await notifyRoles(['IT_TECHNICIAN', 'IT_ASSET_MANAGER'], {
    type: 'TICKET',
    title: 'New service request',
    message: `${row.ticketNumber} (${body.category})`,
    entityType: 'ServiceRequest',
    entityId: row.id,
  });
  return ServiceRequest.findByPk(row.id, {
    include: [
      { model: User, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email'] },
      { model: User, as: 'technician', attributes: ['id', 'firstName', 'lastName'] },
      { model: Asset, attributes: ['id', 'assetTag', 'name'] },
    ],
  });
}

async function transitionTicket(id, body, actor, req) {
  const ticket = await ServiceRequest.findByPk(id);
  if (!ticket) throw notFound('Ticket not found');
  if (roleName(actor) === 'EMPLOYEE' && ticket.requesterId !== actor.id) throw forbidden();
  if (roleName(actor) === 'EMPLOYEE' && !['CLOSED'].includes(body.status)) throw forbidden();
  const allowed = TICKET_TRANSITIONS[ticket.status] || [];
  if (!allowed.includes(body.status)) throw badRequest(`Cannot move a ticket from ${ticket.status} to ${body.status}`);
  const before = ticket.status;
  ticket.status = body.status;
  if (body.technicianId) ticket.technicianId = body.technicianId;
  if (body.resolution) ticket.resolution = body.resolution;
  if (body.pendingReason) ticket.pendingReason = body.pendingReason;
  if (body.status === 'ASSIGNED') ticket.assignedAt = new Date();
  if (body.status === 'RESOLVED') ticket.resolvedAt = new Date();
  if (body.status === 'CLOSED') ticket.closedAt = new Date();
  await ticket.save();
  await audit({
    userId: actor.id, action: 'TICKET_STATUS_CHANGE', entityType: 'ServiceRequest', entityId: id,
    oldValues: { status: before }, newValues: { status: body.status }, req,
  });
  const requester = await User.findByPk(ticket.requesterId);
  await notify({
    userId: ticket.requesterId,
    type: 'TICKET',
    title: `Ticket ${ticket.ticketNumber} updated`,
    message: `Status is now ${body.status}.`,
    entityType: 'ServiceRequest',
    entityId: ticket.id,
    email: requester?.email,
    sendEmail: true,
  });
  if (ticket.technicianId) {
    await notify({
      userId: ticket.technicianId,
      type: 'TICKET',
      title: `Ticket ${ticket.ticketNumber} assigned`,
      message: ticket.description,
      entityType: 'ServiceRequest',
      entityId: ticket.id,
    });
  }
  return ServiceRequest.findByPk(id, {
    include: [
      { model: User, as: 'requester', attributes: ['id', 'firstName', 'lastName', 'email'] },
      { model: User, as: 'technician', attributes: ['id', 'firstName', 'lastName'] },
      { model: Asset, attributes: ['id', 'assetTag', 'name'] },
    ],
  });
}

async function listRetirements(query) {
  const where = {};
  if (query.status) where.status = query.status;
  const listed = buildListQuery(query, { searchable: ['retirementNumber', 'reason'], sortable: ['createdAt', 'status'], where });
  const result = await AssetRetirement.findAndCountAll({
    ...listed.options,
    include: [
      { model: Asset, attributes: ['id', 'assetTag', 'name', 'status'] },
      { model: User, as: 'requestedBy', attributes: ['id', 'firstName', 'lastName'] },
      { model: User, as: 'approvedBy', attributes: ['id', 'firstName', 'lastName'] },
      { model: Vendor, as: 'disposalVendor', attributes: ['id', 'name'] },
    ],
    distinct: true,
  });
  return { rows: result.rows, meta: metaOf(result.count, listed.page, listed.limit) };
}

async function requestRetirement(body, actor, req) {
  const asset = await Asset.findByPk(body.assetId);
  if (!asset) throw notFound('Asset not found');
  if (['DISPOSED', 'RETIRED'].includes(asset.status)) throw badRequest('Asset is already retired or disposed');
  const row = await sequelize.transaction(async (transaction) => {
    const retirement = await AssetRetirement.create({
      retirementNumber: await nextCode('retirement', 'RET', transaction),
      assetId: asset.id,
      requestedById: actor.id,
      previousStatus: asset.status,
      reason: body.reason,
      retirementDate: body.retirementDate || null,
      status: 'REQUESTED',
      remarks: body.remarks || null,
    }, { transaction });
    await audit({ userId: actor.id, action: 'RETIREMENT_REQUEST', entityType: 'AssetRetirement', entityId: retirement.id, newValues: { assetId: asset.id }, req, transaction });
    return retirement;
  });
  await notifyRoles(['IT_ASSET_MANAGER', 'SUPER_ADMIN'], {
    type: 'RETIREMENT',
    title: 'Retirement requested',
    message: `${row.retirementNumber} is waiting for approval.`,
    entityType: 'AssetRetirement',
    entityId: row.id,
  });
  return AssetRetirement.findByPk(row.id, { include: [Asset] });
}

async function actOnRetirement(id, action, body, actor, req) {
  const row = await AssetRetirement.findByPk(id);
  if (!row) throw notFound('Retirement request not found');
  const asset = await Asset.findByPk(row.assetId);
  if (action === 'approve') {
    if (row.status !== 'REQUESTED') throw badRequest('Only requested retirements can be approved');
    if (row.requestedById === actor.id && roleName(actor) !== 'SUPER_ADMIN') throw forbidden('You cannot approve your own retirement request');
    await sequelize.transaction(async (transaction) => {
      const locked = await Asset.findByPk(asset.id, { transaction, lock: transaction.LOCK.UPDATE });
      row.status = 'APPROVED';
      row.approvedById = actor.id;
      row.retirementDate = row.retirementDate || new Date().toISOString().slice(0, 10);
      await row.save({ transaction });
      await changeStatus(locked, 'RETIRED', actor, { reason: body.reason || row.reason, remarks: row.retirementNumber, transaction, req, workflow: true });
    });
  } else if (action === 'reject') {
    if (row.status !== 'REQUESTED') throw badRequest('Only requested retirements can be rejected');
    row.status = 'REJECTED';
    row.remarks = body.remarks || row.remarks;
    await row.save();
  } else if (action === 'verify-wipe') {
    if (row.status !== 'APPROVED') throw badRequest('Approve the retirement before verifying data wipe');
    row.status = 'DATA_WIPED';
    row.dataWipeStatus = 'VERIFIED';
    row.dataWipeVerifiedById = actor.id;
    row.dataWipeVerifiedAt = new Date();
    row.remarks = body.remarks || row.remarks;
    await row.save();
  } else if (action === 'dispose') {
    if (row.status !== 'DATA_WIPED') throw badRequest('Data wipe must be verified before disposal');
    if (!body.disposalMethod || !body.certificateNumber) throw badRequest('Disposal method and certificate number are required');
    await sequelize.transaction(async (transaction) => {
      const locked = await Asset.findByPk(asset.id, { transaction, lock: transaction.LOCK.UPDATE });
      row.status = 'DISPOSED';
      row.disposalMethod = body.disposalMethod;
      row.disposalVendorId = body.disposalVendorId || null;
      row.certificateNumber = body.certificateNumber;
      row.disposedAt = new Date();
      row.remarks = body.remarks || row.remarks;
      await row.save({ transaction });
      locked.currentUserId = null;
      await changeStatus(locked, 'DISPOSED', actor, { reason: 'Disposed', remarks: row.certificateNumber, transaction, req, workflow: true });
    });
  } else {
    throw badRequest('Unknown retirement action');
  }
  await audit({ userId: actor.id, action: `RETIREMENT_${action.toUpperCase()}`, entityType: 'AssetRetirement', entityId: row.id, newValues: { status: row.status }, req });
  return AssetRetirement.findByPk(id, { include: [Asset] });
}

async function findDueMaintenance() {
  return MaintenanceRecord.findAll({
    where: {
      dueNotifiedAt: null,
      nextDueAt: { [Op.lte]: new Date(Date.now() + 7 * 86400000) },
      status: { [Op.notIn]: ['CANCELLED'] },
    },
    include: [{ model: Asset, attributes: ['assetTag', 'name'] }],
  });
}

async function scanDueMaintenance() {
  const due = await findDueMaintenance();
  for (const record of due) {
    record.dueNotifiedAt = new Date();
    await record.save();
    await notifyRoles(['IT_ASSET_MANAGER', 'IT_TECHNICIAN'], {
      type: 'MAINTENANCE_DUE',
      title: 'Maintenance due soon',
      message: `${record.recordNumber} for ${record.Asset?.assetTag || 'asset'} is due on ${new Date(record.nextDueAt).toISOString().slice(0, 10)}.`,
      entityType: 'MaintenanceRecord',
      entityId: record.id,
      sendEmail: true,
    });
  }
  return { scanned: due.length };
}

async function scanOverdueAssignments() {
  const overdue = await AssetAssignment.findAll({
    where: {
      status: 'ACTIVE',
      overdueNotifiedAt: null,
      expectedReturnAt: { [Op.lt]: new Date() },
    },
    include: [
      { model: Asset, attributes: ['id', 'assetTag', 'name'] },
      { model: User, as: 'assignee', attributes: ['id', 'email', 'firstName', 'lastName'] },
    ],
  });
  for (const assignment of overdue) {
    assignment.overdueNotifiedAt = new Date();
    await assignment.save();
    const msg = `${assignment.Asset?.assetTag || 'Asset'} (${assignment.Asset?.name || ''}) return was due on ${new Date(assignment.expectedReturnAt).toISOString().slice(0, 10)}.`;
    if (assignment.userId) {
      await notify({
        userId: assignment.userId,
        type: 'OVERDUE_ASSET',
        title: 'Assigned asset return overdue',
        message: msg,
        entityType: 'Asset',
        entityId: assignment.assetId,
        email: assignment.assignee?.email,
        sendEmail: Boolean(assignment.assignee?.email),
      });
    }
    await notifyRoles(['IT_ASSET_MANAGER'], {
      type: 'OVERDUE_ASSET',
      title: 'Overdue asset return',
      message: msg,
      entityType: 'Asset',
      entityId: assignment.assetId,
    });
  }
  return { scanned: overdue.length };
}

module.exports = {
  listMaintenance, createMaintenance, updateMaintenance, maintenanceAnalytics,
  listTickets, createTicket, transitionTicket,
  listRetirements, requestRetirement, actOnRetirement, findDueMaintenance,
  scanDueMaintenance, scanOverdueAssignments,
};
