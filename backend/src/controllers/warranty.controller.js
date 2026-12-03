const warrantyService = require('../services/warranty.service');
const { asyncHandler, ok, created } = require('../utils/respond');

const list = asyncHandler(async (req, res) => {
  const result = await warrantyService.list(req.query);
  return ok(res, 'Warranties retrieved', result.rows, result.meta);
});

const get = asyncHandler(async (req, res) => {
  const row = await warrantyService.get(req.params.id);
  return ok(res, 'Warranty retrieved', row);
});

const create = asyncHandler(async (req, res) => {
  const row = await warrantyService.create(req.body, req.user, req);
  return created(res, 'Warranty registered successfully', row);
});

const update = asyncHandler(async (req, res) => {
  const row = await warrantyService.update(req.params.id, req.body, req.user, req);
  return ok(res, 'Warranty updated successfully', row);
});

const scanExpiry = asyncHandler(async (req, res) => {
  const result = await warrantyService.runExpiryScan();
  return ok(res, 'Warranty expiry scan completed', result);
});

const listClaims = asyncHandler(async (req, res) => {
  const result = await warrantyService.listClaims(req.query);
  return ok(res, 'Warranty claims retrieved', result.rows, result.meta);
});

const getClaim = asyncHandler(async (req, res) => {
  const row = await warrantyService.getClaim(req.params.id);
  return ok(res, 'Warranty claim retrieved', row);
});

const createClaim = asyncHandler(async (req, res) => {
  const row = await warrantyService.createClaim(req.body, req.user, req);
  return created(res, 'Warranty claim submitted', row);
});

const transitionClaim = asyncHandler(async (req, res) => {
  const row = await warrantyService.transitionClaim(req.params.id, req.body, req.user, req);
  return ok(res, 'Warranty claim updated', row);
});

module.exports = {
  list, get, create, update, scanExpiry, listClaims, getClaim, createClaim, transitionClaim,
};
