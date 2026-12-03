const { Op } = require('sequelize');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const {
  Asset, AssetCategory, AssetModel, AssetAssignment, AssetLifecycleHistory, AssetRetirement,
  Warranty, WarrantyClaim, MaintenanceRecord, ServiceRequest, ProcurementRequest, PurchaseOrder,
  Vendor, Department, Location, User, AuditLog,
} = require('../models');
const { badRequest, forbidden } = require('../utils/errors');
const { money, daysBetween } = require('../utils/query');
const { seesFinancials } = require('../utils/access');

const REPORT_TYPES = [
  'asset-inventory',
  'asset-assignments',
  'asset-lifecycle',
  'warranties',
  'expiring-warranties',
  'warranty-claims',
  'maintenance',
  'repair-costs',
  'procurement',
  'vendor-performance',
  'asset-utilization',
  'depreciation',
  'retirements',
  'tickets',
  'audit-logs',
];

function fmtDate(val) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toISOString().slice(0, 10);
}

function dateRange(query, field = 'createdAt') {
  if (!query.fromDate && !query.toDate) return {};
  const cond = {};
  if (query.fromDate) cond[Op.gte] = new Date(query.fromDate);
  if (query.toDate) cond[Op.lte] = new Date(`${String(query.toDate).slice(0, 10)}T23:59:59.999Z`);
  return { [field]: cond };
}

async function generateReportData(type, query = {}, actor) {
  if (!REPORT_TYPES.includes(type)) throw badRequest(`Unknown report type: ${type}`);
  if (type === 'audit-logs' && !actor.permissions.has('AUDIT_VIEW')) throw forbidden();

  const showCost = seesFinancials(actor);

  switch (type) {
    case 'asset-inventory': {
      const where = { ...dateRange(query, 'createdAt') };
      if (query.status) where.status = query.status;
      if (query.categoryId) where.categoryId = query.categoryId;
      if (query.locationId) where.locationId = query.locationId;
      if (query.departmentId) where.departmentId = query.departmentId;
      const rows = await Asset.findAll({
        where,
        include: [
          { model: AssetCategory, attributes: ['name'] },
          { model: AssetModel, attributes: ['name'] },
          { model: Department, attributes: ['name'] },
          { model: Location, attributes: ['name'] },
          { model: User, as: 'currentUser', attributes: ['firstName', 'lastName', 'email'] },
        ],
        order: [['assetCode', 'ASC']],
      });
      return {
        title: 'Asset Inventory Report',
        columns: [
          { key: 'assetCode', label: 'Asset Code' },
          { key: 'assetTag', label: 'Asset Tag' },
          { key: 'name', label: 'Name' },
          { key: 'category', label: 'Category' },
          { key: 'model', label: 'Model' },
          { key: 'serialNumber', label: 'Serial Number' },
          { key: 'status', label: 'Status' },
          { key: 'condition', label: 'Condition' },
          { key: 'department', label: 'Department' },
          { key: 'location', label: 'Location' },
          { key: 'assignee', label: 'Current User' },
          ...(showCost ? [{ key: 'purchaseCost', label: 'Purchase Cost' }] : []),
        ],
        rows: rows.map((r) => ({
          assetCode: r.assetCode,
          assetTag: r.assetTag,
          name: r.name,
          category: r.AssetCategory?.name || '',
          model: r.AssetModel?.name || '',
          serialNumber: r.serialNumber || '',
          status: r.status,
          condition: r.condition,
          department: r.Department?.name || '',
          location: r.Location?.name || '',
          assignee: r.currentUser ? `${r.currentUser.firstName} ${r.currentUser.lastName}` : '',
          ...(showCost ? { purchaseCost: r.purchaseCost ?? 0 } : {}),
        })),
      };
    }

    case 'asset-assignments': {
      const where = { ...dateRange(query, 'assignedAt') };
      if (query.status) where.status = query.status;
      const rows = await AssetAssignment.findAll({
        where,
        include: [
          { model: Asset, attributes: ['assetTag', 'name'] },
          { model: User, as: 'assignee', attributes: ['firstName', 'lastName', 'email'] },
          { model: Department, attributes: ['name'] },
          { model: Location, attributes: ['name'] },
        ],
        order: [['assignedAt', 'DESC']],
      });
      return {
        title: 'Asset Assignments Report',
        columns: [
          { key: 'assetTag', label: 'Asset Tag' },
          { key: 'assetName', label: 'Asset Name' },
          { key: 'assignee', label: 'Assignee' },
          { key: 'department', label: 'Department' },
          { key: 'location', label: 'Location' },
          { key: 'status', label: 'Status' },
          { key: 'assignedAt', label: 'Assigned Date' },
          { key: 'expectedReturnAt', label: 'Expected Return' },
          { key: 'returnedAt', label: 'Returned Date' },
          { key: 'returnCondition', label: 'Return Condition' },
        ],
        rows: rows.map((r) => ({
          assetTag: r.Asset?.assetTag || '',
          assetName: r.Asset?.name || '',
          assignee: r.assignee ? `${r.assignee.firstName} ${r.assignee.lastName}` : '',
          department: r.Department?.name || '',
          location: r.Location?.name || '',
          status: r.status,
          assignedAt: fmtDate(r.assignedAt),
          expectedReturnAt: fmtDate(r.expectedReturnAt),
          returnedAt: fmtDate(r.returnedAt),
          returnCondition: r.returnCondition || '',
        })),
      };
    }

    case 'asset-lifecycle': {
      const where = { ...dateRange(query, 'createdAt') };
      if (query.assetId) where.assetId = query.assetId;
      const rows = await AssetLifecycleHistory.findAll({
        where,
        include: [
          { model: Asset, attributes: ['assetTag', 'name'] },
          { model: User, attributes: ['firstName', 'lastName'] },
        ],
        order: [['createdAt', 'DESC']],
      });
      return {
        title: 'Asset Lifecycle History Report',
        columns: [
          { key: 'assetTag', label: 'Asset Tag' },
          { key: 'assetName', label: 'Asset Name' },
          { key: 'oldStatus', label: 'Old Status' },
          { key: 'newStatus', label: 'New Status' },
          { key: 'actor', label: 'Changed By' },
          { key: 'reason', label: 'Reason' },
          { key: 'createdAt', label: 'Timestamp' },
        ],
        rows: rows.map((r) => ({
          assetTag: r.Asset?.assetTag || '',
          assetName: r.Asset?.name || '',
          oldStatus: r.oldStatus || 'INITIAL',
          newStatus: r.newStatus,
          actor: r.User ? `${r.User.firstName} ${r.User.lastName}` : 'System',
          reason: r.reason || '',
          createdAt: new Date(r.createdAt).toISOString(),
        })),
      };
    }

    case 'warranties':
    case 'expiring-warranties': {
      const where = {};
      if (type === 'expiring-warranties') {
        const horizon = Number(query.days || 90);
        const targetDate = new Date();
        targetDate.setDate(targetDate.getDate() + horizon);
        where.status = { [Op.in]: ['EXPIRING_SOON', 'ACTIVE', 'EXPIRED'] };
        where.endDate = { [Op.lte]: targetDate.toISOString().slice(0, 10) };
      } else if (query.status) {
        where.status = query.status;
      }
      const rows = await Warranty.findAll({
        where,
        include: [
          { model: Asset, attributes: ['assetTag', 'name'] },
          { model: Vendor, attributes: ['name'] },
        ],
        order: [['endDate', 'ASC']],
      });
      return {
        title: type === 'expiring-warranties' ? 'Expiring Warranties Report' : 'Warranty Register Report',
        columns: [
          { key: 'warrantyNumber', label: 'Warranty #' },
          { key: 'assetTag', label: 'Asset Tag' },
          { key: 'assetName', label: 'Asset Name' },
          { key: 'vendor', label: 'Provider' },
          { key: 'type', label: 'Type' },
          { key: 'startDate', label: 'Start Date' },
          { key: 'endDate', label: 'End Date' },
          { key: 'daysRemaining', label: 'Days Remaining' },
          { key: 'status', label: 'Status' },
        ],
        rows: rows.map((r) => ({
          warrantyNumber: r.warrantyNumber,
          assetTag: r.Asset?.assetTag || '',
          assetName: r.Asset?.name || '',
          vendor: r.Vendor?.name || '',
          type: r.type,
          startDate: fmtDate(r.startDate),
          endDate: fmtDate(r.endDate),
          daysRemaining: daysBetween(new Date(), r.endDate),
          status: r.status,
        })),
      };
    }

    case 'warranty-claims': {
      const rows = await WarrantyClaim.findAll({
        where: dateRange(query, 'reportedAt'),
        include: [
          { model: Asset, attributes: ['assetTag', 'name'] },
          { model: Warranty, attributes: ['warrantyNumber'] },
          { model: Vendor, attributes: ['name'] },
          { model: User, as: 'reporter', attributes: ['firstName', 'lastName'] },
        ],
        order: [['reportedAt', 'DESC']],
      });
      return {
        title: 'Warranty Claims Report',
        columns: [
          { key: 'claimNumber', label: 'Claim #' },
          { key: 'warrantyNumber', label: 'Warranty #' },
          { key: 'assetTag', label: 'Asset Tag' },
          { key: 'vendor', label: 'Vendor' },
          { key: 'status', label: 'Status' },
          { key: 'reportedAt', label: 'Reported' },
          { key: 'closedAt', label: 'Closed' },
          { key: 'cost', label: 'Cost' },
          { key: 'resolution', label: 'Resolution' },
        ],
        rows: rows.map((r) => ({
          claimNumber: r.claimNumber,
          warrantyNumber: r.Warranty?.warrantyNumber || '',
          assetTag: r.Asset?.assetTag || '',
          vendor: r.Vendor?.name || '',
          status: r.status,
          reportedAt: fmtDate(r.reportedAt),
          closedAt: fmtDate(r.closedAt),
          cost: r.cost ?? 0,
          resolution: r.resolution || '',
        })),
      };
    }

    case 'maintenance':
    case 'repair-costs': {
      const where = { ...dateRange(query, 'createdAt') };
      if (query.status) where.status = query.status;
      const rows = await MaintenanceRecord.findAll({
        where,
        include: [
          { model: Asset, attributes: ['assetTag', 'name'] },
          { model: Vendor, attributes: ['name'] },
          { model: User, as: 'technician', attributes: ['firstName', 'lastName'] },
        ],
        order: [['createdAt', 'DESC']],
      });
      return {
        title: type === 'repair-costs' ? 'Repair Cost Analysis Report' : 'Maintenance & Repair Report',
        columns: [
          { key: 'recordNumber', label: 'Record #' },
          { key: 'assetTag', label: 'Asset Tag' },
          { key: 'assetName', label: 'Asset Name' },
          { key: 'maintenanceType', label: 'Type' },
          { key: 'priority', label: 'Priority' },
          { key: 'status', label: 'Status' },
          { key: 'technician', label: 'Technician' },
          { key: 'vendor', label: 'Vendor' },
          { key: 'warrantyCovered', label: 'Warranty Covered' },
          { key: 'cost', label: 'Cost' },
          { key: 'completedAt', label: 'Completed' },
        ],
        rows: rows.map((r) => ({
          recordNumber: r.recordNumber,
          assetTag: r.Asset?.assetTag || '',
          assetName: r.Asset?.name || '',
          maintenanceType: r.maintenanceType,
          priority: r.priority,
          status: r.status,
          technician: r.technician ? `${r.technician.firstName} ${r.technician.lastName}` : '',
          vendor: r.Vendor?.name || '',
          warrantyCovered: r.warrantyCovered ? 'Yes' : 'No',
          cost: r.cost ?? 0,
          completedAt: fmtDate(r.completedAt),
        })),
      };
    }

    case 'procurement': {
      const rows = await PurchaseOrder.findAll({
        where: dateRange(query, 'createdAt'),
        include: [
          { model: Vendor, attributes: ['name'] },
          { model: ProcurementRequest, attributes: ['requestNumber', 'title'] },
        ],
        order: [['createdAt', 'DESC']],
      });
      return {
        title: 'Procurement & Purchase Orders Report',
        columns: [
          { key: 'poNumber', label: 'PO #' },
          { key: 'requestNumber', label: 'PR #' },
          { key: 'vendor', label: 'Vendor' },
          { key: 'status', label: 'Status' },
          { key: 'orderDate', label: 'Order Date' },
          { key: 'subtotal', label: 'Subtotal' },
          { key: 'taxTotal', label: 'Tax' },
          { key: 'total', label: 'Total' },
          { key: 'invoiceNumber', label: 'Invoice #' },
        ],
        rows: rows.map((r) => ({
          poNumber: r.poNumber,
          requestNumber: r.ProcurementRequest?.requestNumber || '',
          vendor: r.Vendor?.name || '',
          status: r.status,
          orderDate: fmtDate(r.orderDate),
          subtotal: r.subtotal ?? 0,
          taxTotal: r.taxTotal ?? 0,
          total: r.total ?? 0,
          invoiceNumber: r.invoiceNumber || '',
        })),
      };
    }

    case 'vendor-performance': {
      const vendors = await Vendor.findAll({ order: [['name', 'ASC']] });
      const [claims, repairs, orders, assets] = await Promise.all([
        WarrantyClaim.findAll({ attributes: ['vendorId', 'status', 'cost', 'reportedAt', 'closedAt'] }),
        MaintenanceRecord.findAll({ attributes: ['vendorId', 'cost'] }),
        PurchaseOrder.findAll({ attributes: ['vendorId', 'total'] }),
        Asset.findAll({ attributes: ['vendorId'] }),
      ]);
      return {
        title: 'Vendor Performance Report',
        columns: [
          { key: 'code', label: 'Vendor Code' },
          { key: 'name', label: 'Vendor Name' },
          { key: 'assets', label: 'Assets Supplied' },
          { key: 'orders', label: 'PO Count' },
          { key: 'purchaseTotal', label: 'Total Spend' },
          { key: 'claims', label: 'Claims' },
          { key: 'approvedClaims', label: 'Approved Claims' },
          { key: 'repairCost', label: 'Repair Cost' },
          { key: 'rating', label: 'Rating' },
        ],
        rows: vendors.map((v) => {
          const vClaims = claims.filter((c) => c.vendorId === v.id);
          const vRepairs = repairs.filter((r) => r.vendorId === v.id);
          const vOrders = orders.filter((o) => o.vendorId === v.id);
          return {
            code: v.code,
            name: v.name,
            assets: assets.filter((a) => a.vendorId === v.id).length,
            orders: vOrders.length,
            purchaseTotal: money(vOrders.reduce((s, o) => s + Number(o.total || 0), 0)),
            claims: vClaims.length,
            approvedClaims: vClaims.filter((c) => ['APPROVED', 'REPAIR_REPLACEMENT', 'RETURNED', 'CLOSED'].includes(c.status)).length,
            repairCost: money(vRepairs.reduce((s, r) => s + Number(r.cost || 0), 0)),
            rating: v.rating ?? '',
          };
        }),
      };
    }

    case 'asset-utilization': {
      const categories = await AssetCategory.findAll({ order: [['name', 'ASC']] });
      const assets = await Asset.findAll({ attributes: ['categoryId', 'status'] });
      return {
        title: 'Asset Utilization Report',
        columns: [
          { key: 'category', label: 'Category' },
          { key: 'total', label: 'Total Assets' },
          { key: 'inUse', label: 'Assigned / In Use' },
          { key: 'inStock', label: 'In Stock' },
          { key: 'underRepair', label: 'Under Repair' },
          { key: 'retiredDisposed', label: 'Retired / Disposed' },
          { key: 'utilizationPct', label: 'Utilization %' },
        ],
        rows: categories.map((cat) => {
          const list = assets.filter((a) => a.categoryId === cat.id);
          const inUse = list.filter((a) => ['ASSIGNED', 'IN_USE'].includes(a.status)).length;
          const inStock = list.filter((a) => a.status === 'IN_STOCK').length;
          const underRepair = list.filter((a) => a.status === 'UNDER_REPAIR').length;
          const retiredDisposed = list.filter((a) => ['RETIRED', 'DISPOSED'].includes(a.status)).length;
          const pct = list.length ? Math.round((inUse / list.length) * 1000) / 10 : 0;
          return {
            category: cat.name,
            total: list.length,
            inUse,
            inStock,
            underRepair,
            retiredDisposed,
            utilizationPct: `${pct}%`,
          };
        }),
      };
    }

    case 'depreciation': {
      const rows = await Asset.findAll({
        include: [{ model: AssetCategory, attributes: ['name'] }],
        order: [['assetCode', 'ASC']],
      });
      const now = new Date();
      return {
        title: 'Asset Depreciation Report (Straight-Line)',
        columns: [
          { key: 'assetCode', label: 'Asset Code' },
          { key: 'assetTag', label: 'Asset Tag' },
          { key: 'name', label: 'Name' },
          { key: 'category', label: 'Category' },
          { key: 'purchaseDate', label: 'Purchase Date' },
          { key: 'purchaseCost', label: 'Purchase Cost' },
          { key: 'salvageValue', label: 'Salvage Value' },
          { key: 'usefulLifeYears', label: 'Useful Life (Yrs)' },
          { key: 'accumulatedDepreciation', label: 'Accumulated Depreciation' },
          { key: 'bookValue', label: 'Current Book Value' },
        ],
        rows: rows.map((a) => {
          const cost = Number(a.purchaseCost || 0);
          const salvage = Number(a.salvageValue || 0);
          const life = Math.max(1, Number(a.usefulLifeYears || 4));
          const yearsElapsed = a.purchaseDate ? Math.max(0, (now - new Date(a.purchaseDate)) / (365.25 * 86400000)) : 0;
          const annual = Math.max(0, (cost - salvage) / life);
          const accumulated = Math.min(Math.max(0, cost - salvage), money(annual * yearsElapsed));
          const bookValue = money(Math.max(salvage, cost - accumulated));
          return {
            assetCode: a.assetCode,
            assetTag: a.assetTag,
            name: a.name,
            category: a.AssetCategory?.name || '',
            purchaseDate: fmtDate(a.purchaseDate),
            purchaseCost: money(cost),
            salvageValue: money(salvage),
            usefulLifeYears: life,
            accumulatedDepreciation: accumulated,
            bookValue,
          };
        }),
      };
    }

    case 'retirements': {
      const rows = await AssetRetirement.findAll({
        where: dateRange(query, 'createdAt'),
        include: [
          { model: Asset, attributes: ['assetTag', 'name'] },
          { model: User, as: 'requestedBy', attributes: ['firstName', 'lastName'] },
          { model: User, as: 'approvedBy', attributes: ['firstName', 'lastName'] },
          { model: Vendor, as: 'disposalVendor', attributes: ['name'] },
        ],
        order: [['createdAt', 'DESC']],
      });
      return {
        title: 'Retirement & Disposal Report',
        columns: [
          { key: 'retirementNumber', label: 'Retirement #' },
          { key: 'assetTag', label: 'Asset Tag' },
          { key: 'assetName', label: 'Asset Name' },
          { key: 'status', label: 'Status' },
          { key: 'dataWipeStatus', label: 'Data Wipe' },
          { key: 'disposalMethod', label: 'Disposal Method' },
          { key: 'disposalVendor', label: 'Disposal Vendor' },
          { key: 'certificateNumber', label: 'Certificate #' },
          { key: 'retirementDate', label: 'Retirement Date' },
        ],
        rows: rows.map((r) => ({
          retirementNumber: r.retirementNumber,
          assetTag: r.Asset?.assetTag || '',
          assetName: r.Asset?.name || '',
          status: r.status,
          dataWipeStatus: r.dataWipeStatus,
          disposalMethod: r.disposalMethod || '',
          disposalVendor: r.disposalVendor?.name || '',
          certificateNumber: r.certificateNumber || '',
          retirementDate: fmtDate(r.retirementDate),
        })),
      };
    }

    case 'tickets': {
      const rows = await ServiceRequest.findAll({
        where: dateRange(query, 'openedAt'),
        include: [
          { model: User, as: 'requester', attributes: ['firstName', 'lastName'] },
          { model: User, as: 'technician', attributes: ['firstName', 'lastName'] },
          { model: Asset, attributes: ['assetTag'] },
        ],
        order: [['openedAt', 'DESC']],
      });
      return {
        title: 'IT Service Requests Report',
        columns: [
          { key: 'ticketNumber', label: 'Ticket #' },
          { key: 'category', label: 'Category' },
          { key: 'priority', label: 'Priority' },
          { key: 'status', label: 'Status' },
          { key: 'requester', label: 'Requester' },
          { key: 'technician', label: 'Technician' },
          { key: 'assetTag', label: 'Asset Tag' },
          { key: 'openedAt', label: 'Opened' },
          { key: 'slaDueAt', label: 'SLA Due' },
          { key: 'resolvedAt', label: 'Resolved' },
        ],
        rows: rows.map((r) => ({
          ticketNumber: r.ticketNumber,
          category: r.category,
          priority: r.priority,
          status: r.status,
          requester: r.requester ? `${r.requester.firstName} ${r.requester.lastName}` : '',
          technician: r.technician ? `${r.technician.firstName} ${r.technician.lastName}` : '',
          assetTag: r.Asset?.assetTag || '',
          openedAt: fmtDate(r.openedAt),
          slaDueAt: fmtDate(r.slaDueAt),
          resolvedAt: fmtDate(r.resolvedAt),
        })),
      };
    }

    case 'audit-logs': {
      const rows = await AuditLog.findAll({
        where: dateRange(query, 'createdAt'),
        include: [{ model: User, attributes: ['firstName', 'lastName', 'email'] }],
        order: [['createdAt', 'DESC']],
        limit: 1000,
      });
      return {
        title: 'Audit Trail Report',
        columns: [
          { key: 'createdAt', label: 'Timestamp' },
          { key: 'actor', label: 'Actor' },
          { key: 'action', label: 'Action' },
          { key: 'entityType', label: 'Entity' },
          { key: 'entityId', label: 'Record ID' },
          { key: 'ipAddress', label: 'IP Address' },
        ],
        rows: rows.map((r) => ({
          createdAt: new Date(r.createdAt).toISOString(),
          actor: r.User ? `${r.User.firstName} ${r.User.lastName} (${r.User.email})` : 'Anonymous/System',
          action: r.action,
          entityType: r.entityType,
          entityId: r.entityId || '',
          ipAddress: r.ipAddress || '',
        })),
      };
    }

    default:
      throw badRequest('Unsupported report type');
  }
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function toCsv(report) {
  const header = report.columns.map((c) => escapeCsvCell(c.label)).join(',');
  const lines = report.rows.map((row) => report.columns.map((c) => escapeCsvCell(row[c.key])).join(','));
  return [header, ...lines].join('\r\n');
}

async function toExcelBuffer(report) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'IT Asset Lifecycle System';
  wb.created = new Date();
  const ws = wb.addWorksheet(report.title.slice(0, 31));
  ws.columns = report.columns.map((c) => ({ header: c.label, key: c.key, width: 22 }));
  ws.getRow(1).font = { bold: true };
  report.rows.forEach((row) => ws.addRow(row));
  return wb.xlsx.writeBuffer();
}

function toPdfBuffer(report) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).text(report.title, { align: 'left' });
    doc.fontSize(9).fillColor('#555555').text(`Generated at: ${new Date().toISOString()}   |   Total rows: ${report.rows.length}`);
    doc.moveDown(0.8);

    const cols = report.columns.slice(0, 8);
    const colWidth = Math.floor((doc.page.width - 72) / Math.max(1, cols.length));

    doc.fontSize(8).fillColor('#000000');
    const headerY = doc.y;
    cols.forEach((c, idx) => {
      doc.font('Helvetica-Bold').text(c.label, 36 + idx * colWidth, headerY, { width: colWidth - 4, ellipsis: true });
    });
    doc.moveDown(0.5);
    doc.moveTo(36, doc.y).lineTo(doc.page.width - 36, doc.y).strokeColor('#cccccc').stroke();
    doc.moveDown(0.4);

    doc.font('Helvetica');
    const maxRows = report.rows.slice(0, 250);
    for (const row of maxRows) {
      if (doc.y > doc.page.height - 60) {
        doc.addPage();
      }
      const rowY = doc.y;
      cols.forEach((c, idx) => {
        doc.text(String(row[c.key] ?? ''), 36 + idx * colWidth, rowY, { width: colWidth - 4, height: 14, ellipsis: true });
      });
      doc.moveDown(0.35);
    }
    doc.end();
  });
}

module.exports = {
  REPORT_TYPES,
  generateReportData,
  toCsv,
  toExcelBuffer,
  toPdfBuffer,
};
