const { DataTypes } = require('sequelize');
const { sequelize, immutable } = require('../database/connection');

const id = () => ({
  type: DataTypes.UUID,
  defaultValue: DataTypes.UUIDV4,
  primaryKey: true,
});

const money = (allowNull = true) => ({
  type: DataTypes.DECIMAL(14, 2),
  allowNull,
  get() {
    const value = this.getDataValue(arguments[0] ? undefined : this.constructor.rawAttributes && null);
    return value;
  },
});

function decimal(field) {
  return {
    type: DataTypes.DECIMAL(14, 2),
    allowNull: true,
    get() {
      const value = this.getDataValue(field);
      return value == null ? null : Number(value);
    },
  };
}

const Role = sequelize.define('Role', {
  id: id(),
  name: { type: DataTypes.STRING(64), allowNull: false, unique: true },
  description: { type: DataTypes.STRING(255), allowNull: false, defaultValue: '' },
  isSystem: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, { tableName: 'roles' });

const Permission = sequelize.define('Permission', {
  id: id(),
  code: { type: DataTypes.STRING(64), allowNull: false, unique: true },
  name: { type: DataTypes.STRING(120), allowNull: false },
  module: { type: DataTypes.STRING(64), allowNull: false },
  description: { type: DataTypes.STRING(255), allowNull: false, defaultValue: '' },
}, { tableName: 'permissions' });

const RolePermission = sequelize.define('RolePermission', {
  id: id(),
}, {
  tableName: 'role_permissions',
  indexes: [{ unique: true, fields: ['roleId', 'permissionId'] }],
});

const Department = sequelize.define('Department', {
  id: id(),
  name: { type: DataTypes.STRING(120), allowNull: false },
  code: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  description: { type: DataTypes.STRING(500), allowNull: true },
}, { tableName: 'departments', paranoid: true });

const Location = sequelize.define('Location', {
  id: id(),
  name: { type: DataTypes.STRING(120), allowNull: false },
  code: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  type: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'BRANCH' },
  address: { type: DataTypes.STRING(255), allowNull: true },
  city: { type: DataTypes.STRING(80), allowNull: true },
  country: { type: DataTypes.STRING(80), allowNull: true },
}, { tableName: 'locations', paranoid: true, indexes: [{ fields: ['type'] }] });

const Team = sequelize.define('Team', {
  id: id(),
  name: { type: DataTypes.STRING(120), allowNull: false },
  description: { type: DataTypes.STRING(500), allowNull: true },
}, { tableName: 'teams', paranoid: true });

const User = sequelize.define('User', {
  id: id(),
  employeeCode: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  firstName: { type: DataTypes.STRING(80), allowNull: false },
  lastName: { type: DataTypes.STRING(80), allowNull: false },
  email: { type: DataTypes.STRING(180), allowNull: false, unique: true },
  passwordHash: { type: DataTypes.STRING(255), allowNull: false },
  phone: { type: DataTypes.STRING(32), allowNull: true },
  status: { type: DataTypes.STRING(24), allowNull: false, defaultValue: 'ACTIVE' },
  failedLoginAttempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  lockedUntil: { type: DataTypes.DATE, allowNull: true },
  tokenVersion: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  mustChangePassword: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  lastLoginAt: { type: DataTypes.DATE, allowNull: true },
  passwordChangedAt: { type: DataTypes.DATE, allowNull: true },
}, {
  tableName: 'users',
  paranoid: true,
  defaultScope: { attributes: { exclude: ['passwordHash'] } },
  scopes: { withSecret: { attributes: { include: ['passwordHash'] } } },
  indexes: [{ fields: ['status'] }, { fields: ['departmentId'] }, { fields: ['roleId'] }],
});

const AssetCategory = sequelize.define('AssetCategory', {
  id: id(),
  name: { type: DataTypes.STRING(80), allowNull: false },
  code: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  assetType: { type: DataTypes.STRING(24), allowNull: false, defaultValue: 'HARDWARE' },
  description: { type: DataTypes.STRING(500), allowNull: true },
  isCustom: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
}, { tableName: 'asset_categories', paranoid: true });

const AssetModel = sequelize.define('AssetModel', {
  id: id(),
  name: { type: DataTypes.STRING(120), allowNull: false },
  manufacturer: { type: DataTypes.STRING(120), allowNull: true },
  modelNumber: { type: DataTypes.STRING(80), allowNull: true },
  specifications: { type: DataTypes.JSON, allowNull: true },
}, { tableName: 'asset_models', paranoid: true, indexes: [{ fields: ['categoryId'] }] });

const Vendor = sequelize.define('Vendor', {
  id: id(),
  name: { type: DataTypes.STRING(160), allowNull: false },
  code: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  email: { type: DataTypes.STRING(180), allowNull: true },
  phone: { type: DataTypes.STRING(40), allowNull: true },
  address: { type: DataTypes.STRING(255), allowNull: true },
  website: { type: DataTypes.STRING(180), allowNull: true },
  contactName: { type: DataTypes.STRING(120), allowNull: true },
  supportEmail: { type: DataTypes.STRING(180), allowNull: true },
  supportPhone: { type: DataTypes.STRING(40), allowNull: true },
  rating: {
    type: DataTypes.DECIMAL(3, 2),
    allowNull: true,
    get() {
      const value = this.getDataValue('rating');
      return value == null ? null : Number(value);
    },
  },
  notes: { type: DataTypes.TEXT, allowNull: true },
}, { tableName: 'vendors', paranoid: true });

const VendorContract = sequelize.define('VendorContract', {
  id: id(),
  title: { type: DataTypes.STRING(160), allowNull: false },
  contractNumber: { type: DataTypes.STRING(80), allowNull: false },
  startDate: { type: DataTypes.DATEONLY, allowNull: true },
  endDate: { type: DataTypes.DATEONLY, allowNull: true },
  value: decimal('value'),
  terms: { type: DataTypes.TEXT, allowNull: true },
}, { tableName: 'vendor_contracts', paranoid: true, indexes: [{ fields: ['vendorId'] }] });

const Asset = sequelize.define('Asset', {
  id: id(),
  assetCode: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  assetTag: { type: DataTypes.STRING(64), allowNull: false, unique: true },
  serialNumber: { type: DataTypes.STRING(120), allowNull: true, unique: true },
  name: { type: DataTypes.STRING(160), allowNull: false },
  purchaseDate: { type: DataTypes.DATEONLY, allowNull: true },
  purchaseCost: decimal('purchaseCost'),
  currency: { type: DataTypes.STRING(8), allowNull: false, defaultValue: 'USD' },
  status: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'IN_STOCK' },
  condition: { type: DataTypes.STRING(24), allowNull: false, defaultValue: 'GOOD' },
  notes: { type: DataTypes.TEXT, allowNull: true },
  licenseKey: { type: DataTypes.STRING(255), allowNull: true },
  qrToken: { type: DataTypes.STRING(80), allowNull: false, unique: true },
  usefulLifeYears: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 4 },
  salvageValue: decimal('salvageValue'),
}, {
  tableName: 'assets',
  paranoid: true,
  indexes: [
    { fields: ['status'] },
    { fields: ['categoryId'] },
    { fields: ['departmentId'] },
    { fields: ['locationId'] },
    { fields: ['currentUserId'] },
    { fields: ['vendorId'] },
  ],
});

const AssetAssignment = sequelize.define('AssetAssignment', {
  id: id(),
  assignedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  expectedReturnAt: { type: DataTypes.DATE, allowNull: true },
  returnedAt: { type: DataTypes.DATE, allowNull: true },
  returnCondition: { type: DataTypes.STRING(24), allowNull: true },
  remarks: { type: DataTypes.TEXT, allowNull: true },
  status: { type: DataTypes.STRING(24), allowNull: false, defaultValue: 'ACTIVE' },
  overdueNotifiedAt: { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'asset_assignments', indexes: [{ fields: ['assetId'] }, { fields: ['userId'] }, { fields: ['status'] }] });

const AssetTransfer = sequelize.define('AssetTransfer', {
  id: id(),
  transferNumber: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  status: { type: DataTypes.STRING(24), allowNull: false, defaultValue: 'REQUESTED' },
  reason: { type: DataTypes.STRING(500), allowNull: false },
  remarks: { type: DataTypes.TEXT, allowNull: true },
  requestedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  approvedAt: { type: DataTypes.DATE, allowNull: true },
  transferredAt: { type: DataTypes.DATE, allowNull: true },
  acceptedAt: { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'asset_transfers', indexes: [{ fields: ['assetId'] }, { fields: ['status'] }] });

const AssetLifecycleHistory = sequelize.define('AssetLifecycleHistory', {
  id: id(),
  oldStatus: { type: DataTypes.STRING(32), allowNull: true },
  newStatus: { type: DataTypes.STRING(32), allowNull: false },
  reason: { type: DataTypes.STRING(255), allowNull: true },
  remarks: { type: DataTypes.TEXT, allowNull: true },
}, {
  tableName: 'asset_lifecycle_history',
  updatedAt: false,
  indexes: [{ fields: ['assetId'] }, { fields: ['createdAt'] }],
  hooks: {
    beforeUpdate: immutable('Lifecycle history is immutable'),
    beforeDestroy: immutable('Lifecycle history is immutable'),
    beforeBulkUpdate: immutable('Lifecycle history is immutable'),
    beforeBulkDestroy: immutable('Lifecycle history is immutable'),
  },
});

const Warranty = sequelize.define('Warranty', {
  id: id(),
  warrantyNumber: { type: DataTypes.STRING(40), allowNull: false, unique: true },
  type: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'MANUFACTURER' },
  startDate: { type: DataTypes.DATEONLY, allowNull: false },
  endDate: { type: DataTypes.DATEONLY, allowNull: false },
  coverage: { type: DataTypes.TEXT, allowNull: true },
  exclusions: { type: DataTypes.TEXT, allowNull: true },
  supportContact: { type: DataTypes.STRING(180), allowNull: true },
  contractNumber: { type: DataTypes.STRING(80), allowNull: true },
  status: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'ACTIVE' },
  lastAlertBucket: { type: DataTypes.INTEGER, allowNull: true },
  notes: { type: DataTypes.TEXT, allowNull: true },
}, { tableName: 'warranties', paranoid: true, indexes: [{ fields: ['assetId'] }, { fields: ['status'] }, { fields: ['endDate'] }] });

const WarrantyClaim = sequelize.define('WarrantyClaim', {
  id: id(),
  claimNumber: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  problem: { type: DataTypes.TEXT, allowNull: false },
  status: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'ISSUE_REPORTED' },
  reportedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  verifiedAt: { type: DataTypes.DATE, allowNull: true },
  submittedAt: { type: DataTypes.DATE, allowNull: true },
  vendorRespondedAt: { type: DataTypes.DATE, allowNull: true },
  resolvedAt: { type: DataTypes.DATE, allowNull: true },
  closedAt: { type: DataTypes.DATE, allowNull: true },
  resolution: { type: DataTypes.TEXT, allowNull: true },
  rejectionReason: { type: DataTypes.TEXT, allowNull: true },
  cost: decimal('cost'),
  coveredByWarranty: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, { tableName: 'warranty_claims', indexes: [{ fields: ['assetId'] }, { fields: ['status'] }] });

const MaintenanceRecord = sequelize.define('MaintenanceRecord', {
  id: id(),
  recordNumber: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  maintenanceType: { type: DataTypes.STRING(24), allowNull: false },
  problem: { type: DataTypes.TEXT, allowNull: false },
  priority: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'MEDIUM' },
  status: { type: DataTypes.STRING(24), allowNull: false, defaultValue: 'OPEN' },
  scheduledAt: { type: DataTypes.DATE, allowNull: true },
  startedAt: { type: DataTypes.DATE, allowNull: true },
  completedAt: { type: DataTypes.DATE, allowNull: true },
  cost: decimal('cost'),
  parts: { type: DataTypes.JSON, allowNull: true },
  resolution: { type: DataTypes.TEXT, allowNull: true },
  warrantyCovered: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  nextDueAt: { type: DataTypes.DATE, allowNull: true },
  dueNotifiedAt: { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'maintenance_records', indexes: [{ fields: ['assetId'] }, { fields: ['status'] }, { fields: ['nextDueAt'] }] });

const ServiceRequest = sequelize.define('ServiceRequest', {
  id: id(),
  ticketNumber: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  category: { type: DataTypes.STRING(32), allowNull: false },
  priority: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'MEDIUM' },
  description: { type: DataTypes.TEXT, allowNull: false },
  status: { type: DataTypes.STRING(24), allowNull: false, defaultValue: 'OPEN' },
  slaDueAt: { type: DataTypes.DATE, allowNull: true },
  resolution: { type: DataTypes.TEXT, allowNull: true },
  pendingReason: { type: DataTypes.STRING(255), allowNull: true },
  openedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  assignedAt: { type: DataTypes.DATE, allowNull: true },
  resolvedAt: { type: DataTypes.DATE, allowNull: true },
  closedAt: { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'service_requests', indexes: [{ fields: ['status'] }, { fields: ['requesterId'] }, { fields: ['technicianId'] }] });

const ProcurementRequest = sequelize.define('ProcurementRequest', {
  id: id(),
  requestNumber: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  title: { type: DataTypes.STRING(180), allowNull: false },
  justification: { type: DataTypes.TEXT, allowNull: false },
  status: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'DRAFT' },
  neededBy: { type: DataTypes.DATEONLY, allowNull: true },
  totalEstimate: decimal('totalEstimate'),
  notes: { type: DataTypes.TEXT, allowNull: true },
  managerApprovedAt: { type: DataTypes.DATE, allowNull: true },
  procurementApprovedAt: { type: DataTypes.DATE, allowNull: true },
  rejectionReason: { type: DataTypes.TEXT, allowNull: true },
}, { tableName: 'procurement_requests', indexes: [{ fields: ['status'] }, { fields: ['departmentId'] }] });

const ProcurementItem = sequelize.define('ProcurementItem', {
  id: id(),
  description: { type: DataTypes.STRING(255), allowNull: false },
  quantity: { type: DataTypes.INTEGER, allowNull: false },
  unitPrice: decimal('unitPrice'),
  taxRate: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: false,
    defaultValue: 0,
    get() {
      const value = this.getDataValue('taxRate');
      return value == null ? 0 : Number(value);
    },
  },
}, { tableName: 'procurement_items' });

const PurchaseOrder = sequelize.define('PurchaseOrder', {
  id: id(),
  poNumber: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  status: { type: DataTypes.STRING(24), allowNull: false, defaultValue: 'DRAFT' },
  orderDate: { type: DataTypes.DATEONLY, allowNull: true },
  expectedDelivery: { type: DataTypes.DATEONLY, allowNull: true },
  subtotal: decimal('subtotal'),
  taxTotal: decimal('taxTotal'),
  total: decimal('total'),
  invoiceNumber: { type: DataTypes.STRING(80), allowNull: true },
  deliveryNotes: { type: DataTypes.TEXT, allowNull: true },
  receivedAt: { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'purchase_orders', indexes: [{ fields: ['status'] }, { fields: ['vendorId'] }] });

const PurchaseOrderItem = sequelize.define('PurchaseOrderItem', {
  id: id(),
  description: { type: DataTypes.STRING(255), allowNull: false },
  quantity: { type: DataTypes.INTEGER, allowNull: false },
  unitPrice: decimal('unitPrice'),
  taxRate: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: false,
    defaultValue: 0,
    get() {
      const value = this.getDataValue('taxRate');
      return value == null ? 0 : Number(value);
    },
  },
  receivedQty: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  warrantyMonths: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 12 },
  unitName: { type: DataTypes.STRING(120), allowNull: true },
}, { tableName: 'purchase_order_items' });

const InventoryItem = sequelize.define('InventoryItem', {
  id: id(),
  sku: { type: DataTypes.STRING(64), allowNull: false, unique: true },
  name: { type: DataTypes.STRING(160), allowNull: false },
  itemType: { type: DataTypes.STRING(24), allowNull: false, defaultValue: 'CONSUMABLE' },
  quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  reorderLevel: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 5 },
  unitCost: decimal('unitCost'),
  lastLowStockAlertAt: { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'inventory', paranoid: true, indexes: [{ fields: ['locationId'] }, { fields: ['categoryId'] }] });

const InventoryMovement = sequelize.define('InventoryMovement', {
  id: id(),
  movementType: { type: DataTypes.STRING(24), allowNull: false },
  quantity: { type: DataTypes.INTEGER, allowNull: false },
  reason: { type: DataTypes.STRING(255), allowNull: true },
}, { tableName: 'inventory_movements', updatedAt: false, indexes: [{ fields: ['itemId'] }] });

const Notification = sequelize.define('Notification', {
  id: id(),
  type: { type: DataTypes.STRING(64), allowNull: false },
  title: { type: DataTypes.STRING(180), allowNull: false },
  message: { type: DataTypes.TEXT, allowNull: false },
  entityType: { type: DataTypes.STRING(64), allowNull: true },
  entityId: { type: DataTypes.STRING(64), allowNull: true },
  readAt: { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'notifications', updatedAt: false, indexes: [{ fields: ['userId', 'readAt'] }] });

const Document = sequelize.define('Document', {
  id: id(),
  entityType: { type: DataTypes.STRING(64), allowNull: false },
  entityId: { type: DataTypes.STRING(64), allowNull: false },
  fileName: { type: DataTypes.STRING(255), allowNull: false },
  originalName: { type: DataTypes.STRING(255), allowNull: false },
  mimeType: { type: DataTypes.STRING(120), allowNull: false },
  size: { type: DataTypes.INTEGER, allowNull: false },
}, { tableName: 'documents', paranoid: true, indexes: [{ fields: ['entityType', 'entityId'] }] });

const AuditLog = sequelize.define('AuditLog', {
  id: id(),
  action: { type: DataTypes.STRING(80), allowNull: false },
  entityType: { type: DataTypes.STRING(64), allowNull: false },
  entityId: { type: DataTypes.STRING(64), allowNull: true },
  oldValues: { type: DataTypes.JSON, allowNull: true },
  newValues: { type: DataTypes.JSON, allowNull: true },
  ipAddress: { type: DataTypes.STRING(64), allowNull: true },
  userAgent: { type: DataTypes.STRING(255), allowNull: true },
}, {
  tableName: 'audit_logs',
  updatedAt: false,
  indexes: [{ fields: ['entityType', 'entityId'] }, { fields: ['action'] }, { fields: ['createdAt'] }, { fields: ['userId'] }],
  hooks: {
    beforeUpdate: immutable('Audit logs are append-only'),
    beforeDestroy: immutable('Audit logs are append-only'),
    beforeBulkUpdate: immutable('Audit logs are append-only'),
    beforeBulkDestroy: immutable('Audit logs are append-only'),
  },
});

const AssetRetirement = sequelize.define('AssetRetirement', {
  id: id(),
  retirementNumber: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  status: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'REQUESTED' },
  previousStatus: { type: DataTypes.STRING(32), allowNull: true },
  reason: { type: DataTypes.STRING(500), allowNull: false },
  retirementDate: { type: DataTypes.DATEONLY, allowNull: true },
  dataWipeStatus: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'PENDING' },
  dataWipeVerifiedAt: { type: DataTypes.DATE, allowNull: true },
  disposalMethod: { type: DataTypes.STRING(80), allowNull: true },
  certificateNumber: { type: DataTypes.STRING(80), allowNull: true },
  disposedAt: { type: DataTypes.DATE, allowNull: true },
  remarks: { type: DataTypes.TEXT, allowNull: true },
}, { tableName: 'asset_retirements', indexes: [{ fields: ['assetId'] }, { fields: ['status'] }] });

const RefreshToken = sequelize.define('RefreshToken', {
  id: id(),
  tokenHash: { type: DataTypes.STRING(128), allowNull: false, unique: true },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
  revokedAt: { type: DataTypes.DATE, allowNull: true },
  ipAddress: { type: DataTypes.STRING(64), allowNull: true },
  userAgent: { type: DataTypes.STRING(255), allowNull: true },
}, { tableName: 'refresh_tokens', updatedAt: false, indexes: [{ fields: ['userId'] }] });

const PasswordResetToken = sequelize.define('PasswordResetToken', {
  id: id(),
  tokenHash: { type: DataTypes.STRING(128), allowNull: false, unique: true },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
  usedAt: { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'password_reset_tokens', updatedAt: false });

const Setting = sequelize.define('Setting', {
  key: { type: DataTypes.STRING(80), primaryKey: true },
  value: { type: DataTypes.TEXT, allowNull: false },
}, { tableName: 'settings', createdAt: false });

const Sequence = sequelize.define('Sequence', {
  name: { type: DataTypes.STRING(40), primaryKey: true },
  current: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
}, { tableName: 'sequences', timestamps: false });

const EmailOutbox = sequelize.define('EmailOutbox', {
  id: id(),
  toAddress: { type: DataTypes.STRING(180), allowNull: false },
  subject: { type: DataTypes.STRING(180), allowNull: false },
  body: { type: DataTypes.TEXT, allowNull: false },
}, { tableName: 'email_outbox', updatedAt: false });

Role.belongsToMany(Permission, { through: RolePermission, foreignKey: 'roleId' });
Permission.belongsToMany(Role, { through: RolePermission, foreignKey: 'permissionId' });
Role.hasMany(User, { foreignKey: 'roleId' });
User.belongsTo(Role, { foreignKey: 'roleId' });

Department.belongsTo(Department, { as: 'parent', foreignKey: 'parentId', constraints: false });
Department.hasMany(Department, { as: 'children', foreignKey: 'parentId', constraints: false });
Department.belongsTo(User, { as: 'manager', foreignKey: 'managerId', constraints: false });
User.belongsTo(Department, { foreignKey: 'departmentId' });
Department.hasMany(User, { foreignKey: 'departmentId' });
User.belongsTo(Location, { foreignKey: 'locationId' });
Location.hasMany(User, { foreignKey: 'locationId' });
User.belongsTo(Team, { foreignKey: 'teamId' });
Team.belongsTo(Department, { foreignKey: 'departmentId' });
Department.hasMany(Team, { foreignKey: 'departmentId' });
Team.belongsTo(User, { as: 'lead', foreignKey: 'leadId', constraints: false });
User.belongsTo(User, { as: 'manager', foreignKey: 'managerId', constraints: false });

AssetCategory.hasMany(AssetModel, { foreignKey: 'categoryId' });
AssetModel.belongsTo(AssetCategory, { foreignKey: 'categoryId' });
AssetCategory.hasMany(Asset, { foreignKey: 'categoryId' });
Asset.belongsTo(AssetCategory, { foreignKey: 'categoryId' });
AssetModel.hasMany(Asset, { foreignKey: 'modelId' });
Asset.belongsTo(AssetModel, { foreignKey: 'modelId' });
Vendor.hasMany(Asset, { foreignKey: 'vendorId' });
Asset.belongsTo(Vendor, { foreignKey: 'vendorId' });
Location.hasMany(Asset, { foreignKey: 'locationId' });
Asset.belongsTo(Location, { foreignKey: 'locationId' });
Department.hasMany(Asset, { foreignKey: 'departmentId' });
Asset.belongsTo(Department, { foreignKey: 'departmentId' });
User.hasMany(Asset, { as: 'assignedAssets', foreignKey: 'currentUserId' });
Asset.belongsTo(User, { as: 'currentUser', foreignKey: 'currentUserId' });
PurchaseOrder.hasMany(Asset, { foreignKey: 'purchaseOrderId' });
Asset.belongsTo(PurchaseOrder, { foreignKey: 'purchaseOrderId' });

Asset.hasMany(AssetAssignment, { foreignKey: 'assetId' });
AssetAssignment.belongsTo(Asset, { foreignKey: 'assetId' });
AssetAssignment.belongsTo(User, { as: 'assignee', foreignKey: 'userId' });
AssetAssignment.belongsTo(User, { as: 'assignedBy', foreignKey: 'assignedById' });
AssetAssignment.belongsTo(Department, { foreignKey: 'departmentId' });
AssetAssignment.belongsTo(Location, { foreignKey: 'locationId' });

Asset.hasMany(AssetTransfer, { foreignKey: 'assetId' });
AssetTransfer.belongsTo(Asset, { foreignKey: 'assetId' });
AssetTransfer.belongsTo(User, { as: 'fromUser', foreignKey: 'fromUserId' });
AssetTransfer.belongsTo(User, { as: 'toUser', foreignKey: 'toUserId' });
AssetTransfer.belongsTo(Department, { as: 'fromDepartment', foreignKey: 'fromDepartmentId' });
AssetTransfer.belongsTo(Department, { as: 'toDepartment', foreignKey: 'toDepartmentId' });
AssetTransfer.belongsTo(Location, { as: 'fromLocation', foreignKey: 'fromLocationId' });
AssetTransfer.belongsTo(Location, { as: 'toLocation', foreignKey: 'toLocationId' });
AssetTransfer.belongsTo(User, { as: 'requestedBy', foreignKey: 'requestedById' });
AssetTransfer.belongsTo(User, { as: 'approvedBy', foreignKey: 'approvedById' });
AssetTransfer.belongsTo(User, { as: 'acceptedBy', foreignKey: 'acceptedById' });

Asset.hasMany(AssetLifecycleHistory, { foreignKey: 'assetId' });
AssetLifecycleHistory.belongsTo(Asset, { foreignKey: 'assetId' });
AssetLifecycleHistory.belongsTo(User, { foreignKey: 'userId' });

Vendor.hasMany(VendorContract, { foreignKey: 'vendorId' });
VendorContract.belongsTo(Vendor, { foreignKey: 'vendorId' });
Vendor.hasMany(Warranty, { foreignKey: 'vendorId' });
Asset.hasMany(Warranty, { foreignKey: 'assetId' });
Warranty.belongsTo(Asset, { foreignKey: 'assetId' });
Warranty.belongsTo(Vendor, { foreignKey: 'vendorId' });

Asset.hasMany(WarrantyClaim, { foreignKey: 'assetId' });
Warranty.hasMany(WarrantyClaim, { foreignKey: 'warrantyId' });
WarrantyClaim.belongsTo(Asset, { foreignKey: 'assetId' });
WarrantyClaim.belongsTo(Warranty, { foreignKey: 'warrantyId' });
WarrantyClaim.belongsTo(User, { as: 'reporter', foreignKey: 'reportedById' });
WarrantyClaim.belongsTo(User, { as: 'technician', foreignKey: 'technicianId' });
WarrantyClaim.belongsTo(Vendor, { foreignKey: 'vendorId' });

Asset.hasMany(MaintenanceRecord, { foreignKey: 'assetId' });
MaintenanceRecord.belongsTo(Asset, { foreignKey: 'assetId' });
MaintenanceRecord.belongsTo(User, { as: 'technician', foreignKey: 'technicianId' });
MaintenanceRecord.belongsTo(Vendor, { foreignKey: 'vendorId' });
MaintenanceRecord.belongsTo(WarrantyClaim, { foreignKey: 'warrantyClaimId' });

ServiceRequest.belongsTo(User, { as: 'requester', foreignKey: 'requesterId' });
ServiceRequest.belongsTo(User, { as: 'technician', foreignKey: 'technicianId' });
ServiceRequest.belongsTo(Asset, { foreignKey: 'assetId' });
Asset.hasMany(ServiceRequest, { foreignKey: 'assetId' });

ProcurementRequest.belongsTo(User, { as: 'requester', foreignKey: 'requesterId' });
ProcurementRequest.belongsTo(Department, { foreignKey: 'departmentId' });
ProcurementRequest.belongsTo(User, { as: 'managerApprover', foreignKey: 'managerApprovedById' });
ProcurementRequest.belongsTo(User, { as: 'procurementApprover', foreignKey: 'procurementApprovedById' });
ProcurementRequest.belongsTo(User, { as: 'rejectedBy', foreignKey: 'rejectedById' });
ProcurementRequest.belongsTo(Vendor, { foreignKey: 'vendorId' });
ProcurementRequest.hasMany(ProcurementItem, { foreignKey: 'requestId' });
ProcurementItem.belongsTo(ProcurementRequest, { foreignKey: 'requestId' });
ProcurementItem.belongsTo(AssetCategory, { foreignKey: 'categoryId' });
ProcurementItem.belongsTo(AssetModel, { foreignKey: 'modelId' });

PurchaseOrder.belongsTo(ProcurementRequest, { foreignKey: 'requestId' });
ProcurementRequest.hasMany(PurchaseOrder, { foreignKey: 'requestId' });
PurchaseOrder.belongsTo(Vendor, { foreignKey: 'vendorId' });
Vendor.hasMany(PurchaseOrder, { foreignKey: 'vendorId' });
PurchaseOrder.belongsTo(User, { as: 'createdBy', foreignKey: 'createdById' });
PurchaseOrder.hasMany(PurchaseOrderItem, { foreignKey: 'purchaseOrderId' });
PurchaseOrderItem.belongsTo(PurchaseOrder, { foreignKey: 'purchaseOrderId' });
PurchaseOrderItem.belongsTo(AssetCategory, { foreignKey: 'categoryId' });
PurchaseOrderItem.belongsTo(AssetModel, { foreignKey: 'modelId' });
PurchaseOrderItem.belongsTo(Location, { foreignKey: 'locationId' });

InventoryItem.belongsTo(AssetCategory, { foreignKey: 'categoryId' });
InventoryItem.belongsTo(Location, { foreignKey: 'locationId' });
InventoryItem.hasMany(InventoryMovement, { foreignKey: 'itemId' });
InventoryMovement.belongsTo(InventoryItem, { foreignKey: 'itemId' });
InventoryMovement.belongsTo(Location, { as: 'fromLocation', foreignKey: 'fromLocationId' });
InventoryMovement.belongsTo(Location, { as: 'toLocation', foreignKey: 'toLocationId' });
InventoryMovement.belongsTo(User, { foreignKey: 'userId' });

Notification.belongsTo(User, { foreignKey: 'userId' });
User.hasMany(Notification, { foreignKey: 'userId' });
Document.belongsTo(User, { as: 'uploadedBy', foreignKey: 'uploadedById' });
AuditLog.belongsTo(User, { foreignKey: 'userId' });

Asset.hasMany(AssetRetirement, { foreignKey: 'assetId' });
AssetRetirement.belongsTo(Asset, { foreignKey: 'assetId' });
AssetRetirement.belongsTo(User, { as: 'requestedBy', foreignKey: 'requestedById' });
AssetRetirement.belongsTo(User, { as: 'approvedBy', foreignKey: 'approvedById' });
AssetRetirement.belongsTo(User, { as: 'wipeVerifier', foreignKey: 'dataWipeVerifiedById' });
AssetRetirement.belongsTo(Vendor, { as: 'disposalVendor', foreignKey: 'disposalVendorId' });

RefreshToken.belongsTo(User, { foreignKey: 'userId' });
RefreshToken.belongsTo(RefreshToken, { as: 'replacedBy', foreignKey: 'replacedById', constraints: false });
PasswordResetToken.belongsTo(User, { foreignKey: 'userId' });
User.hasMany(RefreshToken, { foreignKey: 'userId' });

void money;

const models = {
  Role, Permission, RolePermission, Department, Location, Team, User,
  AssetCategory, AssetModel, Vendor, VendorContract, Asset, AssetAssignment, AssetTransfer,
  AssetLifecycleHistory, Warranty, WarrantyClaim, MaintenanceRecord, ServiceRequest,
  ProcurementRequest, ProcurementItem, PurchaseOrder, PurchaseOrderItem,
  InventoryItem, InventoryMovement, Notification, Document, AuditLog, AssetRetirement,
  RefreshToken, PasswordResetToken, Setting, Sequence, EmailOutbox, sequelize,
};

module.exports = models;
