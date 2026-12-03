const notificationService = require('../services/notification.service');
const { asyncHandler, ok } = require('../utils/respond');

const list = asyncHandler(async (req, res) => {
  const result = await notificationService.listForUser(req.user.id, req.query);
  return ok(res, 'Notifications retrieved', result.rows, result.meta);
});

const markRead = asyncHandler(async (req, res) => {
  const row = await notificationService.markRead(req.params.id, req.user.id);
  return ok(res, 'Notification marked as read', row);
});

const markAllRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markAllRead(req.user.id);
  return ok(res, 'All notifications marked as read', data);
});

module.exports = { list, markRead, markAllRead };
