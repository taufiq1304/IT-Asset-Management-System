const { body, param } = require('express-validator');
const {
  ASSET_STATUSES, CONDITIONS, USER_STATUSES, WARRANTY_TYPES, WARRANTY_STATUSES,
  CLAIM_STATUSES, MAINTENANCE_TYPES, MAINTENANCE_STATUSES, PRIORITIES,
  TICKET_CATEGORIES, TICKET_STATUSES, LOCATION_TYPES, CATEGORY_TYPES, INVENTORY_MOVEMENTS,
} = require('../constants');

const uuidParam = (name = 'id') => param(name).isUUID().withMessage(`Invalid ${name}`);

const authValidators = {
  login: [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isString().notEmpty().withMessage('Password is required'),
  ],
  changePassword: [
    body('currentPassword').isString().notEmpty().withMessage('Current password is required'),
    body('newPassword').isString().isLength({ min: 10 }).withMessage('New password must be at least 10 characters'),
  ],
  forgotPassword: [
    body('email').isEmail().withMessage('Valid email is required'),
  ],
  resetPassword: [
    body('token').isString().notEmpty().withMessage('Reset token is required'),
    body('newPassword').isString().isLength({ min: 10 }).withMessage('New password must be at least 10 characters'),
  ],
};

const userValidators = {
  create: [
    body('firstName').isString().trim().isLength({ min: 1, max: 80 }).withMessage('First name is required'),
    body('lastName').isString().trim().isLength({ min: 1, max: 80 }).withMessage('Last name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('roleId').isUUID().withMessage('Valid roleId is required'),
    body('status').optional().isIn(USER_STATUSES),
  ],
  update: [
    uuidParam('id'),
    body('firstName').optional().isString().trim().isLength({ min: 1, max: 80 }),
    body('lastName').optional().isString().trim().isLength({ min: 1, max: 80 }),
    body('email').optional().isEmail(),
    body('status').optional().isIn(USER_STATUSES),
    body('roleId').optional().isUUID(),
  ],
  setStatus: [
    uuidParam('id'),
    body('status').isIn(USER_STATUSES).withMessage('Invalid user status'),
  ],
  rolePermissions: [
    uuidParam('id'),
    body('permissionIds').isArray().withMessage('permissionIds must be an array'),
    body('permissionIds.*').isUUID().withMessage('Invalid permission ID'),
  ],
};

const orgValidators = {
  department: [
    body('name').isString().trim().notEmpty().withMessage('Department name is required'),
    body('code').isString().trim().isLength({ min: 2, max: 32 }).withMessage('Department code is required'),
  ],
  location: [
    body('name').isString().trim().notEmpty().withMessage('Location name is required'),
    body('code').isString().trim().isLength({ min: 2, max: 32 }).withMessage('Location code is required'),
    body('type').optional().isIn(LOCATION_TYPES),
  ],
  team: [
    body('name').isString().trim().notEmpty().withMessage('Team name is required'),
  ],
  category: [
    body('name').isString().trim().notEmpty().withMessage('Category name is required'),
    body('code').isString().trim().isLength({ min: 2, max: 32 }).withMessage('Category code is required'),
    body('assetType').optional().isIn(CATEGORY_TYPES),
  ],
  model: [
    body('name').isString().trim().notEmpty().withMessage('Model name is required'),
    body('categoryId').isUUID().withMessage('Valid categoryId is required'),
  ],
  vendor: [
    body('name').isString().trim().notEmpty().withMessage('Vendor name is required'),
    body('code').isString().trim().isLength({ min: 2, max: 32 }).withMessage('Vendor code is required'),
    body('email').optional({ values: 'falsy' }).isEmail(),
  ],
  contract: [
    uuidParam('id'),
    body('title').isString().trim().notEmpty().withMessage('Contract title is required'),
    body('contractNumber').isString().trim().notEmpty().withMessage('Contract number is required'),
  ],
};

const assetValidators = {
  create: [
    body('name').isString().trim().notEmpty().withMessage('Asset name is required'),
    body('status').optional().isIn(ASSET_STATUSES),
    body('condition').optional().isIn(CONDITIONS),
    body('purchaseCost').optional({ values: 'null' }).isFloat({ min: 0 }),
  ],
  update: [
    uuidParam('id'),
    body('condition').optional().isIn(CONDITIONS),
    body('purchaseCost').optional({ values: 'null' }).isFloat({ min: 0 }),
  ],
  assign: [
    uuidParam('id'),
    body('userId').isUUID().withMessage('Valid assignee userId is required'),
  ],
  returnAsset: [
    uuidParam('id'),
    body('condition').optional().isIn(CONDITIONS),
  ],
  statusChange: [
    uuidParam('id'),
    body('status').isIn(ASSET_STATUSES).withMessage('Invalid status'),
    body('reason').isString().trim().notEmpty().withMessage('Reason is required'),
  ],
  transferRequest: [
    body('assetId').isUUID().withMessage('Valid assetId is required'),
    body('reason').isString().trim().notEmpty().withMessage('Transfer reason is required'),
  ],
};

const warrantyValidators = {
  create: [
    body('assetId').isUUID().withMessage('Valid assetId is required'),
    body('type').optional().isIn(WARRANTY_TYPES),
    body('startDate').isISO8601().withMessage('Valid startDate is required'),
    body('endDate').isISO8601().withMessage('Valid endDate is required'),
  ],
  update: [
    uuidParam('id'),
    body('type').optional().isIn(WARRANTY_TYPES),
    body('status').optional().isIn(WARRANTY_STATUSES),
  ],
  createClaim: [
    body('assetId').isUUID().withMessage('Valid assetId is required'),
    body('warrantyId').isUUID().withMessage('Valid warrantyId is required'),
    body('problem').isString().trim().notEmpty().withMessage('Problem description is required'),
  ],
  transitionClaim: [
    uuidParam('id'),
    body('status').isIn(CLAIM_STATUSES).withMessage('Invalid claim status'),
  ],
};

const operationsValidators = {
  createMaintenance: [
    body('assetId').isUUID().withMessage('Valid assetId is required'),
    body('maintenanceType').isIn(MAINTENANCE_TYPES).withMessage('Invalid maintenance type'),
    body('problem').isString().trim().notEmpty().withMessage('Problem description is required'),
    body('priority').optional().isIn(PRIORITIES),
  ],
  updateMaintenance: [
    uuidParam('id'),
    body('status').optional().isIn(MAINTENANCE_STATUSES),
    body('priority').optional().isIn(PRIORITIES),
    body('cost').optional({ values: 'null' }).isFloat({ min: 0 }),
  ],
  createTicket: [
    body('category').isIn(TICKET_CATEGORIES).withMessage('Invalid ticket category'),
    body('priority').optional().isIn(PRIORITIES),
    body('description').isString().trim().notEmpty().withMessage('Description is required'),
  ],
  transitionTicket: [
    uuidParam('id'),
    body('status').isIn(TICKET_STATUSES).withMessage('Invalid ticket status'),
  ],
  requestRetirement: [
    body('assetId').isUUID().withMessage('Valid assetId is required'),
    body('reason').isString().trim().notEmpty().withMessage('Retirement reason is required'),
  ],
};

const procurementValidators = {
  createRequest: [
    body('title').isString().trim().notEmpty().withMessage('Title is required'),
    body('justification').isString().trim().notEmpty().withMessage('Justification is required'),
    body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
    body('items.*.description').isString().trim().notEmpty(),
    body('items.*.quantity').isInt({ min: 1 }),
  ],
  createOrder: [
    body('vendorId').optional().isUUID(),
    body('requestId').optional().isUUID(),
  ],
};

const inventoryValidators = {
  create: [
    body('name').isString().trim().notEmpty().withMessage('Item name is required'),
    body('quantity').optional().isInt({ min: 0 }),
    body('reorderLevel').optional().isInt({ min: 0 }),
  ],
  move: [
    uuidParam('id'),
    body('movementType').isIn(INVENTORY_MOVEMENTS).withMessage('Invalid movement type'),
    body('quantity').isInt({ min: 1 }).withMessage('Quantity must be a positive integer'),
  ],
};

module.exports = {
  uuidParam,
  authValidators,
  userValidators,
  orgValidators,
  assetValidators,
  warrantyValidators,
  operationsValidators,
  procurementValidators,
  inventoryValidators,
};
