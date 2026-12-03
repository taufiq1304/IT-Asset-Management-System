const { Op } = require('sequelize');
const { AuditLog, User } = require('../models');
const { SENSITIVE_FIELDS } = require('../constants');
const { buildListQuery, metaOf } = require('../utils/query');

function safe(value) {
  if (value == null) return null;
  const source = typeof value.toJSON === 'function' ? value.toJSON() : { ...value };
  SENSITIVE_FIELDS.forEach((field) => delete source[field]);
  delete source.passwordHash;
  return source;
}

async function audit({
  userId = null, action, entityType, entityId = null, oldValues = null, newValues = null, req = null, transaction = null,
}) {
  return AuditLog.create({
    userId,
    action,
    entityType,
    entityId: entityId == null ? null : String(entityId),
    oldValues: safe(oldValues),
    newValues: safe(newValues),
    ipAddress: req?.ip || null,
    userAgent: req?.get?.('user-agent')?.slice(0, 255) || null,
  }, { transaction });
}

async function listLogs(query = {}) {
  const where = {};
  if (query.action) where.action = query.action;
  if (query.entityType) where.entityType = query.entityType;
  if (query.entityId) where.entityId = String(query.entityId);
  if (query.userId) where.userId = query.userId;
  if (query.fromDate || query.toDate) {
    where.createdAt = {};
    if (query.fromDate) where.createdAt[Op.gte] = new Date(query.fromDate);
    if (query.toDate) where.createdAt[Op.lte] = new Date(`${String(query.toDate).slice(0, 10)}T23:59:59.999Z`);
  }
  const listed = buildListQuery(query, {
    searchable: ['action', 'entityType', 'entityId', 'ipAddress'],
    sortable: ['createdAt', 'action', 'entityType'],
    where,
  });
  const result = await AuditLog.findAndCountAll({
    ...listed.options,
    include: [{ model: User, attributes: ['id', 'firstName', 'lastName', 'email', 'employeeCode'] }],
    distinct: true,
  });
  return { rows: result.rows, meta: metaOf(result.count, listed.page, listed.limit) };
}

module.exports = { audit, safe, listLogs };
