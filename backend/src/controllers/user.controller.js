const userService = require('../services/user.service');
const { asyncHandler, ok, created } = require('../utils/respond');

const list = asyncHandler(async (req, res) => {
  const result = await userService.list(req.query, req.user);
  return ok(res, 'Users retrieved', result.rows, result.meta);
});

const get = asyncHandler(async (req, res) => {
  const row = await userService.get(req.params.id, req.user);
  return ok(res, 'User retrieved', row);
});

const create = asyncHandler(async (req, res) => {
  const row = await userService.create(req.body, req.user, req);
  return created(res, 'User created successfully', row);
});

const update = asyncHandler(async (req, res) => {
  const row = await userService.update(req.params.id, req.body, req.user, req);
  return ok(res, 'User updated successfully', row);
});

const setStatus = asyncHandler(async (req, res) => {
  const row = await userService.setStatus(req.params.id, req.body.status, req.user, req);
  return ok(res, 'User status updated', row);
});

const remove = asyncHandler(async (req, res) => {
  await userService.remove(req.params.id, req.user, req);
  return ok(res, 'User deleted successfully');
});

const assetHistory = asyncHandler(async (req, res) => {
  const data = await userService.assetHistory(req.params.id, req.user);
  return ok(res, 'User asset history retrieved', data);
});

const listRoles = asyncHandler(async (req, res) => {
  const data = await userService.roles();
  return ok(res, 'Roles retrieved', data);
});

const listPermissions = asyncHandler(async (req, res) => {
  const data = await userService.permissions();
  return ok(res, 'Permissions retrieved', data);
});

const updateRolePermissions = asyncHandler(async (req, res) => {
  const data = await userService.updateRolePermissions(req.params.id, req.body.permissionIds, req.user, req);
  return ok(res, 'Role permissions updated', data);
});

module.exports = {
  list, get, create, update, setStatus, remove, assetHistory, listRoles, listPermissions, updateRolePermissions,
};
