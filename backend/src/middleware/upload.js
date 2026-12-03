const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const config = require('../config');
const { AppError } = require('../utils/errors');

const allowed = new Map([
  ['.pdf', 'application/pdf'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
]);

function ensureUploadDir() {
  fs.mkdirSync(config.upload.dir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    ensureUploadDir();
    cb(null, config.upload.dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
  },
});

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const expected = allowed.get(ext);
  if (!expected || file.mimetype !== expected) {
    return cb(new AppError('This file type is not allowed', 400, 'UPLOAD_REJECTED'));
  }
  return cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: config.upload.maxBytes, files: 1 },
});

function resolveStoredFile(fileName) {
  const base = path.resolve(config.upload.dir);
  const full = path.resolve(base, path.basename(fileName));
  if (!full.startsWith(base)) throw new AppError('Invalid file path', 400, 'UPLOAD_REJECTED');
  return full;
}

module.exports = { upload, resolveStoredFile, ensureUploadDir };
