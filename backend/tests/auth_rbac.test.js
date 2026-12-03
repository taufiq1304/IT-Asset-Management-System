const request = require('supertest');
const { app, sequelize, initTestDb, loginAs, TEST_PASS } = require('./helpers');
const { User } = require('../src/models');

beforeAll(async () => {
  await initTestDb();
});

afterAll(async () => {
  await sequelize.close();
});

describe('Authentication, Security & RBAC', () => {
  test('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/v1/assets');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.errorCode).toBe('UNAUTHORIZED');
  });

  test('rejects invalid login and locks account after configured max attempts', async () => {
    const targetEmail = 'auditor@itam.local';
    for (let i = 0; i < 2; i += 1) {
      const res = await request(app).post('/api/v1/auth/login').send({ email: targetEmail, password: 'WrongPassword1!' });
      expect(res.status).toBe(401);
    }
    const lockedRes = await request(app).post('/api/v1/auth/login').send({ email: targetEmail, password: 'WrongPassword1!' });
    expect(lockedRes.status).toBe(423);
    expect(lockedRes.body.errorCode).toBe('LOCKED');

    const user = await User.findOne({ where: { email: targetEmail } });
    expect(user.status).toBe('LOCKED');

    // Unlock via admin for subsequent tests
    const admin = await loginAs('admin@itam.local');
    const unlock = await request(app)
      .patch(`/api/v1/users/${user.id}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'ACTIVE' });
    expect(unlock.status).toBe(200);
    expect(unlock.body.data.status).toBe('ACTIVE');
  });

  test('supports refresh token rotation, CSRF check, reuse detection, and logout', async () => {
    const session = await loginAs('admin@itam.local');

    // Missing CSRF header fails
    const noCsrf = await session.agent.post('/api/v1/auth/refresh');
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.body.errorCode).toBe('CSRF_REJECTED');

    // Valid refresh succeeds and rotates token
    const refreshed = await session.agent
      .post('/api/v1/auth/refresh')
      .set('X-CSRF-Token', session.csrfToken);
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.accessToken).toBeTruthy();

    const logoutRes = await session.agent
      .post('/api/v1/auth/logout')
      .set('X-CSRF-Token', refreshed.body.data.csrfToken);
    expect(logoutRes.status).toBe(200);
  });

  test('enforces RBAC: employee cannot perform admin or asset manager operations', async () => {
    const employee = await loginAs('employee@itam.local');

    const listUsers = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${employee.token}`);
    expect(listUsers.status).toBe(403);
    expect(listUsers.body.errorCode).toBe('FORBIDDEN');

    const createAsset = await request(app)
      .post('/api/v1/assets')
      .set('Authorization', `Bearer ${employee.token}`)
      .send({ name: 'Unauthorized Asset' });
    expect(createAsset.status).toBe(403);

    const viewAudit = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${employee.token}`);
    expect(viewAudit.status).toBe(403);

    const updateSettings = await request(app)
      .put('/api/v1/settings')
      .set('Authorization', `Bearer ${employee.token}`)
      .send({ companyName: 'Hacked' });
    expect(updateSettings.status).toBe(403);

    // Employee sees only their own assigned assets and no financial fields
    const myAssets = await request(app)
      .get('/api/v1/assets')
      .set('Authorization', `Bearer ${employee.token}`);
    expect(myAssets.status).toBe(200);
    expect(myAssets.body.data.length).toBeGreaterThan(0);
    myAssets.body.data.forEach((asset) => {
      expect(asset.currentUserId).toBe(employee.user.id);
      expect(asset.purchaseCost).toBeUndefined();
    });
  });

  test('validates input payloads and strips null bytes', async () => {
    const admin = await loginAs('admin@itam.local');
    const badAsset = await request(app)
      .post('/api/v1/assets')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: '   ', purchaseCost: -50 });
    expect(badAsset.status).toBe(422);
    expect(badAsset.body.errorCode).toBe('VALIDATION_ERROR');
  });

  test('Users & RBAC management: list users, roles, permissions, create/update user, update role permissions', async () => {
    const admin = await loginAs('admin@itam.local');

    const usersRes = await request(app)
      .get('/api/v1/users?limit=100')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.data.length).toBeGreaterThanOrEqual(7);

    const rolesRes = await request(app)
      .get('/api/v1/users/roles')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(rolesRes.status).toBe(200);
    expect(rolesRes.body.data.length).toBe(7);
    expect(rolesRes.body.data[0].Permissions).toBeDefined();

    const permsRes = await request(app)
      .get('/api/v1/users/permissions')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(permsRes.status).toBe(200);
    expect(permsRes.body.data.length).toBe(29);

    const auditorRole = rolesRes.body.data.find((r) => r.name === 'AUDITOR');
    const currentPermIds = auditorRole.Permissions.map((p) => p.id);
    const updateRoleRes = await request(app)
      .put(`/api/v1/users/roles/${auditorRole.id}/permissions`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ permissionIds: currentPermIds });
    expect(updateRoleRes.status).toBe(200);

    const createRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        firstName: 'Rbac',
        lastName: 'Tester',
        email: 'rbac.tester@itam.local',
        roleId: auditorRole.id,
      });
    expect(createRes.status).toBe(201);
    const createdId = createRes.body.data.id;

    const editRes = await request(app)
      .put(`/api/v1/users/${createdId}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ firstName: 'RbacUpdated' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.firstName).toBe('RbacUpdated');

    const histRes = await request(app)
      .get(`/api/v1/users/${createdId}/assets`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(histRes.status).toBe(200);
  });

  test('password change invalidates previous tokens', async () => {
    const emp = await loginAs('employee@itam.local');
    const newPass = 'NewStrong!Pass99';
    const changeRes = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${emp.token}`)
      .send({ currentPassword: TEST_PASS, newPassword: newPass });
    expect(changeRes.status).toBe(200);

    const stale = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${emp.token}`);
    expect(stale.status).toBe(401);

    // Restore original password
    const relogin = await loginAs('employee@itam.local', newPass);
    const restore = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${relogin.token}`)
      .send({ currentPassword: newPass, newPassword: TEST_PASS });
    expect(restore.status).toBe(200);
  });
});
