const reportService = require('../services/report.service');
const { asyncHandler, ok } = require('../utils/respond');
const { badRequest } = require('../utils/errors');

const listTypes = asyncHandler(async (req, res) => {
  return ok(res, 'Report types retrieved', reportService.REPORT_TYPES);
});

const getReport = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const format = String(req.query.format || 'json').toLowerCase();
  const report = await reportService.generateReportData(type, req.query, req.user);

  if (format === 'json') {
    return ok(res, 'Report generated', report);
  }
  if (format === 'csv') {
    const csv = reportService.toCsv(report);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${type}.csv"`);
    return res.send(csv);
  }
  if (format === 'xlsx' || format === 'excel') {
    const buf = await reportService.toExcelBuffer(report);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${type}.xlsx"`);
    return res.send(Buffer.from(buf));
  }
  if (format === 'pdf') {
    const buf = await reportService.toPdfBuffer(report);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${type}.pdf"`);
    return res.send(buf);
  }
  throw badRequest('Unsupported export format. Use json, csv, xlsx, or pdf.');
});

module.exports = { listTypes, getReport };
