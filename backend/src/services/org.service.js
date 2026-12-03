const { Department, Location, Team, User, AssetCategory, AssetModel, Vendor, VendorContract, sequelize } = require('../models');
const { audit, safe } = require('./audit.service');
const { buildListQuery, metaOf, pick } = require('../utils/query');
const { notFound, badRequest } = require('../utils/errors');
const { Op, fn, col } = require('sequelize');

function makeCrud({ model, entity, searchable, sortable, fields, include = [] }) {
  return {
    async list(query) {
      const listed = buildListQuery(query, { searchable, sortable });
      const result = await model.findAndCountAll({ ...listed.options, include, distinct: true });
      return { rows: result.rows, meta: metaOf(result.count, listed.page, listed.limit) };
    },
    async get(id) {
      const row = await model.findByPk(id, { include });
      if (!row) throw notFound(`${entity} not found`);
      return row;
    },
    async create(body, actor, req) {
      const row = await model.create(pick(body, fields));
      await audit({ userId: actor.id, action: `${entity.toUpperCase()}_CREATE`, entityType: entity, entityId: row.id, newValues: safe(row), req });
      return this.get(row.id);
    },
    async update(id, body, actor, req) {
      const row = await model.findByPk(id);
      if (!row) throw notFound(`${entity} not found`);
      const before = safe(row);
      const next = pick(body, fields);
      await row.update(next);
      await audit({ userId: actor.id, action: `${entity.toUpperCase()}_UPDATE`, entityType: entity, entityId: id, oldValues: before, newValues: next, req });
      return this.get(id);
    },
    async remove(id, actor, req) {
      const row = await model.findByPk(id);
      if (!row) throw notFound(`${entity} not found`);
      await row.destroy();
      await audit({ userId: actor.id, action: `${entity.toUpperCase()}_DELETE`, entityType: entity, entityId: id, oldValues: safe(row), req });
      return true;
    },
  };
}

const departments = makeCrud({
  model: Department,
  entity: 'Department',
  searchable: ['name', 'code'],
  sortable: ['name', 'code', 'createdAt'],
  fields: ['name', 'code', 'description', 'managerId', 'parentId'],
  include: [{ model: User, as: 'manager', attributes: ['id', 'firstName', 'lastName', 'email'] }],
});

const locations = makeCrud({
  model: Location,
  entity: 'Location',
  searchable: ['name', 'code', 'city'],
  sortable: ['name', 'code', 'city', 'createdAt'],
  fields: ['name', 'code', 'type', 'address', 'city', 'country'],
});

const teams = makeCrud({
  model: Team,
  entity: 'Team',
  searchable: ['name'],
  sortable: ['name', 'createdAt'],
  fields: ['name', 'description', 'departmentId', 'leadId'],
  include: [
    { model: Department, attributes: ['id', 'name', 'code'] },
    { model: User, as: 'lead', attributes: ['id', 'firstName', 'lastName'] },
  ],
});

const categories = makeCrud({
  model: AssetCategory,
  entity: 'Category',
  searchable: ['name', 'code'],
  sortable: ['name', 'code', 'createdAt'],
  fields: ['name', 'code', 'assetType', 'description', 'isCustom'],
});

const assetModels = makeCrud({
  model: AssetModel,
  entity: 'Model',
  searchable: ['name', 'manufacturer', 'modelNumber'],
  sortable: ['name', 'manufacturer', 'createdAt'],
  fields: ['name', 'manufacturer', 'modelNumber', 'categoryId', 'specifications'],
  include: [{ model: AssetCategory, attributes: ['id', 'name', 'code'] }],
});

const vendors = makeCrud({
  model: Vendor,
  entity: 'Vendor',
  searchable: ['name', 'code', 'email'],
  sortable: ['name', 'code', 'createdAt', 'rating'],
  fields: ['name', 'code', 'email', 'phone', 'address', 'website', 'contactName', 'supportEmail', 'supportPhone', 'rating', 'notes'],
});

async function performance(vendorId) {
  const vendor = await Vendor.findByPk(vendorId);
  if (!vendor) throw notFound('Vendor not found');
  const { WarrantyClaim, MaintenanceRecord, PurchaseOrder, Asset } = require('../models');
  const [claims, repairs, orders, assets] = await Promise.all([
    WarrantyClaim.findAll({ where: { vendorId }, attributes: ['status', 'cost', 'reportedAt', 'closedAt'] }),
    MaintenanceRecord.findAll({ where: { vendorId }, attributes: ['cost', 'startedAt', 'completedAt', 'status'] }),
    PurchaseOrder.findAll({ where: { vendorId }, attributes: ['total', 'status'] }),
    Asset.count({ where: { vendorId } }),
  ]);
  const closed = claims.filter((item) => item.closedAt && item.reportedAt);
  const avgResolutionDays = closed.length
    ? closed.reduce((sum, item) => sum + (new Date(item.closedAt) - new Date(item.reportedAt)) / 86400000, 0) / closed.length
    : 0;
  return {
    vendor,
    assets,
    claims: claims.length,
    approvedClaims: claims.filter((item) => ['APPROVED', 'REPAIR_REPLACEMENT', 'RETURNED', 'CLOSED'].includes(item.status)).length,
    rejectedClaims: claims.filter((item) => item.status === 'REJECTED').length,
    claimCost: claims.reduce((sum, item) => sum + Number(item.cost || 0), 0),
    avgResolutionDays: Math.round(avgResolutionDays * 10) / 10,
    repairCost: repairs.reduce((sum, item) => sum + Number(item.cost || 0), 0),
    purchaseTotal: orders.reduce((sum, item) => sum + Number(item.total || 0), 0),
  };
}

async function listContracts(vendorId) {
  await vendors.get(vendorId);
  return VendorContract.findAll({ where: { vendorId }, order: [['endDate', 'DESC']] });
}

async function addContract(vendorId, body, actor, req) {
  await vendors.get(vendorId);
  const row = await VendorContract.create({ ...pick(body, ['title', 'contractNumber', 'startDate', 'endDate', 'value', 'terms']), vendorId });
  await audit({ userId: actor.id, action: 'VENDOR_CONTRACT_CREATE', entityType: 'VendorContract', entityId: row.id, newValues: safe(row), req });
  return row;
}

async function categoryInUse(id) {
  const count = await AssetModel.count({ where: { categoryId: id } });
  if (count) throw badRequest('Category still has models');
}

void sequelize;
void fn;
void col;
void Op;

module.exports = {
  departments, locations, teams, categories, assetModels, vendors, performance, listContracts, addContract, categoryInUse,
};
