const fs = require('fs');
const path = require('path');
const config = require('../config');
const {
  sequelize, Role, Permission, Department, Location, Team, User,
  AssetCategory, AssetModel, Vendor, VendorContract, Asset, AssetAssignment,
  AssetTransfer, AssetLifecycleHistory, Warranty, WarrantyClaim,
  MaintenanceRecord, ServiceRequest, ProcurementRequest, ProcurementItem,
  PurchaseOrder, PurchaseOrderItem, InventoryItem, InventoryMovement,
  AssetRetirement, Sequence, Setting,
} = require('../models');
const {
  PERMISSIONS, ROLES, ROLE_PERMISSIONS, SYSTEM_CATEGORIES, SLA_HOURS,
} = require('../constants');
const { hashPassword, randomToken } = require('../utils/crypto');

const SEQUENCES = [
  'employee', 'asset', 'transfer', 'warranty', 'claim',
  'maintenance', 'ticket', 'procurement', 'purchase_order', 'inventory', 'retirement',
];

const DEFAULT_SETTINGS = {
  companyName: 'Enterprise IT Asset Management',
  defaultCurrency: 'USD',
  warrantyAlertThresholds: [90, 60, 30, 7],
  depreciationMethod: 'STRAIGHT_LINE',
  defaultUsefulLifeYears: 4,
  lowStockAlertEnabled: true,
};

function generateStrongPassword() {
  return `Itam!${randomToken(6)}9A`;
}

async function seedCore({ adminPasswordOverride, demoPasswordOverride } = {}) {
  const credentialLines = [];

  for (const [code, name, moduleName] of PERMISSIONS) {
    await Permission.findOrCreate({
      where: { code },
      defaults: { code, name, module: moduleName, description: name },
    });
  }

  const allPermissions = await Permission.findAll();
  const permByCode = new Map(allPermissions.map((p) => [p.code, p]));

  const roleByName = new Map();
  for (const [name, description] of ROLES) {
    const [role] = await Role.findOrCreate({
      where: { name },
      defaults: { name, description, isSystem: true },
    });
    const desired = (ROLE_PERMISSIONS[name] || []).map((c) => permByCode.get(c)).filter(Boolean);
    await role.setPermissions(desired);
    roleByName.set(name, role);
  }

  for (const seqName of SEQUENCES) {
    await Sequence.findOrCreate({ where: { name: seqName }, defaults: { name: seqName, current: 0 } });
  }

  for (const [name, code, assetType] of SYSTEM_CATEGORIES) {
    await AssetCategory.findOrCreate({
      where: { code },
      defaults: { name, code, assetType, isCustom: false },
    });
  }

  for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
    await Setting.findOrCreate({
      where: { key },
      defaults: { key, value: typeof val === 'string' ? val : JSON.stringify(val) },
    });
  }

  let admin = await User.unscoped().findOne({ where: { email: config.admin.email } });
  if (!admin) {
    const adminPass = adminPasswordOverride || config.admin.password || generateStrongPassword();
    const empSeq = await Sequence.findByPk('employee');
    empSeq.current += 1;
    await empSeq.save();
    admin = await User.create({
      employeeCode: `EMP-${String(empSeq.current).padStart(6, '0')}`,
      firstName: config.admin.firstName,
      lastName: config.admin.lastName,
      email: config.admin.email,
      passwordHash: await hashPassword(adminPass),
      roleId: roleByName.get('SUPER_ADMIN').id,
      status: 'ACTIVE',
      mustChangePassword: false,
    });
    credentialLines.push(`SUPER_ADMIN: ${config.admin.email} / ${adminPass}`);
  }

  return { roleByName, admin, credentialLines, demoPasswordOverride };
}

async function seedDemoData({ roleByName, admin, credentialLines, demoPasswordOverride }) {
  const existingDepts = await Department.count();
  if (existingDepts > 0) return credentialLines;

  const demoPass = demoPasswordOverride || process.env.DEMO_PASSWORD || generateStrongPassword();
  const demoHash = await hashPassword(demoPass);

  const [itDept, engDept, finDept, hrDept] = await Department.bulkCreate([
    { name: 'Information Technology', code: 'IT', description: 'Enterprise IT & Infrastructure' },
    { name: 'Engineering', code: 'ENG', description: 'Product & Platform Engineering' },
    { name: 'Finance', code: 'FIN', description: 'Corporate Finance & Procurement' },
    { name: 'Human Resources', code: 'HR', description: 'People Operations' },
  ]);

  const [hqLoc, lonLoc, whLoc] = await Location.bulkCreate([
    { name: 'New York HQ', code: 'HQ-NYC', type: 'HQ', address: '100 Enterprise Plaza', city: 'New York', country: 'USA' },
    { name: 'London Office', code: 'BR-LON', type: 'BRANCH', address: '22 Bishopsgate', city: 'London', country: 'UK' },
    { name: 'Dallas Warehouse', code: 'WH-DAL', type: 'WAREHOUSE', address: '500 Logistics Way', city: 'Dallas', country: 'USA' },
  ]);

  const [infraTeam, deskTeam] = await Team.bulkCreate([
    { name: 'Infrastructure & Cloud', description: 'Servers, network, and security', departmentId: itDept.id },
    { name: 'IT Service Desk', description: 'Endpoint provisioning and support', departmentId: itDept.id },
  ]);

  const nextSeq = async (name, prefix) => {
    const seq = await Sequence.findByPk(name);
    seq.current += 1;
    await seq.save();
    return `${prefix}-${String(seq.current).padStart(6, '0')}`;
  };

  const demoUsersSpec = [
    { role: 'IT_ASSET_MANAGER', firstName: 'Maya', lastName: 'Lin', email: 'manager@itam.local', dept: itDept.id, loc: hqLoc.id, team: infraTeam.id },
    { role: 'IT_TECHNICIAN', firstName: 'Devon', lastName: 'Brooks', email: 'tech@itam.local', dept: itDept.id, loc: hqLoc.id, team: deskTeam.id },
    { role: 'PROCUREMENT_OFFICER', firstName: 'Elena', lastName: 'Rostova', email: 'procurement@itam.local', dept: finDept.id, loc: hqLoc.id, team: null },
    { role: 'DEPARTMENT_MANAGER', firstName: 'Marcus', lastName: 'Vance', email: 'deptmanager@itam.local', dept: engDept.id, loc: lonLoc.id, team: null },
    { role: 'EMPLOYEE', firstName: 'Liam', lastName: 'Patel', email: 'employee@itam.local', dept: engDept.id, loc: hqLoc.id, team: null },
    { role: 'AUDITOR', firstName: 'Clara', lastName: 'Chen', email: 'auditor@itam.local', dept: finDept.id, loc: hqLoc.id, team: null },
  ];

  const usersByRole = { SUPER_ADMIN: admin };
  for (const spec of demoUsersSpec) {
    const user = await User.create({
      employeeCode: await nextSeq('employee', 'EMP'),
      firstName: spec.firstName,
      lastName: spec.lastName,
      email: spec.email,
      passwordHash: demoHash,
      roleId: roleByName.get(spec.role).id,
      departmentId: spec.dept,
      locationId: spec.loc,
      teamId: spec.team,
      status: 'ACTIVE',
    });
    usersByRole[spec.role] = user;
    credentialLines.push(`${spec.role}: ${spec.email} / ${demoPass}`);
  }

  await engDept.update({ managerId: usersByRole.DEPARTMENT_MANAGER.id });
  await itDept.update({ managerId: usersByRole.IT_ASSET_MANAGER.id });
  await hrDept.update({ managerId: usersByRole.DEPARTMENT_MANAGER.id });

  const categories = await AssetCategory.findAll();
  const catByCode = new Map(categories.map((c) => [c.code, c]));

  const [dellModel, macModel, monModel, switchModel] = await AssetModel.bulkCreate([
    { name: 'Latitude 7440', manufacturer: 'Dell', modelNumber: 'LAT-7440', categoryId: catByCode.get('LAPTOP').id, specifications: { cpu: 'Core i7', ram: '32GB', storage: '1TB NVMe' } },
    { name: 'MacBook Pro 16 M3', manufacturer: 'Apple', modelNumber: 'MBP16-M3', categoryId: catByCode.get('LAPTOP').id, specifications: { cpu: 'M3 Pro', ram: '36GB', storage: '1TB SSD' } },
    { name: 'UltraSharp U2723QE', manufacturer: 'Dell', modelNumber: 'U2723QE', categoryId: catByCode.get('MONITOR').id, specifications: { size: '27 inch', resolution: '4K' } },
    { name: 'Catalyst 9300-48P', manufacturer: 'Cisco', modelNumber: 'C9300-48P', categoryId: catByCode.get('SWITCH').id, specifications: { ports: 48, poe: true } },
  ]);

  const [dellVendor, appleVendor, ciscoVendor] = await Vendor.bulkCreate([
    { name: 'Dell Technologies', code: 'VND-DELL', email: 'enterprise@dell.example', phone: '+1-800-555-0101', contactName: 'Sarah Jenkins', supportEmail: 'prosupport@dell.example', supportPhone: '+1-800-555-0199', rating: 4.7 },
    { name: 'Apple Enterprise', code: 'VND-AAPL', email: 'business@apple.example', phone: '+1-800-555-0201', contactName: 'Alex Morgan', supportEmail: 'applecare@apple.example', supportPhone: '+1-800-555-0299', rating: 4.9 },
    { name: 'Cisco Systems', code: 'VND-CSCO', email: 'tac@cisco.example', phone: '+1-800-555-0301', contactName: 'Priya Nair', supportEmail: 'tac@cisco.example', supportPhone: '+1-800-555-0399', rating: 4.6 },
  ]);

  await VendorContract.create({
    vendorId: dellVendor.id,
    title: 'Enterprise ProSupport Master Agreement',
    contractNumber: 'CTR-DELL-2026',
    startDate: '2026-01-01',
    endDate: '2028-12-31',
    value: 250000,
    terms: 'Next business day onsite support across HQ and branch offices.',
  });

  const makeAsset = async (opts) => {
    const assetCode = await nextSeq('asset', 'AST');
    const asset = await Asset.create({
      assetCode,
      assetTag: opts.assetTag || assetCode,
      serialNumber: opts.serialNumber,
      name: opts.name,
      categoryId: opts.categoryId,
      modelId: opts.modelId,
      vendorId: opts.vendorId,
      locationId: opts.locationId,
      departmentId: opts.departmentId,
      currentUserId: opts.currentUserId || null,
      purchaseDate: opts.purchaseDate || '2025-06-15',
      purchaseCost: opts.purchaseCost,
      status: opts.status,
      condition: opts.condition || 'GOOD',
      qrToken: randomToken(24),
      usefulLifeYears: 4,
      salvageValue: Math.round(opts.purchaseCost * 0.1),
    });
    await AssetLifecycleHistory.create({
      assetId: asset.id,
      oldStatus: null,
      newStatus: asset.status,
      userId: admin.id,
      reason: 'Initial asset onboarding',
    });
    return asset;
  };

  const asset1 = await makeAsset({
    assetTag: 'ITAM-LT-001',
    serialNumber: 'SN-MBP-88412',
    name: 'MacBook Pro 16 M3 - Liam',
    categoryId: catByCode.get('LAPTOP').id,
    modelId: macModel.id,
    vendorId: appleVendor.id,
    locationId: hqLoc.id,
    departmentId: engDept.id,
    currentUserId: usersByRole.EMPLOYEE.id,
    purchaseCost: 2899,
    status: 'IN_USE',
    condition: 'NEW',
  });

  const asset2 = await makeAsset({
    assetTag: 'ITAM-LT-002',
    serialNumber: 'SN-DELL-44219',
    name: 'Dell Latitude 7440 - Spare',
    categoryId: catByCode.get('LAPTOP').id,
    modelId: dellModel.id,
    vendorId: dellVendor.id,
    locationId: whLoc.id,
    departmentId: itDept.id,
    purchaseCost: 1650,
    status: 'IN_STOCK',
    condition: 'NEW',
  });

  const asset3 = await makeAsset({
    assetTag: 'ITAM-MON-001',
    serialNumber: 'SN-U27-19033',
    name: 'Dell UltraSharp 27" 4K',
    categoryId: catByCode.get('MONITOR').id,
    modelId: monModel.id,
    vendorId: dellVendor.id,
    locationId: lonLoc.id,
    departmentId: engDept.id,
    currentUserId: usersByRole.DEPARTMENT_MANAGER.id,
    purchaseCost: 620,
    status: 'UNDER_REPAIR',
    condition: 'FAIR',
  });

  const asset4 = await makeAsset({
    assetTag: 'ITAM-NET-001',
    serialNumber: 'SN-C9300-7712',
    name: 'Core Floor Switch - NYC',
    categoryId: catByCode.get('SWITCH').id,
    modelId: switchModel.id,
    vendorId: ciscoVendor.id,
    locationId: hqLoc.id,
    departmentId: itDept.id,
    purchaseCost: 4800,
    status: 'IN_USE',
    condition: 'GOOD',
  });

  await AssetAssignment.create({
    assetId: asset1.id,
    userId: usersByRole.EMPLOYEE.id,
    departmentId: engDept.id,
    locationId: hqLoc.id,
    assignedById: usersByRole.IT_ASSET_MANAGER.id,
    status: 'ACTIVE',
    remarks: 'Primary engineering workstation',
  });

  await AssetTransfer.create({
    transferNumber: await nextSeq('transfer', 'TRF'),
    assetId: asset2.id,
    fromLocationId: whLoc.id,
    toLocationId: lonLoc.id,
    fromDepartmentId: itDept.id,
    toDepartmentId: engDept.id,
    toUserId: usersByRole.DEPARTMENT_MANAGER.id,
    requestedById: usersByRole.IT_ASSET_MANAGER.id,
    reason: 'New hire provisioning in London branch',
    status: 'REQUESTED',
  });

  const dayOffset = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const w1 = await Warranty.create({
    warrantyNumber: await nextSeq('warranty', 'WRN'),
    assetId: asset1.id,
    vendorId: appleVendor.id,
    type: 'MANUFACTURER',
    startDate: dayOffset(-340),
    endDate: dayOffset(25),
    coverage: 'AppleCare+ Hardware & Battery',
    supportContact: 'applecare@apple.example',
    status: 'EXPIRING_SOON',
  });

  await Warranty.create({
    warrantyNumber: await nextSeq('warranty', 'WRN'),
    assetId: asset2.id,
    vendorId: dellVendor.id,
    type: 'ONSITE',
    startDate: dayOffset(-60),
    endDate: dayOffset(670),
    coverage: 'Dell ProSupport Plus 3-Year Onsite',
    supportContact: 'prosupport@dell.example',
    status: 'ACTIVE',
  });

  const w3 = await Warranty.create({
    warrantyNumber: await nextSeq('warranty', 'WRN'),
    assetId: asset3.id,
    vendorId: dellVendor.id,
    type: 'MANUFACTURER',
    startDate: dayOffset(-359),
    endDate: dayOffset(6),
    coverage: 'Display Panel & Power Board',
    supportContact: 'prosupport@dell.example',
    status: 'CLAIM_IN_PROGRESS',
  });

  await WarrantyClaim.create({
    claimNumber: await nextSeq('claim', 'CLM'),
    assetId: asset3.id,
    warrantyId: w3.id,
    vendorId: dellVendor.id,
    reportedById: usersByRole.DEPARTMENT_MANAGER.id,
    technicianId: usersByRole.IT_TECHNICIAN.id,
    problem: 'Display flickering intermittently on USB-C input',
    status: 'CLAIM_SUBMITTED',
    verifiedAt: new Date(),
    submittedAt: new Date(),
  });

  await MaintenanceRecord.create({
    recordNumber: await nextSeq('maintenance', 'MNT'),
    assetId: asset3.id,
    maintenanceType: 'CORRECTIVE',
    problem: 'USB-C controller diagnostic and panel swap',
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    technicianId: usersByRole.IT_TECHNICIAN.id,
    vendorId: dellVendor.id,
    startedAt: new Date(),
    cost: 0,
    warrantyCovered: true,
  });

  await MaintenanceRecord.create({
    recordNumber: await nextSeq('maintenance', 'MNT'),
    assetId: asset4.id,
    maintenanceType: 'PREVENTIVE',
    problem: 'Quarterly IOS-XE firmware & fan inspection',
    priority: 'MEDIUM',
    status: 'COMPLETED',
    technicianId: usersByRole.IT_TECHNICIAN.id,
    vendorId: ciscoVendor.id,
    startedAt: new Date(Date.now() - 3 * 3600000),
    completedAt: new Date(),
    cost: 150,
    resolution: 'Firmware updated to recommended release.',
    nextDueAt: new Date(Date.now() + 5 * 86400000),
  });

  await ServiceRequest.create({
    ticketNumber: await nextSeq('ticket', 'TKT'),
    requesterId: usersByRole.EMPLOYEE.id,
    assetId: asset1.id,
    category: 'ACCESSORY',
    priority: 'MEDIUM',
    description: 'Need USB-C multiport docking station for workstation.',
    status: 'OPEN',
    slaDueAt: new Date(Date.now() + SLA_HOURS.MEDIUM * 3600000),
  });

  const pr = await ProcurementRequest.create({
    requestNumber: await nextSeq('procurement', 'PR'),
    requesterId: usersByRole.IT_ASSET_MANAGER.id,
    departmentId: engDept.id,
    vendorId: appleVendor.id,
    title: 'Q2 Engineering Laptops Replenishment',
    justification: 'Buffer stock for planned engineering onboarding',
    status: 'PROCUREMENT_APPROVED',
    totalEstimate: 14495,
    managerApprovedById: usersByRole.DEPARTMENT_MANAGER.id,
    managerApprovedAt: new Date(),
    procurementApprovedById: usersByRole.PROCUREMENT_OFFICER.id,
    procurementApprovedAt: new Date(),
  });

  await ProcurementItem.create({
    requestId: pr.id,
    description: 'MacBook Pro 16 M3 Pro',
    categoryId: catByCode.get('LAPTOP').id,
    modelId: macModel.id,
    quantity: 5,
    unitPrice: 2899,
    taxRate: 0,
  });

  const po = await PurchaseOrder.create({
    poNumber: await nextSeq('purchase_order', 'PO'),
    requestId: pr.id,
    vendorId: appleVendor.id,
    status: 'ISSUED',
    orderDate: new Date().toISOString().slice(0, 10),
    expectedDelivery: dayOffset(14),
    subtotal: 14495,
    taxTotal: 0,
    total: 14495,
    createdById: usersByRole.PROCUREMENT_OFFICER.id,
  });

  await PurchaseOrderItem.create({
    purchaseOrderId: po.id,
    description: 'MacBook Pro 16 M3 Pro',
    categoryId: catByCode.get('LAPTOP').id,
    modelId: macModel.id,
    locationId: hqLoc.id,
    quantity: 5,
    unitPrice: 2899,
    taxRate: 0,
    warrantyMonths: 24,
    unitName: 'MacBook Pro 16 M3',
  });

  const inv1 = await InventoryItem.create({
    sku: await nextSeq('inventory', 'INV'),
    name: 'USB-C 100W Docking Station',
    categoryId: catByCode.get('ACCESSORY').id,
    locationId: hqLoc.id,
    itemType: 'ACCESSORY',
    quantity: 3,
    reorderLevel: 5,
    unitCost: 185,
  });

  await InventoryMovement.create({
    itemId: inv1.id,
    movementType: 'IN',
    quantity: 3,
    reason: 'Opening inventory balance',
    userId: usersByRole.IT_ASSET_MANAGER.id,
    toLocationId: hqLoc.id,
  });

  await AssetRetirement.create({
    retirementNumber: await nextSeq('retirement', 'RET'),
    assetId: asset3.id,
    requestedById: usersByRole.IT_TECHNICIAN.id,
    previousStatus: asset3.status,
    reason: 'Evaluating end-of-life replacement if panel claim fails',
    status: 'REQUESTED',
  });

  void w1;
  return credentialLines;
}

async function seedDatabase({ includeDemo = config.seedDemo, adminPasswordOverride, demoPasswordOverride, writeCredentialsFile = true } = {}) {
  const ctx = await seedCore({ adminPasswordOverride, demoPasswordOverride });
  let lines = ctx.credentialLines;
  if (includeDemo) {
    lines = await seedDemoData(ctx);
  }
  if (writeCredentialsFile && lines.length && !config.isTest) {
    const outPath = path.join(__dirname, '..', '..', 'seed-credentials.txt');
    fs.writeFileSync(outPath, `${lines.join('\n')}\n`, { mode: 0o600 });
    console.log(`Seed credentials written to ${outPath}`);
  }
  return { seeded: true, credentialsCount: lines.length };
}

if (require.main === module) {
  sequelize.authenticate()
    .then(() => sequelize.sync())
    .then(() => seedDatabase())
    .then(() => {
      console.log('Database seeding completed successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Database seeding failed:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase, seedCore };
