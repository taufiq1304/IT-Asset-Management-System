const settingsService = require('../services/settings.service');
const scheduler = require('../services/scheduler');
const { asyncHandler, ok } = require('../utils/respond');

const list = asyncHandler(async (req, res) => {
  const data = await settingsService.list();
  return ok(res, 'Settings retrieved', data);
});

const update = asyncHandler(async (req, res) => {
  const data = await settingsService.update(req.body, req.user, req);
  return ok(res, 'Settings updated', data);
});

const runScans = asyncHandler(async (req, res) => {
  const data = await scheduler.runAllScans();
  return ok(res, 'Scheduled scans executed', data);
});

module.exports = { list, update, runScans };
