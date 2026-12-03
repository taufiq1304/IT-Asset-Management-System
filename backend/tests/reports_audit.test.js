const request = require('supertest');
const { app, sequelize, initTestDb, loginAs } = require('./helpers');
const { Asset, AuditLog } = require('../src/models');

beforeAll(async () => {
  await initTestDb();
});

afterAll(async () => {
  await sequelize.close();
});

describe('Dashboards, Reports, QR Scan & Audit Logging', () => {
  test('renders role-specific dashboards', async () => {
    const admin = await loginAs('admin@itam.local');
    const emp = await loginAs('employee@itam.local');

    const adminDash = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminDash.status).toBe(200);
    expect(adminDash.body.data.view).toBe('ADMIN');
    expect(adminDash.body.data.kpis.totalAssets).toBeGreaterThan(0);

    const empDash = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${emp.token}`);
    expect(empDash.status).toBe(200);
    expect(empDash.body.data.view).toBe('EMPLOYEE');
  });

  test('QR PNG generation and authenticated QR token scan', async () => {
    const manager = await loginAs('manager@itam.local');
    const asset = await Asset.findOne();

    const qrRes = await request(app)
      .get(`/api/v1/assets/${asset.id}/qr`)
      .set('Authorization', `Bearer ${manager.token}`);
    expect(qrRes.status).toBe(200);
    expect(qrRes.headers['content-type']).toContain('image/png');

    // Public scan without auth is rejected
    const unauthScan = await request(app).get(`/api/v1/assets/scan/${asset.qrToken}`);
    expect(unauthScan.status).toBe(401);

    const authScan = await request(app)
      .get(`/api/v1/assets/scan/${asset.qrToken}`)
      .set('Authorization', `Bearer ${manager.token}`);
    expect(authScan.status).toBe(200);
    expect(authScan.body.data.id).toBe(asset.id);
  });

  test('exports reports in JSON, CSV, XLSX, and PDF formats', async () => {
    const admin = await loginAs('admin@itam.local');

    const jsonRes = await request(app)
      .get('/api/v1/reports/asset-inventory?format=json')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.data.rows.length).toBeGreaterThan(0);

    const csvRes = await request(app)
      .get('/api/v1/reports/depreciation?format=csv')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');

    const xlsxRes = await request(app)
      .get('/api/v1/reports/vendor-performance?format=xlsx')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(xlsxRes.status).toBe(200);
    expect(xlsxRes.headers['content-type']).toContain('spreadsheetml.sheet');

    const pdfRes = await request(app)
      .get('/api/v1/reports/expiring-warranties?format=pdf')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
  });

  test('audit logs are recorded and immutable', async () => {
    const admin = await loginAs('admin@itam.local');
    const logsRes = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.length).toBeGreaterThan(0);

    const logRow = await AuditLog.findOne();
    await expect(logRow.update({ action: 'TAMPERED' })).rejects.toThrow();
    await expect(logRow.destroy()).rejects.toThrow();
  });
});
