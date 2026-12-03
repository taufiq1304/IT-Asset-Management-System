const models = require('../models');

async function nextCode(name, prefix, transaction) {
  const lock = transaction?.LOCK?.UPDATE;
  const row = await models.Sequence.findByPk(name, { transaction, lock });
  if (!row) {
    const error = new Error(`Sequence ${name} is not initialized`);
    error.status = 500;
    error.errorCode = 'INTERNAL_ERROR';
    throw error;
  }
  row.current += 1;
  await row.save({ transaction });
  return `${prefix}-${String(row.current).padStart(6, '0')}`;
}

module.exports = { nextCode };
