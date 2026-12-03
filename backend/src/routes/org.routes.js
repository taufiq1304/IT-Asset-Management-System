const express = require('express');
const ctrl = require('../controllers/org.controller');
const { authenticate, authorize, authorizeAny } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { orgValidators, uuidParam } = require('../validators');

const router = express.Router();
router.use(authenticate);

function mountCrud(path, controller, validator, readPerms, writePerms) {
  router.get(path, authorizeAny(...readPerms), controller.list);
  router.post(path, authorizeAny(...writePerms), validate(validator), controller.create);
  router.get(`${path}/:id`, authorizeAny(...readPerms), validate([uuidParam('id')]), controller.get);
  router.put(`${path}/:id`, authorizeAny(...writePerms), validate([uuidParam('id'), ...validator]), controller.update);
  router.delete(`${path}/:id`, authorizeAny(...writePerms), validate([uuidParam('id')]), controller.remove);
}

mountCrud('/departments', ctrl.departments, orgValidators.department, ['USER_VIEW', 'ASSET_VIEW', 'DASHBOARD_VIEW'], ['SETTINGS_MANAGE', 'USER_EDIT']);
mountCrud('/locations', ctrl.locations, orgValidators.location, ['USER_VIEW', 'ASSET_VIEW', 'DASHBOARD_VIEW'], ['SETTINGS_MANAGE', 'ASSET_CREATE']);
mountCrud('/teams', ctrl.teams, orgValidators.team, ['USER_VIEW', 'ASSET_VIEW', 'DASHBOARD_VIEW'], ['SETTINGS_MANAGE', 'USER_EDIT']);
mountCrud('/categories', ctrl.categories, orgValidators.category, ['ASSET_VIEW', 'DASHBOARD_VIEW'], ['ASSET_CREATE', 'SETTINGS_MANAGE']);
mountCrud('/models', ctrl.assetModels, orgValidators.model, ['ASSET_VIEW', 'DASHBOARD_VIEW'], ['ASSET_CREATE', 'SETTINGS_MANAGE']);
mountCrud('/vendors', ctrl.vendors, orgValidators.vendor, ['ASSET_VIEW', 'VENDOR_MANAGE', 'PROCUREMENT_MANAGE', 'WARRANTY_VIEW'], ['VENDOR_MANAGE']);

router.get('/vendors/:id/performance', authorizeAny('VENDOR_MANAGE', 'REPORT_VIEW', 'PROCUREMENT_MANAGE'), validate([uuidParam('id')]), ctrl.vendorPerformance);
router.get('/vendors/:id/contracts', authorizeAny('VENDOR_MANAGE', 'PROCUREMENT_MANAGE'), validate([uuidParam('id')]), ctrl.listVendorContracts);
router.post('/vendors/:id/contracts', authorize('VENDOR_MANAGE'), validate(orgValidators.contract), ctrl.addVendorContract);

module.exports = router;
