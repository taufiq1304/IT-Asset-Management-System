const operationsService = require('../services/operations.service');
const { asyncHandler, ok, created } = require('../utils/respond');

const listMaintenance = asyncHandler(async (req, res) => {
  const result = await operationsService.listMaintenance(req.query);
  return ok(res, 'Maintenance records retrieved', result.rows, result.meta);
});

const createMaintenance = asyncHandler(async (req, res) => {
  const row = await operationsService.createMaintenance(req.body, req.user, req);
  return created(res, 'Maintenance record created', row);
});

const updateMaintenance = asyncHandler(async (req, res) => {
  const row = await operationsService.updateMaintenance(req.params.id, req.body, req.user, req);
  return ok(res, 'Maintenance record updated', row);
});

const maintenanceAnalytics = asyncHandler(async (req, res) => {
  const data = await operationsService.maintenanceAnalytics();
  return ok(res, 'Maintenance analytics retrieved', data);
});

const listTickets = asyncHandler(async (req, res) => {
  const result = await operationsService.listTickets(req.query, req.user);
  return ok(res, 'Service requests retrieved', result.rows, result.meta);
});

const createTicket = asyncHandler(async (req, res) => {
  const row = await operationsService.createTicket(req.body, req.user, req);
  return created(res, 'Service request submitted', row);
});

const transitionTicket = asyncHandler(async (req, res) => {
  const row = await operationsService.transitionTicket(req.params.id, req.body, req.user, req);
  return ok(res, 'Service request updated', row);
});

const listRetirements = asyncHandler(async (req, res) => {
  const result = await operationsService.listRetirements(req.query);
  return ok(res, 'Retirement requests retrieved', result.rows, result.meta);
});

const requestRetirement = asyncHandler(async (req, res) => {
  const row = await operationsService.requestRetirement(req.body, req.user, req);
  return created(res, 'Retirement request created', row);
});

const actOnRetirement = (action) => asyncHandler(async (req, res) => {
  const row = await operationsService.actOnRetirement(req.params.id, action, req.body, req.user, req);
  return ok(res, `Retirement ${action} completed`, row);
});

module.exports = {
  listMaintenance,
  createMaintenance,
  updateMaintenance,
  maintenanceAnalytics,
  listTickets,
  createTicket,
  transitionTicket,
  listRetirements,
  requestRetirement,
  actOnRetirement,
};
