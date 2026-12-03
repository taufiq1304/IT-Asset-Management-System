const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const ok = (res, message, data = null, meta) => {
  const body = { success: true, message, data };
  if (meta) body.meta = meta;
  return res.json(body);
};

const created = (res, message, data = null) => res.status(201).json({ success: true, message, data });

module.exports = { asyncHandler, ok, created };
