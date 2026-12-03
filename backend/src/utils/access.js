const { SENSITIVE_FIELDS } = require('../constants');

const READ_ROLES = new Set(['SUPER_ADMIN', 'IT_ASSET_MANAGER', 'IT_TECHNICIAN', 'PROCUREMENT_OFFICER', 'AUDITOR']);

function roleName(user) {
  return user?.role?.name || user?.roleName;
}

function seesAllRecords(user) {
  return READ_ROLES.has(roleName(user));
}

function seesFinancials(user) {
  return ['SUPER_ADMIN', 'IT_ASSET_MANAGER', 'PROCUREMENT_OFFICER', 'AUDITOR'].includes(roleName(user));
}

function presentAsset(asset, user) {
  const json = typeof asset.toJSON === 'function' ? asset.toJSON() : { ...asset };
  SENSITIVE_FIELDS.forEach((field) => delete json[field]);
  if (!seesFinancials(user)) {
    delete json.purchaseCost;
    delete json.salvageValue;
    delete json.licenseKey;
  }
  return json;
}

function assetListWhere(user, where = {}) {
  if (seesAllRecords(user)) return where;
  if (roleName(user) === 'DEPARTMENT_MANAGER' && user.departmentId) {
    return { ...where, departmentId: user.departmentId };
  }
  return { ...where, currentUserId: user.id };
}

module.exports = {
  roleName, seesAllRecords, seesFinancials, presentAsset, assetListWhere,
};
