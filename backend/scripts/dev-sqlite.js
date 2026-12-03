process.env.DB_DIALECT = process.env.DB_DIALECT || 'sqlite';
process.env.DB_STORAGE = process.env.DB_STORAGE || require('path').join(__dirname, '..', 'data', 'dev.sqlite');
process.env.SEED_DEMO = process.env.SEED_DEMO || 'true';
require('../src/server');
