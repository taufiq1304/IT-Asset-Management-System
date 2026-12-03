const fs = require('fs');
const path = require('path');
const config = require('./config');
const app = require('./app');
const { sequelize } = require('./models');
const { runMigrations } = require('./database/migrate');
const { seedDatabase } = require('./database/seed');
const { ensureUploadDir } = require('./middleware/upload');
const { startScheduler, stopScheduler } = require('./services/scheduler');

async function start() {
  if (config.db.dialect === 'sqlite' && config.db.storage !== ':memory:') {
    fs.mkdirSync(path.dirname(config.db.storage), { recursive: true });
  }
  ensureUploadDir();

  await sequelize.authenticate();
  if (config.db.dialect === 'sqlite' || process.env.AUTO_MIGRATE === 'true') {
    await runMigrations();
    await seedDatabase();
  }

  const server = app.listen(config.port, () => {
    console.log(`ITAM API listening on port ${config.port} (${config.env}, dialect=${config.db.dialect})`);
  });

  startScheduler();

  const shutdown = async (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    stopScheduler();
    server.close(async () => {
      await sequelize.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
