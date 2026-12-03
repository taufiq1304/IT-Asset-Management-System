const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const config = require('./config');
const routes = require('./routes');
const { securityHeaders, corsPolicy, apiLimiter } = require('./middleware/security');
const { sanitize } = require('./middleware/validate');
const { errorHandler, notFoundHandler } = require('./middleware/error');

const app = express();

if (config.trustProxy) {
  app.set('trust proxy', 1);
}

app.use(securityHeaders());
app.use(corsPolicy());
app.use(cookieParser(config.cookie.secret));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(sanitize);
app.use('/api', apiLimiter);

app.use('/api/v1', routes);

if (config.serveClient && fs.existsSync(config.clientDist)) {
  app.use(express.static(config.clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(config.clientDist, 'index.html'));
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
