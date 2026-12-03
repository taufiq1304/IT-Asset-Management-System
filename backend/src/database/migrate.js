const { sequelize } = require('../models');

async function runMigrations() {
  await sequelize.authenticate();
  await sequelize.sync();
  return true;
}

if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log('Database migration completed successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Database migration failed:', err);
      process.exit(1);
    });
}

module.exports = { runMigrations };
