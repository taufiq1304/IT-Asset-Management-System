const { Op } = require('sequelize');
const { Notification, User, Role } = require('../models');
const { sendMail } = require('./mailer');
const { buildListQuery, metaOf } = require('../utils/query');
const { notFound } = require('../utils/errors');

async function notify({
  userId, type, title, message, entityType = null, entityId = null, email = null, transaction = null, sendEmail = false,
}) {
  if (!userId) return null;
  const row = await Notification.create({
    userId, type, title, message, entityType, entityId: entityId == null ? null : String(entityId),
  }, { transaction });
  if (sendEmail && email) {
    await sendMail({ to: email, subject: title, text: message });
  }
  return row;
}

async function notifyRoles(roleNames, payload) {
  const users = await User.findAll({
    include: [{ model: Role, where: { name: roleNames }, attributes: ['id', 'name'] }],
  });
  await Promise.all(users.map((user) => notify({
    ...payload,
    userId: user.id,
    email: user.email,
  })));
  return users.length;
}

async function listForUser(userId, query = {}) {
  const where = { userId };
  if (query.unreadOnly === 'true') where.readAt = { [Op.is]: null };
  if (query.type) where.type = query.type;
  const listed = buildListQuery(query, {
    searchable: ['title', 'message'],
    sortable: ['createdAt', 'readAt'],
    where,
  });
  const [result, unread] = await Promise.all([
    Notification.findAndCountAll(listed.options),
    Notification.count({ where: { userId, readAt: { [Op.is]: null } } }),
  ]);
  return { rows: result.rows, meta: { ...metaOf(result.count, listed.page, listed.limit), unread } };
}

async function markRead(id, userId) {
  const row = await Notification.findOne({ where: { id, userId } });
  if (!row) throw notFound('Notification not found');
  if (!row.readAt) {
    row.readAt = new Date();
    await row.save();
  }
  return row;
}

async function markAllRead(userId) {
  const [updated] = await Notification.update(
    { readAt: new Date() },
    { where: { userId, readAt: { [Op.is]: null } } },
  );
  return { updated };
}

module.exports = { notify, notifyRoles, listForUser, markRead, markAllRead };
