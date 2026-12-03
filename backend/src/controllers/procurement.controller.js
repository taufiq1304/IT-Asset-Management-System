const procurementService = require('../services/procurement.service');
const { asyncHandler, ok, created } = require('../utils/respond');

const listRequests = asyncHandler(async (req, res) => {
  const result = await procurementService.listRequests(req.query);
  return ok(res, 'Purchase requests retrieved', result.rows, result.meta);
});

const getRequest = asyncHandler(async (req, res) => {
  const row = await procurementService.getRequest(req.params.id);
  return ok(res, 'Purchase request retrieved', row);
});

const createRequest = asyncHandler(async (req, res) => {
  const row = await procurementService.createRequest(req.body, req.user, req);
  return created(res, 'Purchase request created', row);
});

const submitRequest = asyncHandler(async (req, res) => {
  const row = await procurementService.submitRequest(req.params.id, req.user, req);
  return ok(res, 'Purchase request submitted', row);
});

const managerApprove = asyncHandler(async (req, res) => {
  const row = await procurementService.managerApprove(req.params.id, req.user, req);
  return ok(res, 'Manager approval recorded', row);
});

const procurementApprove = asyncHandler(async (req, res) => {
  const row = await procurementService.procurementApprove(req.params.id, req.user, req);
  return ok(res, 'Procurement approval recorded', row);
});

const rejectRequest = asyncHandler(async (req, res) => {
  const row = await procurementService.rejectRequest(req.params.id, req.body, req.user, req);
  return ok(res, 'Purchase request rejected', row);
});

const listOrders = asyncHandler(async (req, res) => {
  const result = await procurementService.listOrders(req.query);
  return ok(res, 'Purchase orders retrieved', result.rows, result.meta);
});

const createOrder = asyncHandler(async (req, res) => {
  const row = await procurementService.createOrder(req.body, req.user, req);
  return created(res, 'Purchase order created', row);
});

const issueOrder = asyncHandler(async (req, res) => {
  const row = await procurementService.issueOrder(req.params.id, req.user, req);
  return ok(res, 'Purchase order issued', row);
});

const receiveOrder = asyncHandler(async (req, res) => {
  const data = await procurementService.receiveOrder(req.params.id, req.body, req.user, req);
  return ok(res, 'Goods received and assets registered', data);
});

module.exports = {
  listRequests,
  getRequest,
  createRequest,
  submitRequest,
  managerApprove,
  procurementApprove,
  rejectRequest,
  listOrders,
  createOrder,
  issueOrder,
  receiveOrder,
};
