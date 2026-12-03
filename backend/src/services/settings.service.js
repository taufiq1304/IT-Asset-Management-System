const { Setting, sequelize } = require('../models');
const { audit } = require('./audit.service');
const { badRequest } = require('../utils/errors');

async function list() {
  const rows = await Setting.findAll({ order: [['key', 'ASC']] });
  const map = {};
  rows.forEach((row) => {
    try {
      map[row.key] = JSON.parse(row.value);
    } catch {
      map[row.key] = row.value;
    }
  });
  return { rows, settings: map };
}

async function update(payload, actor, req) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw badRequest('Settings payload must be an object');
  }
  const before = (await list()).settings;
  await sequelize.transaction(async (transaction) => {
    for (const [key, val] of Object.entries(payload)) {
      const cleanKey = String(key).trim().slice(0, 80);
      if (!cleanKey) continue;
      const serialized = typeof val === 'string' ? val : JSON.stringify(val);
      const existing = await Setting.findByPk(cleanKey, { transaction });
      if (existing) {
        existing.value = serialized;
        await existing.save({ transaction });
      } else {
        await Setting.create({ key: cleanKey, value: serialized }, { transaction });
      }
    }
    await audit({
      userId: actor.id,
      action: 'SETTINGS_UPDATE',
      entityType: 'Setting',
      oldValues: before,
      newValues: payload,
      req,
      transaction,
    });
  });
  return list();
}

module.exports = { list, update };
