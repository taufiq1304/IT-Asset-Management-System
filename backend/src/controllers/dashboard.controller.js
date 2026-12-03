const dashboardService = require('../services/dashboard.service');
const { asyncHandler, ok } = require('../utils/respond');

const get = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDashboard(req.user, req.query);
  return ok(res, 'Dashboard retrieved', data);
});

module.exports = { get };
