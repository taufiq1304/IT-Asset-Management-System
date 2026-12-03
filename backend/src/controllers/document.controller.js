const documentService = require('../services/document.service');
const { asyncHandler, ok, created } = require('../utils/respond');

const list = asyncHandler(async (req, res) => {
  const rows = await documentService.list(req.query);
  return ok(res, 'Documents retrieved', rows);
});

const upload = asyncHandler(async (req, res) => {
  const row = await documentService.attach({
    entityType: req.body.entityType,
    entityId: req.body.entityId,
    file: req.file,
    actor: req.user,
    req,
  });
  return created(res, 'Document uploaded', row);
});

const download = asyncHandler(async (req, res) => {
  const { row, filePath } = await documentService.getForDownload(req.params.id);
  return res.download(filePath, row.originalName);
});

const remove = asyncHandler(async (req, res) => {
  await documentService.remove(req.params.id, req.user, req);
  return ok(res, 'Document deleted');
});

module.exports = { list, upload, download, remove };
