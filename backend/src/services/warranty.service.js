const { Op } = require('sequelize');
const {
  sequelize, Warranty, WarrantyClaim, Asset, Vendor, User, Role,
} = require('../models');
const { audit } = require('./audit.service');
const { notify, notifyRoles } = require('./notification.service');
const { nextCode } = require('./sequence.service');
const { buildListQuery, metaOf, daysBetween } = require('../utils/query');
const { badRequest, notFound } = require('../utils/errors');
const { CLAIM_TRANSITIONS } = require('../constants');
const { assertVisible } = require('./asset.service');

function desiredWarrantyStatus(endDate, current) {
  if (current === 'CANCELLED' || current === 'CLAIM_IN_PROGRESS') return current;
  const days = daysBetween(new Date(), endDate);
  if (days < 0) return 'EXPIRED';
  if (days <= 90) return 'EXPIRING_SOON';
  return 'ACTIVE';
}

function alertBucket(endDate) {
  const days = daysBetween(new Date(), endDate);
  if (days < 0) return 0;
  if (days <= 7) return 7;
  if (days <= 30) return 30;
  if (days <= 60) return 60;
  if (days <= 90) return 90;
  return null;
}

const warrantyInclude = [
  { model: Asset, attributes: ['id', 'assetCode', 'assetTag', 'name', 'currentUserId', 'status'] },
  { model: Vendor, attributes: ['id', 'name', 'supportEmail', 'supportPhone'] },
];

async function list(query) {
  const where = {};
  if (query.status) where.status = query.status;
  if (query.assetId) where.assetId = query.assetId;
  const listed = buildListQuery(query, {
    searchable: ['warrantyNumber', 'contractNumber', 'supportContact'],
    sortable: ['endDate', 'startDate', 'createdAt', 'status'],
    where,
  });
  const result = await Warranty.findAndCountAll({ ...listed.options, include: warrantyInclude, distinct: true });
  return { rows: result.rows, meta: metaOf(result.count, listed.page, listed.limit) };
}

async function create(body, actor, req, transaction) {
  if (new Date(body.endDate) < new Date(body.startDate)) throw badRequest('Warranty end date must be after the start date');
  const asset = await Asset.findByPk(body.assetId, { transaction });
  if (!asset) throw notFound('Asset not found');
  const run = async (tx) => {
    const row = await Warranty.create({
      warrantyNumber: body.warrantyNumber || await nextCode('warranty', 'WRN', tx),
      assetId: body.assetId,
      vendorId: body.vendorId || asset.vendorId || null,
      type: body.type || 'MANUFACTURER',
      startDate: body.startDate,
      endDate: body.endDate,
      coverage: body.coverage || null,
      exclusions: body.exclusions || null,
      supportContact: body.supportContact || null,
      contractNumber: body.contractNumber || null,
      status: desiredWarrantyStatus(body.endDate, 'ACTIVE'),
      notes: body.notes || null,
      lastAlertBucket: null,
    }, { transaction: tx });
    await audit({ userId: actor.id, action: 'WARRANTY_CREATE', entityType: 'Warranty', entityId: row.id, newValues: row.toJSON(), req, transaction: tx });
    return row;
  };
  if (transaction) return run(transaction);
  return sequelize.transaction(run);
}

async function update(id, body, actor, req) {
  const row = await Warranty.findByPk(id);
  if (!row) throw notFound('Warranty not found');
  const before = row.toJSON();
  const fields = ['vendorId', 'type', 'startDate', 'endDate', 'coverage', 'exclusions', 'supportContact', 'contractNumber', 'notes', 'status'];
  fields.forEach((field) => {
    if (body[field] !== undefined) row[field] = body[field];
  });
  if (body.endDate && body.endDate !== before.endDate) row.lastAlertBucket = null;
  if (!body.status) row.status = desiredWarrantyStatus(row.endDate, row.status);
  await row.save();
  await audit({ userId: actor.id, action: 'WARRANTY_UPDATE', entityType: 'Warranty', entityId: id, oldValues: before, newValues: row.toJSON(), req });
  return row;
}

async function runExpiryScan() {
  const rows = await Warranty.findAll({
    where: { status: { [Op.notIn]: ['CANCELLED'] } },
    include: [{ model: Asset, attributes: ['id', 'assetTag', 'name', 'currentUserId'] }],
  });
  let alerts = 0;
  for (const row of rows) {
    const bucket = alertBucket(row.endDate);
    const nextStatus = desiredWarrantyStatus(row.endDate, row.status);
    const statusChanged = nextStatus !== row.status && row.status !== 'CLAIM_IN_PROGRESS';
    if (statusChanged && row.status !== 'CLAIM_IN_PROGRESS') row.status = nextStatus;
    if (bucket == null) {
      if (statusChanged) await row.save();
      continue;
    }
    if (row.lastAlertBucket === bucket) {
      if (statusChanged) await row.save();
      continue;
    }
    row.lastAlertBucket = bucket;
    await row.save();
    const label = bucket === 0 ? 'expired' : `expires in ${bucket} days or less`;
    const message = `Warranty ${row.warrantyNumber} for ${row.Asset?.assetTag || 'an asset'} ${label}.`;
    await notifyRoles(['SUPER_ADMIN', 'IT_ASSET_MANAGER'], {
      type: 'WARRANTY_EXPIRY',
      title: bucket === 0 ? 'Warranty expired' : 'Warranty expiring',
      message,
      entityType: 'Warranty',
      entityId: row.id,
      sendEmail: true,
    });
    if (row.Asset?.currentUserId) {
      const user = await User.findByPk(row.Asset.currentUserId);
      await notify({
        userId: row.Asset.currentUserId,
        type: 'WARRANTY_EXPIRY',
        title: bucket === 0 ? 'Warranty expired' : 'Warranty expiring',
        message,
        entityType: 'Warranty',
        entityId: row.id,
        email: user?.email,
        sendEmail: Boolean(user?.email),
      });
    }
    alerts += 1;
  }
  return { scanned: rows.length, alerts };
}

const claimInclude = [
  { model: Asset, attributes: ['id', 'assetCode', 'assetTag', 'name'] },
  { model: Warranty, attributes: ['id', 'warrantyNumber', 'status', 'endDate'] },
  { model: User, as: 'reporter', attributes: ['id', 'firstName', 'lastName'] },
  { model: User, as: 'technician', attributes: ['id', 'firstName', 'lastName'] },
  { model: Vendor, attributes: ['id', 'name'] },
];

async function listClaims(query) {
  const where = {};
  if (query.status) where.status = query.status;
  if (query.assetId) where.assetId = query.assetId;
  const listed = buildListQuery(query, { searchable: ['claimNumber', 'problem'], sortable: ['createdAt', 'status'], where });
  const result = await WarrantyClaim.findAndCountAll({ ...listed.options, include: claimInclude, distinct: true });
  return { rows: result.rows, meta: metaOf(result.count, listed.page, listed.limit) };
}

async function createClaim(body, actor, req) {
  const asset = await Asset.findByPk(body.assetId);
  await assertVisible(asset, actor);
  const warranty = await Warranty.findByPk(body.warrantyId);
  if (!warranty || warranty.assetId !== asset.id) throw badRequest('Warranty does not belong to this asset');
  if (['EXPIRED', 'CANCELLED'].includes(warranty.status)) throw badRequest('This warranty cannot accept a new claim');
  const claim = await sequelize.transaction(async (transaction) => {
    const row = await WarrantyClaim.create({
      claimNumber: await nextCode('claim', 'CLM', transaction),
      assetId: asset.id,
      warrantyId: warranty.id,
      problem: body.problem,
      reportedById: actor.id,
      technicianId: body.technicianId || null,
      vendorId: body.vendorId || warranty.vendorId,
      status: 'ISSUE_REPORTED',
    }, { transaction });
    if (warranty.status !== 'CLAIM_IN_PROGRESS') {
      warranty.status = 'CLAIM_IN_PROGRESS';
      await warranty.save({ transaction });
    }
    await audit({ userId: actor.id, action: 'CLAIM_CREATE', entityType: 'WarrantyClaim', entityId: row.id, newValues: { claimNumber: row.claimNumber }, req, transaction });
    return row;
  });
  await notifyRoles(['IT_ASSET_MANAGER', 'IT_TECHNICIAN'], {
    type: 'WARRANTY_CLAIM',
    title: 'Warranty claim opened',
    message: `${claim.claimNumber}: ${body.problem}`,
    entityType: 'WarrantyClaim',
    entityId: claim.id,
  });
  return WarrantyClaim.findByPk(claim.id, { include: claimInclude });
}

const claimTimestamps = {
  VERIFICATION: 'verifiedAt',
  CLAIM_SUBMITTED: 'submittedAt',
  VENDOR_RESPONSE: 'vendorRespondedAt',
  REPAIR_REPLACEMENT: 'resolvedAt',
  CLOSED: 'closedAt',
};

async function transitionClaim(id, body, actor, req) {
  const claim = await WarrantyClaim.findByPk(id, { include: [Warranty] });
  if (!claim) throw notFound('Claim not found');
  const allowed = CLAIM_TRANSITIONS[claim.status] || [];
  if (!allowed.includes(body.status)) throw badRequest(`Cannot move a claim from ${claim.status} to ${body.status}`);
  const before = claim.status;
  claim.status = body.status;
  if (body.resolution) claim.resolution = body.resolution;
  if (body.rejectionReason) claim.rejectionReason = body.rejectionReason;
  if (body.cost != null) claim.cost = body.cost;
  if (body.technicianId) claim.technicianId = body.technicianId;
  if (body.coveredByWarranty != null) claim.coveredByWarranty = body.coveredByWarranty;
  const stamp = claimTimestamps[body.status];
  if (stamp) claim[stamp] = new Date();
  await sequelize.transaction(async (transaction) => {
    await claim.save({ transaction });
    if (['CLOSED', 'REJECTED', 'NOT_ELIGIBLE'].includes(body.status) && claim.Warranty) {
      const warranty = claim.Warranty;
      const stillOpen = await WarrantyClaim.count({
        where: { warrantyId: warranty.id, status: { [Op.notIn]: ['CLOSED', 'REJECTED', 'NOT_ELIGIBLE'] } },
        transaction,
      });
      if (!stillOpen) {
        warranty.status = desiredWarrantyStatus(warranty.endDate, 'ACTIVE');
        await warranty.save({ transaction });
      }
    }
    await audit({
      userId: actor.id, action: 'CLAIM_STATUS_CHANGE', entityType: 'WarrantyClaim', entityId: claim.id,
      oldValues: { status: before }, newValues: { status: body.status }, req, transaction,
    });
  });
  return WarrantyClaim.findByPk(id, { include: claimInclude });
}

void Role;

module.exports = {
  list, create, update, runExpiryScan, listClaims, createClaim, transitionClaim, desiredWarrantyStatus,
};
