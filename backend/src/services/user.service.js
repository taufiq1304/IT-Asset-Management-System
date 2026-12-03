const { Op } = require('sequelize');
const {
  User, Role, Permission, Department, Location, Team, Asset, AssetAssignment, sequelize,
} = require('../models');
const { audit, safe } = require('./audit.service');
const { notify } = require('./notification.service');
const { revokeAll } = require('./auth.service');
const { nextCode } = require('./sequence.service');
const { hashPassword, passwordIssues, randomToken } = require('../utils/crypto');
const { buildListQuery, metaOf, pick } = require('../utils/query');
const { badRequest, notFound, forbidden, conflict } = require('../utils/errors');
const { seesAllRecords, roleName } = require('../utils/access');

const userInclude = [
  { model: Role, attributes: ['id', 'name', 'description'] },
  { model: Department, attributes: ['id', 'name', 'code'] },
  { model: Location, attributes: ['id', 'name', 'code'] },
  { model: Team, attributes: ['id', 'name'] },
];

function present(user) {
  const json = safe(user);
  json.role = json.Role || null;
  delete json.Role;
  return json;
}

function scope(actor, where) {
  if (seesAllRecords(actor) || roleName(actor) === 'SUPER_ADMIN') return where;
  if (roleName(actor) === 'DEPARTMENT_MANAGER') return { ...where, departmentId: actor.departmentId };
  return { ...where, id: actor.id };
}

async function list(query, actor) {
  const listed = buildListQuery(query, {
    searchable: ['firstName', 'lastName', 'email', 'employeeCode'],
    sortable: ['firstName', 'lastName', 'email', 'createdAt', 'status'],
    where: scope(actor, {}),
  });
  if (query.status) listed.options.where.status = query.status;
  if (query.departmentId && seesAllRecords(actor)) listed.options.where.departmentId = query.departmentId;
  if (query.roleId && seesAllRecords(actor)) listed.options.where.roleId = query.roleId;
  const result = await User.findAndCountAll({ ...listed.options, include: userInclude, distinct: true });
  return { rows: result.rows.map(present), meta: metaOf(result.count, listed.page, listed.limit) };
}

async function get(id, actor) {
  const user = await User.findOne({ where: scope(actor, { id }), include: userInclude });
  if (!user) throw notFound('User not found');
  return present(user);
}

async function create(body, actor, req) {
  const role = await Role.findByPk(body.roleId);
  if (!role) throw badRequest('Role is required');
  if (role.name === 'SUPER_ADMIN' && roleName(actor) !== 'SUPER_ADMIN') throw forbidden();
  const email = String(body.email).toLowerCase();
  const existing = await User.unscoped().findOne({ where: { email } });
  if (existing) throw conflict('A user with this email already exists');
  const temporary = body.password || `Aa1!${randomToken(6)}`;
  const issues = passwordIssues(temporary);
  if (issues.length) throw badRequest('Password does not meet the policy', issues.map((message) => ({ field: 'password', message })));
  const user = await sequelize.transaction(async (transaction) => {
    const employeeCode = body.employeeCode || await nextCode('employee', 'EMP', transaction);
    return User.create({
      employeeCode,
      firstName: body.firstName,
      lastName: body.lastName,
      email,
      passwordHash: await hashPassword(temporary),
      phone: body.phone || null,
      roleId: role.id,
      departmentId: body.departmentId || null,
      locationId: body.locationId || null,
      teamId: body.teamId || null,
      managerId: body.managerId || null,
      status: body.status || 'ACTIVE',
      mustChangePassword: !body.password,
    }, { transaction });
  });
  await audit({
    userId: actor.id, action: 'USER_CREATE', entityType: 'User', entityId: user.id, newValues: present(user), req,
  });
  await notify({
    userId: user.id,
    type: 'ACCOUNT',
    title: 'Your account is ready',
    message: 'An administrator created your IT Asset Management account.',
    email: user.email,
    sendEmail: true,
  });
  return get(user.id, actor);
}

async function update(id, body, actor, req) {
  const user = await User.unscoped().findByPk(id, { include: [Role] });
  if (!user) throw notFound('User not found');
  if (!seesAllRecords(actor) && roleName(actor) === 'DEPARTMENT_MANAGER' && user.departmentId !== actor.departmentId) {
    throw forbidden();
  }
  if (user.Role?.name === 'SUPER_ADMIN' && roleName(actor) !== 'SUPER_ADMIN') throw forbidden();
  const before = present(user);
  const fields = pick(body, ['firstName', 'lastName', 'phone', 'departmentId', 'locationId', 'teamId', 'managerId', 'status']);
  if (body.email) fields.email = String(body.email).toLowerCase();
  let sessionReset = false;
  if (body.roleId && body.roleId !== user.roleId) {
    const role = await Role.findByPk(body.roleId);
    if (!role) throw badRequest('Role not found');
    if (role.name === 'SUPER_ADMIN' && roleName(actor) !== 'SUPER_ADMIN') throw forbidden();
    fields.roleId = role.id;
    user.tokenVersion += 1;
    sessionReset = true;
  }
  if (body.status && body.status !== user.status) {
    user.tokenVersion += 1;
    sessionReset = true;
  }
  Object.assign(user, fields);
  await sequelize.transaction(async (transaction) => {
    await user.save({ transaction });
    if (sessionReset) await revokeAll(user.id, transaction);
    await audit({
      userId: actor.id, action: 'USER_UPDATE', entityType: 'User', entityId: user.id,
      oldValues: before, newValues: fields, req, transaction,
    });
  });
  return get(id, actor);
}

async function setStatus(id, status, actor, req) {
  if (id === actor.id && status !== 'ACTIVE') throw badRequest('You cannot deactivate your own account');
  const user = await User.unscoped().findByPk(id);
  if (!user) throw notFound('User not found');
  const before = user.status;
  user.status = status;
  user.tokenVersion += 1;
  if (status === 'ACTIVE') {
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
  }
  await sequelize.transaction(async (transaction) => {
    await user.save({ transaction });
    await revokeAll(user.id, transaction);
    await audit({
      userId: actor.id,
      action: status === 'ACTIVE' ? 'USER_ACTIVATE' : 'USER_DEACTIVATE',
      entityType: 'User',
      entityId: user.id,
      oldValues: { status: before },
      newValues: { status },
      req,
      transaction,
    });
  });
  await notify({
    userId: user.id,
    type: 'ACCOUNT',
    title: status === 'ACTIVE' ? 'Account activated' : 'Account deactivated',
    message: status === 'ACTIVE' ? 'Your account is active again.' : 'Your account has been deactivated.',
    email: user.email,
    sendEmail: true,
  });
  return get(id, actor);
}

async function remove(id, actor, req) {
  if (id === actor.id) throw badRequest('You cannot delete your own account');
  const user = await User.findByPk(id, { include: [Role] });
  if (!user) throw notFound('User not found');
  if (user.Role?.name === 'SUPER_ADMIN') {
    const remaining = await User.count({ include: [{ model: Role, where: { name: 'SUPER_ADMIN' } }] });
    if (remaining <= 1) throw badRequest('The last super admin cannot be deleted');
  }
  await sequelize.transaction(async (transaction) => {
    user.tokenVersion += 1;
    user.status = 'INACTIVE';
    await user.save({ transaction });
    await revokeAll(user.id, transaction);
    await user.destroy({ transaction });
    await audit({ userId: actor.id, action: 'USER_DELETE', entityType: 'User', entityId: id, req, transaction });
  });
  return true;
}

async function assetHistory(id, actor) {
  await get(id, actor);
  const assignments = await AssetAssignment.findAll({
    where: { userId: id },
    include: [{ model: Asset, attributes: ['id', 'assetCode', 'assetTag', 'name', 'status'] }],
    order: [['assignedAt', 'DESC']],
  });
  const current = await Asset.findAll({ where: { currentUserId: id } });
  return { assignments, current };
}

async function roles() {
  return Role.findAll({ include: [{ model: Permission, attributes: ['id', 'code', 'name', 'module'] }], order: [['name', 'ASC']] });
}

async function permissions() {
  return Permission.findAll({ order: [['module', 'ASC'], ['code', 'ASC']] });
}

async function updateRolePermissions(roleId, permissionIds, actor, req) {
  const role = await Role.findByPk(roleId, { include: [Permission] });
  if (!role) throw notFound('Role not found');
  if (role.name === 'SUPER_ADMIN') throw badRequest('Super Admin permissions cannot be reduced');
  const uniqueIds = [...new Set(permissionIds || [])];
  const perms = uniqueIds.length ? await Permission.findAll({ where: { id: { [Op.in]: uniqueIds } } }) : [];
  if (perms.length !== uniqueIds.length) throw badRequest('One or more permissions are invalid');
  const before = role.Permissions.map((item) => item.code);
  await role.setPermissions(perms);
  await audit({
    userId: actor.id,
    action: 'ROLE_PERMISSIONS_UPDATE',
    entityType: 'Role',
    entityId: role.id,
    oldValues: { permissions: before },
    newValues: { permissions: perms.map((item) => item.code) },
    req,
  });
  return roles().then((rows) => rows.find((item) => item.id === role.id));
}

module.exports = {
  list, get, create, update, setStatus, remove, assetHistory, roles, permissions, updateRolePermissions, present,
};
