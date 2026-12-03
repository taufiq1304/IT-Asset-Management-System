const { Op } = require('sequelize');

function escapeLike(value) {
  return String(value).replace(/[\\%_]/g, '\\$&');
}

function pageParams(query) {
  const page = Math.max(1, parseInt(query.page || '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit || '20', 10) || 20));
  return { page, limit, offset: (page - 1) * limit };
}

function buildListQuery(query, { searchable = [], sortable = [], defaultSort = 'createdAt', where = {} } = {}) {
  const { page, limit, offset } = pageParams(query);
  const sortBy = sortable.includes(query.sortBy) ? query.sortBy : defaultSort;
  const sortDir = String(query.sortDir || 'desc').toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  const search = String(query.search || '').trim();
  const nextWhere = { ...where };
  if (search && searchable.length) {
    const term = `%${escapeLike(search)}%`;
    nextWhere[Op.or] = searchable.map((field) => ({ [field]: { [Op.like]: term } }));
  }
  return {
    page,
    limit,
    options: { where: nextWhere, limit, offset, order: [[sortBy, sortDir]] },
    sortBy,
    sortDir,
  };
}

function metaOf(count, page, limit) {
  return { page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) };
}

function pick(source, fields) {
  const out = {};
  fields.forEach((field) => {
    if (source[field] !== undefined) out[field] = source[field];
  });
  return out;
}

function stripSensitive(value) {
  if (!value || typeof value !== 'object') return value;
  const source = typeof value.toJSON === 'function' ? value.toJSON() : { ...value };
  ['password', 'passwordHash', 'tokenHash', 'licenseKey'].forEach((key) => delete source[key]);
  return source;
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function daysBetween(from, to) {
  const ms = new Date(to).setHours(0, 0, 0, 0) - new Date(from).setHours(0, 0, 0, 0);
  return Math.ceil(ms / 86400000);
}

function money(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

module.exports = {
  escapeLike, pageParams, buildListQuery, metaOf, pick, stripSensitive, addDays, daysBetween, money,
};
