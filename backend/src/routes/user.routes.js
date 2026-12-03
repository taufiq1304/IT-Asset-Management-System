const express = require('express');
const ctrl = require('../controllers/user.controller');
const { authenticate, authorize, authorizeAny } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { userValidators, uuidParam } = require('../validators');

const router = express.Router();
router.use(authenticate);

router.get('/roles', authorizeAny('USER_VIEW', 'ROLE_MANAGE'), ctrl.listRoles);
router.get('/permissions', authorize('ROLE_MANAGE'), ctrl.listPermissions);
router.put('/roles/:id/permissions', authorize('ROLE_MANAGE'), validate(userValidators.rolePermissions), ctrl.updateRolePermissions);

router.get('/', authorize('USER_VIEW'), ctrl.list);
router.post('/', authorize('USER_CREATE'), validate(userValidators.create), ctrl.create);
router.get('/:id', authorize('USER_VIEW'), validate([uuidParam('id')]), ctrl.get);
router.put('/:id', authorize('USER_EDIT'), validate(userValidators.update), ctrl.update);
router.patch('/:id/status', authorize('USER_EDIT'), validate(userValidators.setStatus), ctrl.setStatus);
router.delete('/:id', authorize('USER_DELETE'), validate([uuidParam('id')]), ctrl.remove);
router.get('/:id/assets', authorize('USER_VIEW'), validate([uuidParam('id')]), ctrl.assetHistory);

module.exports = router;
