const request = require('supertest');
const app = require('../src/app');
const { sequelize } = require('../src/models');
const { seedDatabase } = require('../src/database/seed');

const TEST_PASS = 'TestPass!12345';

async function initTestDb() {
  await sequelize.sync({ force: true });
  await seedDatabase({
    includeDemo: true,
    adminPasswordOverride: TEST_PASS,
    demoPasswordOverride: TEST_PASS,
    writeCredentialsFile: false,
  });
}

async function loginAs(email, password = TEST_PASS) {
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/auth/login').send({ email, password });
  if (res.status !== 200) {
    throw new Error(`Login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return {
    agent,
    token: res.body.data.accessToken,
    csrfToken: res.body.data.csrfToken,
    user: res.body.data.user,
  };
}

module.exports = { app, sequelize, initTestDb, loginAs, TEST_PASS };
