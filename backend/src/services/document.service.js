const fs = require('fs');
const { Document, User } = require('../models');
const { audit } = require('./audit.service');
const { resolveStoredFile } = require('../middleware/upload');
const { badRequest, notFound } = require('../utils/errors');

const ALLOWED_ENTITY_TYPES = new Set([
  'Asset', 'Warranty', 'WarrantyClaim', 'PurchaseOrder', 'AssetRetirement', 'VendorContract', 'MaintenanceRecord',
]);

async function list({ entityType, entityId }) {
  const where = {};
  if (entityType) where.entityType = entityType;
  if (entityId) where.entityId = String(entityId);
  return Document.findAll({
    where,
    include: [{ model: User, as: 'uploadedBy', attributes: ['id', 'firstName', 'lastName', 'email'] }],
    order: [['createdAt', 'DESC']],
  });
}

async function attach({ entityType, entityId, file, actor, req }) {
  if (!file) throw badRequest('File is required');
  if (!ALLOWED_ENTITY_TYPES.has(entityType)) throw badRequest('Invalid entity type for document');
  if (!entityId) throw badRequest('Entity ID is required');
  const row = await Document.create({
    entityType,
    entityId: String(entityId),
    fileName: file.filename,
    originalName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
    uploadedById: actor.id,
  });
  await audit({
    userId: actor.id,
    action: 'DOCUMENT_UPLOAD',
    entityType: 'Document',
    entityId: row.id,
    newValues: { entityType, entityId, originalName: row.originalName, size: row.size },
    req,
  });
  return Document.findByPk(row.id, {
    include: [{ model: User, as: 'uploadedBy', attributes: ['id', 'firstName', 'lastName', 'email'] }],
  });
}

async function getForDownload(id) {
  const row = await Document.findByPk(id);
  if (!row) throw notFound('Document not found');
  const filePath = resolveStoredFile(row.fileName);
  if (!fs.existsSync(filePath)) throw notFound('Stored file is missing');
  return { row, filePath };
}

async function remove(id, actor, req) {
  const row = await Document.findByPk(id);
  if (!row) throw notFound('Document not found');
  await row.destroy();
  await audit({
    userId: actor.id,
    action: 'DOCUMENT_DELETE',
    entityType: 'Document',
    entityId: id,
    oldValues: { entityType: row.entityType, entityId: row.entityId, originalName: row.originalName },
    req,
  });
  return true;
}

module.exports = { list, attach, getForDownload, remove };
