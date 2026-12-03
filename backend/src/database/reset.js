const config = require('../config');
const { sequelize } = require('../models');
const { seedDatabase } = require('./seed');

async function resetDatabase() {
  if (config.isProd) {
    throw new Error('Refusing to reset database in production');
  }
  await sequelize.authenticate();
  await sequelize.sync({ force: true });
  await seedDatabase();
}

if (require.main === module) {
  resetDatabase()
    .then(() => {
      console.log('Database reset and seeded.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Database reset failed:', err);
      process.exit(1);
    });
}

module.exports = { resetDatabase };
