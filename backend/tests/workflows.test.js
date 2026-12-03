const request = require('supertest');
const { app, sequelize, initTestDb, loginAs } = require('./helpers');
const {
  AssetCategory, Vendor, Location, Department, User, Asset, Warranty,
} = require('../src/models');

beforeAll(async () => {
  await initTestDb();
});

afterAll(async () => {
  await sequelize.close();
});

describe('Enterprise Lifecycle & Workflow Tests', () => {
  test('asset assignment, acknowledgement, return, and immutable lifecycle history', async () => {
    const manager = await loginAs('manager@itam.local');
    const employee = await loginAs('employee@itam.local');
    const laptopCat = await AssetCategory.findOne({ where: { code: 'LAPTOP' } });
    const loc = await Location.findOne();

    const created = await request(app)
      .post('/api/v1/assets')
      .set('Authorization', `Bearer ${manager.token}`)
      .send({
        name: 'ThinkPad X1 Carbon Gen 12',
        assetTag: 'TEST-AST-100',
        serialNumber: 'SN-X1-100',
        categoryId: laptopCat.id,
        locationId: loc.id,
        purchaseCost: 2100,
      });
    expect(created.status).toBe(201);
    const assetId = created.body.data.id;

    // Assign to employee
    const assignRes = await request(app)
      .post(`/api/v1/assets/${assetId}/assign`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({ userId: employee.user.id, remarks: 'Onboarding laptop' });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.status).toBe('ASSIGNED');

    // Employee acknowledges receipt -> IN_USE
    const ackRes = await request(app)
      .post(`/api/v1/assets/${assetId}/acknowledge`)
      .set('Authorization', `Bearer ${employee.token}`);
    expect(ackRes.status).toBe(200);
    expect(ackRes.body.data.status).toBe('IN_USE');

    // Return asset -> IN_STOCK
    const returnRes = await request(app)
      .post(`/api/v1/assets/${assetId}/return`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({ condition: 'GOOD', remarks: 'Returned cleanly' });
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.data.status).toBe('IN_STOCK');
    expect(returnRes.body.data.currentUserId).toBeNull();

    // Lifecycle history contains all transitions
    const histRes = await request(app)
      .get(`/api/v1/assets/${assetId}/history`)
      .set('Authorization', `Bearer ${manager.token}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.data.map((h) => h.newStatus)).toEqual(['IN_STOCK', 'ASSIGNED', 'IN_USE', 'IN_STOCK']);
  });

  test('asset transfer workflow (REQUEST -> APPROVE -> DISPATCH -> ACCEPT)', async () => {
    const manager = await loginAs('manager@itam.local');
    const admin = await loginAs('admin@itam.local');
    const tech = await loginAs('tech@itam.local');
    const stockAsset = await Asset.findOne({ where: { status: 'IN_STOCK' } });
    const dept = await Department.findOne({ where: { code: 'FIN' } });
    const loc = await Location.findOne({ where: { code: 'BR-LON' } });

    const reqRes = await request(app)
      .post('/api/v1/assets/transfers')
      .set('Authorization', `Bearer ${manager.token}`)
      .send({
        assetId: stockAsset.id,
        toUserId: tech.user.id,
        toDepartmentId: dept.id,
        toLocationId: loc.id,
        reason: 'Field technician deployment',
      });
    expect(reqRes.status).toBe(201);
    const trfId = reqRes.body.data.id;

    // Requester cannot approve own transfer (unless Super Admin)
    const selfApprove = await request(app)
      .post(`/api/v1/assets/transfers/${trfId}/approve`)
      .set('Authorization', `Bearer ${manager.token}`);
    expect(selfApprove.status).toBe(403);

    const approve = await request(app)
      .post(`/api/v1/assets/transfers/${trfId}/approve`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(approve.status).toBe(200);
    expect(approve.body.data.status).toBe('APPROVED');

    const dispatch = await request(app)
      .post(`/api/v1/assets/transfers/${trfId}/dispatch`)
      .set('Authorization', `Bearer ${manager.token}`);
    expect(dispatch.status).toBe(200);
    expect(dispatch.body.data.status).toBe('IN_TRANSIT');

    const accept = await request(app)
      .post(`/api/v1/assets/transfers/${trfId}/accept`)
      .set('Authorization', `Bearer ${tech.token}`);
    expect(accept.status).toBe(200);
    expect(accept.body.data.status).toBe('ACCEPTED');
  });

  test('warranty expiry scan detects 90/60/30/7 days without duplicate alerts and supports claims', async () => {
    const manager = await loginAs('manager@itam.local');
    const asset = await Asset.findOne();
    const vendor = await Vendor.findOne();

    const soonDate = new Date();
    soonDate.setDate(soonDate.getDate() + 5);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 100);

    const wRes = await request(app)
      .post('/api/v1/warranties')
      .set('Authorization', `Bearer ${manager.token}`)
      .send({
        assetId: asset.id,
        vendorId: vendor.id,
        type: 'EXTENDED',
        startDate: startDate.toISOString().slice(0, 10),
        endDate: soonDate.toISOString().slice(0, 10),
        coverage: 'Full coverage',
      });
    expect(wRes.status).toBe(201);
    expect(wRes.body.data.status).toBe('EXPIRING_SOON');

    // First scan triggers alert; second scan prevents duplicate
    const scan1 = await request(app)
      .post('/api/v1/warranties/scan-expiry')
      .set('Authorization', `Bearer ${manager.token}`);
    expect(scan1.status).toBe(200);
    expect(scan1.body.data.alerts).toBeGreaterThanOrEqual(1);

    const scan2 = await request(app)
      .post('/api/v1/warranties/scan-expiry')
      .set('Authorization', `Bearer ${manager.token}`);
    expect(scan2.status).toBe(200);
    expect(scan2.body.data.alerts).toBe(0);

    // Warranty claim workflow
    const claimRes = await request(app)
      .post('/api/v1/warranties/claims')
      .set('Authorization', `Bearer ${manager.token}`)
      .send({
        assetId: asset.id,
        warrantyId: wRes.body.data.id,
        problem: 'Battery swelling detected',
      });
    expect(claimRes.status).toBe(201);
    const claimId = claimRes.body.data.id;

    for (const nextStatus of ['VERIFICATION', 'ELIGIBLE', 'CLAIM_SUBMITTED', 'VENDOR_RESPONSE', 'APPROVED', 'REPAIR_REPLACEMENT', 'RETURNED', 'CLOSED']) {
      const tr = await request(app)
        .post(`/api/v1/warranties/claims/${claimId}/transition`)
        .set('Authorization', `Bearer ${manager.token}`)
        .send({ status: nextStatus, resolution: nextStatus === 'CLOSED' ? 'Battery replaced under warranty' : undefined });
      expect(tr.status).toBe(200);
      expect(tr.body.data.status).toBe(nextStatus);
    }
  });

  test('maintenance workflow updates asset status and computes analytics', async () => {
    const tech = await loginAs('tech@itam.local');
    const asset = await Asset.findOne({ where: { status: 'IN_USE' } });

    const createRes = await request(app)
      .post('/api/v1/operations/maintenance')
      .set('Authorization', `Bearer ${tech.token}`)
      .send({
        assetId: asset.id,
        maintenanceType: 'CORRECTIVE',
        problem: 'Keyboard keys unresponsive',
        priority: 'HIGH',
      });
    expect(createRes.status).toBe(201);
    const mntId = createRes.body.data.id;

    const startRes = await request(app)
      .put(`/api/v1/operations/maintenance/${mntId}`)
      .set('Authorization', `Bearer ${tech.token}`)
      .send({ status: 'IN_PROGRESS' });
    expect(startRes.status).toBe(200);

    const midAsset = await Asset.findByPk(asset.id);
    expect(midAsset.status).toBe('UNDER_REPAIR');

    const doneRes = await request(app)
      .put(`/api/v1/operations/maintenance/${mntId}`)
      .set('Authorization', `Bearer ${tech.token}`)
      .send({ status: 'COMPLETED', cost: 125.5, resolution: 'Replaced keyboard assembly' });
    expect(doneRes.status).toBe(200);

    const restoredAsset = await Asset.findByPk(asset.id);
    expect(restoredAsset.status).toBe('IN_USE');

    const analytics = await request(app)
      .get('/api/v1/operations/maintenance/analytics')
      .set('Authorization', `Bearer ${tech.token}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.data.repairCount).toBeGreaterThanOrEqual(1);
    expect(analytics.body.data.problematicModels).toBeDefined();
    expect(analytics.body.data.problematicVendors).toBeDefined();
  });

  test('procurement approval & PO receiving automatically creates assets and warranties', async () => {
    const manager = await loginAs('manager@itam.local');
    const deptMgr = await loginAs('deptmanager@itam.local');
    const proc = await loginAs('procurement@itam.local');
    const engDept = await Department.findOne({ where: { code: 'ENG' } });
    const laptopCat = await AssetCategory.findOne({ where: { code: 'LAPTOP' } });
    const vendor = await Vendor.findOne();
    const loc = await Location.findOne();

    const prRes = await request(app)
      .post('/api/v1/procurement/requests')
      .set('Authorization', `Bearer ${manager.token}`)
      .send({
        title: 'Test Server & Laptop Batch',
        justification: 'Lab expansion',
        departmentId: engDept.id,
        vendorId: vendor.id,
        submit: true,
        items: [{ description: 'Lab Workstation', categoryId: laptopCat.id, quantity: 2, unitPrice: 1500, taxRate: 10 }],
      });
    expect(prRes.status).toBe(201);
    const prId = prRes.body.data.id;

    const mgrApprove = await request(app)
      .post(`/api/v1/procurement/requests/${prId}/manager-approve`)
      .set('Authorization', `Bearer ${deptMgr.token}`);
    expect(mgrApprove.status).toBe(200);
    expect(mgrApprove.body.data.status).toBe('MANAGER_APPROVED');

    const procApprove = await request(app)
      .post(`/api/v1/procurement/requests/${prId}/procurement-approve`)
      .set('Authorization', `Bearer ${proc.token}`);
    expect(procApprove.status).toBe(200);
    expect(procApprove.body.data.status).toBe('PROCUREMENT_APPROVED');

    const poRes = await request(app)
      .post('/api/v1/procurement/orders')
      .set('Authorization', `Bearer ${proc.token}`)
      .send({
        requestId: prId,
        vendorId: vendor.id,
        items: [{
          description: 'Lab Workstation',
          categoryId: laptopCat.id,
          locationId: loc.id,
          quantity: 2,
          unitPrice: 1500,
          taxRate: 10,
          warrantyMonths: 12,
        }],
      });
    expect(poRes.status).toBe(201);
    const poId = poRes.body.data.id;

    const issueRes = await request(app)
      .post(`/api/v1/procurement/orders/${poId}/issue`)
      .set('Authorization', `Bearer ${proc.token}`);
    expect(issueRes.status).toBe(200);

    const receiveRes = await request(app)
      .post(`/api/v1/procurement/orders/${poId}/receive`)
      .set('Authorization', `Bearer ${proc.token}`)
      .send({ invoiceNumber: 'INV-99881' });
    expect(receiveRes.status).toBe(200);
    expect(receiveRes.body.data.assetIds.length).toBe(2);

    const createdWarranties = await Warranty.count({ where: { assetId: receiveRes.body.data.assetIds } });
    expect(createdWarranties).toBe(2);
  });

  test('ITSM ticket workflow and retirement/disposal workflow', async () => {
    const employee = await loginAs('employee@itam.local');
    const tech = await loginAs('tech@itam.local');
    const manager = await loginAs('manager@itam.local');
    const admin = await loginAs('admin@itam.local');

    // Ticket workflow
    const tktRes = await request(app)
      .post('/api/v1/operations/tickets')
      .set('Authorization', `Bearer ${employee.token}`)
      .send({ category: 'SOFTWARE', priority: 'HIGH', description: 'Need JetBrains license' });
    expect(tktRes.status).toBe(201);
    const tktId = tktRes.body.data.id;

    const assignTkt = await request(app)
      .post(`/api/v1/operations/tickets/${tktId}/transition`)
      .set('Authorization', `Bearer ${tech.token}`)
      .send({ status: 'ASSIGNED', technicianId: tech.user.id });
    expect(assignTkt.status).toBe(200);

    const resolveTkt = await request(app)
      .post(`/api/v1/operations/tickets/${tktId}/transition`)
      .set('Authorization', `Bearer ${tech.token}`)
      .send({ status: 'RESOLVED', resolution: 'License provisioned' });
    expect(resolveTkt.status).toBe(200);

    const closeTkt = await request(app)
      .post(`/api/v1/operations/tickets/${tktId}/transition`)
      .set('Authorization', `Bearer ${employee.token}`)
      .send({ status: 'CLOSED' });
    expect(closeTkt.status).toBe(200);

    // Retirement & disposal workflow
    const stockAsset = await Asset.findOne({ where: { status: 'IN_STOCK' } });
    const retReq = await request(app)
      .post('/api/v1/operations/retirements')
      .set('Authorization', `Bearer ${manager.token}`)
      .send({ assetId: stockAsset.id, reason: 'End of useful life' });
    expect(retReq.status).toBe(201);
    const retId = retReq.body.data.id;

    const retApprove = await request(app)
      .post(`/api/v1/operations/retirements/${retId}/approve`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(retApprove.status).toBe(200);
    expect(retApprove.body.data.status).toBe('APPROVED');

    const retWipe = await request(app)
      .post(`/api/v1/operations/retirements/${retId}/verify-wipe`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({ remarks: 'NIST 800-88 wipe verified' });
    expect(retWipe.status).toBe(200);
    expect(retWipe.body.data.status).toBe('DATA_WIPED');

    const retDispose = await request(app)
      .post(`/api/v1/operations/retirements/${retId}/dispose`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({ disposalMethod: 'Certified Recycling', certificateNumber: 'CERT-2026-001' });
    expect(retDispose.status).toBe(200);
    expect(retDispose.body.data.status).toBe('DISPOSED');

    const finalAsset = await Asset.findByPk(stockAsset.id);
    expect(finalAsset.status).toBe('DISPOSED');
  });
});
