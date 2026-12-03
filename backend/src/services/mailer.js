const nodemailer = require('nodemailer');
const config = require('../config');
const { EmailOutbox } = require('../models');

let transport;
function getTransport() {
  if (!config.mail.host) return null;
  if (!transport) {
    transport = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.port === 465,
      auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
    });
  }
  return transport;
}

async function sendMail({ to, subject, text }) {
  await EmailOutbox.create({ toAddress: to, subject, body: text });
  const smtp = getTransport();
  if (!smtp) return { delivered: false };
  await smtp.sendMail({ from: config.mail.from, to, subject, text });
  return { delivered: true };
}

module.exports = { sendMail };
