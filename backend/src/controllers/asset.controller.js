const assetService = require('../services/asset.service');
const { asyncHandler, ok, created } = require('../utils/respond');

const list = asyncHandler(async (req, res) => {
  const result = await assetService.list(req.query, req.user);
  return ok(res, 'Assets retrieved', result.rows, result.meta);
});

const get = asyncHandler(async (req, res) => {
  const row = await assetService.get(req.params.id, req.user);
  return ok(res, 'Asset retrieved', row);
});

const create = asyncHandler(async (req, res) => {
  const asset = await assetService.create(req.body, req.user, req);
  const full = await assetService.get(asset.id, req.user);
  return created(res, 'Asset created successfully', full);
});

const update = asyncHandler(async (req, res) => {
  const row = await assetService.update(req.params.id, req.body, req.user, req);
  return ok(res, 'Asset updated successfully', row);
});

const remove = asyncHandler(async (req, res) => {
  await assetService.remove(req.params.id, req.user, req);
  return ok(res, 'Asset deleted successfully');
});

const assign = asyncHandler(async (req, res) => {
  const row = await assetService.assign(req.params.id, req.body, req.user, req);
  return ok(res, 'Asset assigned successfully', row);
});

const returnAsset = asyncHandler(async (req, res) => {
  const row = await assetService.returnAsset(req.params.id, req.body, req.user, req);
  return ok(res, 'Asset returned successfully', row);
});

const acknowledge = asyncHandler(async (req, res) => {
  const row = await assetService.acknowledge(req.params.id, req.user, req);
  return ok(res, 'Asset receipt acknowledged', row);
});

const updateStatus = asyncHandler(async (req, res) => {
  const row = await assetService.updateStatus(req.params.id, req.body, req.user, req);
  return ok(res, 'Asset status updated', row);
});

const history = asyncHandler(async (req, res) => {
  const data = await assetService.history(req.params.id, req.user);
  return ok(res, 'Asset lifecycle history retrieved', data);
});

const qrPng = asyncHandler(async (req, res) => {
  const buf = await assetService.qrPng(req.params.id, req.user);
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'private, max-age=300');
  return res.send(buf);
});

const scan = asyncHandler(async (req, res) => {
  const row = await assetService.scan(req.params.token, req.user);
  return ok(res, 'Asset scanned successfully', row);
});

const listAssignments = asyncHandler(async (req, res) => {
  const result = await assetService.listAssignments(req.query, req.user);
  return ok(res, 'Assignments retrieved', result.rows, result.meta);
});

const listTransfers = asyncHandler(async (req, res) => {
  const result = await assetService.listTransfers(req.query);
  return ok(res, 'Transfers retrieved', result.rows, result.meta);
});

const requestTransfer = asyncHandler(async (req, res) => {
  const row = await assetService.requestTransfer(req.body, req.user, req);
  return created(res, 'Transfer requested successfully', row);
});

const transitionTransfer = (action) => asyncHandler(async (req, res) => {
  const row = await assetService.transitionTransfer(req.params.id, action, req.user, req, req.body);
  return ok(res, `Transfer ${action} completed`, row);
});

module.exports = {
  list, get, create, update, remove, assign, returnAsset, acknowledge, updateStatus, history,
  qrPng, scan, listAssignments, listTransfers, requestTransfer, transitionTransfer,
};
