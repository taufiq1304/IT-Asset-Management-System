const { Op, fn, col } = require('sequelize');
const {
  Asset, AssetCategory, AssetTransfer, AssetAssignment, Department, Location, User,
  Warranty, WarrantyClaim, MaintenanceRecord, ServiceRequest,
  ProcurementRequest, PurchaseOrder, InventoryItem, AuditLog, Notification,
} = require('../models');
const { roleName, seesFinancials, presentAsset } = require('../utils/access');

async function groupCounts(model, field, where = {}) {
  const rows = await model.findAll({
    where,
    attributes: [field, [fn('COUNT', col('id')), 'count']],
    group: [field],
    raw: true,
  });
  return rows.map((r) => ({ key: r[field] || 'UNKNOWN', count: Number(r.count) }));
}

async function getDashboard(actor, query = {}) {
  const role = roleName(actor);
  const unreadNotifications = await Notification.count({
    where: { userId: actor.id, readAt: { [Op.is]: null } },
  });

  if (role === 'EMPLOYEE') {
    const [assignedAssets, openTickets, recentTickets, notifications] = await Promise.all([
      Asset.findAll({
        where: { currentUserId: actor.id },
        include: [
          { model: AssetCategory, attributes: ['id', 'name'] },
          { model: Location, attributes: ['id', 'name'] },
          { model: Warranty, attributes: ['id', 'warrantyNumber', 'endDate', 'status'] },
        ],
        order: [['updatedAt', 'DESC']],
      }),
      ServiceRequest.count({
        where: { requesterId: actor.id, status: { [Op.notIn]: ['CLOSED', 'RESOLVED'] } },
      }),
      ServiceRequest.findAll({
        where: { requesterId: actor.id },
        include: [{ model: Asset, attributes: ['id', 'assetTag', 'name'] }],
        order: [['createdAt', 'DESC']],
        limit: 8,
      }),
      Notification.findAll({
        where: { userId: actor.id },
        order: [['createdAt', 'DESC']],
        limit: 8,
      }),
    ]);

    const warranties = assignedAssets.flatMap((a) => (a.Warranties || []).map((w) => ({
      ...w.toJSON(),
      assetTag: a.assetTag,
      assetName: a.name,
    })));

    return {
      view: 'EMPLOYEE',
      kpis: {
        assignedAssets: assignedAssets.length,
        pendingAcknowledgement: assignedAssets.filter((a) => a.status === 'ASSIGNED').length,
        openTickets,
        expiringWarranties: warranties.filter((w) => ['EXPIRING_SOON', 'EXPIRED'].includes(w.status)).length,
        unreadNotifications,
      },
      assignedAssets: assignedAssets.map((a) => presentAsset(a, actor)),
      warranties,
      recentTickets,
      notifications,
    };
  }

  const assetWhere = {};
  if (query.departmentId) assetWhere.departmentId = query.departmentId;
  if (query.locationId) assetWhere.locationId = query.locationId;
  if (role === 'DEPARTMENT_MANAGER' && actor.departmentId) {
    assetWhere.departmentId = actor.departmentId;
  }

  const [
    totalAssets,
    assetsByStatus,
    categoryRows,
    warrantyAlerts,
    activeWarranties,
    openClaims,
    openMaintenance,
    openTickets,
    pendingTransfers,
    pendingProcurement,
    lowStockCount,
  ] = await Promise.all([
    Asset.count({ where: assetWhere }),
    groupCounts(Asset, 'status', assetWhere),
    Asset.findAll({
      where: assetWhere,
      attributes: ['categoryId', [fn('COUNT', col('Asset.id')), 'count']],
      include: [{ model: AssetCategory, attributes: ['name'] }],
      group: ['Asset.categoryId', 'AssetCategory.id', 'AssetCategory.name'],
      raw: true,
    }),
    Warranty.findAll({
      where: { status: { [Op.in]: ['EXPIRING_SOON', 'EXPIRED'] } },
      include: [{ model: Asset, attributes: ['id', 'assetTag', 'name'] }],
      order: [['endDate', 'ASC']],
      limit: 10,
    }),
    Warranty.count({ where: { status: 'ACTIVE' } }),
    WarrantyClaim.count({ where: { status: { [Op.notIn]: ['CLOSED', 'REJECTED', 'NOT_ELIGIBLE'] } } }),
    MaintenanceRecord.count({ where: { status: { [Op.in]: ['OPEN', 'IN_PROGRESS', 'WAITING_PARTS'] } } }),
    ServiceRequest.count({ where: { status: { [Op.notIn]: ['CLOSED', 'RESOLVED'] } } }),
    AssetTransfer.count({ where: { status: { [Op.in]: ['REQUESTED', 'APPROVED', 'IN_TRANSIT'] } } }),
    ProcurementRequest.count({ where: { status: { [Op.in]: ['SUBMITTED', 'MANAGER_APPROVED', 'PROCUREMENT_APPROVED'] } } }),
    InventoryItem.count({ where: { [Op.and]: [{ quantity: { [Op.lte]: col('reorderLevel') } }] } }),
  ]);

  const assetsByCategory = categoryRows.map((r) => ({
    category: r['AssetCategory.name'] || 'Uncategorized',
    count: Number(r.count),
  }));

  let financials = null;
  if (seesFinancials(actor)) {
    const [assetCostSum, repairCostSum, poSpendSum] = await Promise.all([
      Asset.sum('purchaseCost', { where: assetWhere }),
      MaintenanceRecord.sum('cost'),
      PurchaseOrder.sum('total', { where: { status: { [Op.ne]: 'CANCELLED' } } }),
    ]);
    financials = {
      totalAssetValue: Math.round((Number(assetCostSum) || 0) * 100) / 100,
      totalRepairCost: Math.round((Number(repairCostSum) || 0) * 100) / 100,
      totalProcurementSpend: Math.round((Number(poSpendSum) || 0) * 100) / 100,
    };
  }

  const assignedCount = assetsByStatus
    .filter((s) => ['ASSIGNED', 'IN_USE'].includes(s.key))
    .reduce((acc, s) => acc + s.count, 0);
  const utilizationRate = totalAssets ? Math.round((assignedCount / totalAssets) * 1000) / 10 : 0;

  const base = {
    view: role === 'SUPER_ADMIN' || role === 'AUDITOR' ? 'ADMIN' : 'MANAGER',
    role,
    kpis: {
      totalAssets,
      assignedAssets: assignedCount,
      utilizationRate,
      activeWarranties,
      expiringWarranties: warrantyAlerts.length,
      openClaims,
      openMaintenance,
      openTickets,
      pendingTransfers,
      pendingProcurement,
      lowStockItems: lowStockCount,
      unreadNotifications,
      ...(financials || {}),
    },
    charts: {
      assetsByStatus,
      assetsByCategory,
      ticketsByPriority: await groupCounts(ServiceRequest, 'priority', { status: { [Op.notIn]: ['CLOSED'] } }),
      maintenanceByType: await groupCounts(MaintenanceRecord, 'maintenanceType'),
    },
    warrantyAlerts,
  };

  if (role === 'SUPER_ADMIN' || role === 'AUDITOR') {
    const [totalUsers, totalDepartments, totalLocations, recentAudits] = await Promise.all([
      User.count(),
      Department.count(),
      Location.count(),
      AuditLog.findAll({
        include: [{ model: User, attributes: ['id', 'firstName', 'lastName', 'email'] }],
        order: [['createdAt', 'DESC']],
        limit: 12,
      }),
    ]);
    base.kpis.totalUsers = totalUsers;
    base.kpis.totalDepartments = totalDepartments;
    base.kpis.totalLocations = totalLocations;
    base.recentAudits = recentAudits;
  } else {
    const [recentTransfers, activeAssignments, recentTickets] = await Promise.all([
      AssetTransfer.findAll({
        include: [{ model: Asset, attributes: ['id', 'assetTag', 'name'] }],
        order: [['createdAt', 'DESC']],
        limit: 8,
      }),
      AssetAssignment.count({ where: { status: 'ACTIVE' } }),
      ServiceRequest.findAll({
        include: [
          { model: User, as: 'requester', attributes: ['id', 'firstName', 'lastName'] },
          { model: Asset, attributes: ['id', 'assetTag', 'name'] },
        ],
        order: [['createdAt', 'DESC']],
        limit: 8,
      }),
    ]);
    base.kpis.activeAssignments = activeAssignments;
    base.recentTransfers = recentTransfers;
    base.recentTickets = recentTickets;
  }

  return base;
}

module.exports = { getDashboard };
