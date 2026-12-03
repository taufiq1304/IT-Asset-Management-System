const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const target = path.join(__dirname, '..', '.env');
const example = path.join(__dirname, '..', '.env.example');

if (fs.existsSync(target)) {
  console.log('.env already exists; leaving it unchanged.');
  process.exit(0);
}

let text = fs.readFileSync(example, 'utf8');
const fresh = () => crypto.randomBytes(48).toString('hex');
text = text
  .replace('JWT_ACCESS_SECRET=', `JWT_ACCESS_SECRET=${fresh()}`)
  .replace('JWT_REFRESH_SECRET=', `JWT_REFRESH_SECRET=${fresh()}`)
  .replace('COOKIE_SECRET=', `COOKIE_SECRET=${fresh()}`);

fs.writeFileSync(target, text, { mode: 0o600 });
console.log('Created backend/.env with generated secrets. Set DB_PASSWORD before using MySQL.');
