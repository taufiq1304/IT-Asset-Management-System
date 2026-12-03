const auditService = require('../services/audit.service');
const { asyncHandler, ok } = require('../utils/respond');

const list = asyncHandler(async (req, res) => {
  const result = await auditService.listLogs(req.query);
  return ok(res, 'Audit logs retrieved', result.rows, result.meta);
});

module.exports = { list };
