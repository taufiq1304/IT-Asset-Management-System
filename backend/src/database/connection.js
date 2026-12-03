const config = require('../config');
const { AppError } = require('../utils/errors');
const { Sequelize } = require('sequelize');

const logging = config.db.logging;

const base = {
  logging,
  define: {
    underscored: false,
    freezeTableName: true,
  },
};

let sequelize;
if (config.db.dialect === 'sqlite') {
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: config.db.storage,
    logging,
    pool: { max: 1, min: 0, idle: 10000 },
    define: base.define,
  });
} else {
  const dialectOptions = process.env.DB_SSL === 'true'
    ? { ssl: { rejectUnauthorized: true } }
    : { allowPublicKeyRetrieval: true };

  sequelize = new Sequelize(config.db.database, config.db.username, config.db.password, {
    dialect: 'mysql',
    host: config.db.host,
    port: config.db.port,
    logging,
    timezone: '+00:00',
    dialectOptions,
    pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
    define: base.define,
  });
}

function immutable(message) {
  return () => {
    throw new AppError(message, 409, 'IMMUTABLE');
  };
}

module.exports = { sequelize, immutable };
