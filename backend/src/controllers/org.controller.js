const orgService = require('../services/org.service');
const { asyncHandler, ok, created } = require('../utils/respond');

function makeCrudController(service, label, beforeRemove) {
  return {
    list: asyncHandler(async (req, res) => {
      const result = await service.list(req.query);
      return ok(res, `${label} list retrieved`, result.rows, result.meta);
    }),
    get: asyncHandler(async (req, res) => {
      const row = await service.get(req.params.id);
      return ok(res, `${label} retrieved`, row);
    }),
    create: asyncHandler(async (req, res) => {
      const row = await service.create(req.body, req.user, req);
      return created(res, `${label} created successfully`, row);
    }),
    update: asyncHandler(async (req, res) => {
      const row = await service.update(req.params.id, req.body, req.user, req);
      return ok(res, `${label} updated successfully`, row);
    }),
    remove: asyncHandler(async (req, res) => {
      if (beforeRemove) await beforeRemove(req.params.id);
      await service.remove(req.params.id, req.user, req);
      return ok(res, `${label} deleted successfully`);
    }),
  };
}

const departments = makeCrudController(orgService.departments, 'Department');
const locations = makeCrudController(orgService.locations, 'Location');
const teams = makeCrudController(orgService.teams, 'Team');
const categories = makeCrudController(orgService.categories, 'Category', orgService.categoryInUse);
const assetModels = makeCrudController(orgService.assetModels, 'Asset model');
const vendors = makeCrudController(orgService.vendors, 'Vendor');

const vendorPerformance = asyncHandler(async (req, res) => {
  const data = await orgService.performance(req.params.id);
  return ok(res, 'Vendor performance retrieved', data);
});

const listVendorContracts = asyncHandler(async (req, res) => {
  const data = await orgService.listContracts(req.params.id);
  return ok(res, 'Vendor contracts retrieved', data);
});

const addVendorContract = asyncHandler(async (req, res) => {
  const row = await orgService.addContract(req.params.id, req.body, req.user, req);
  return created(res, 'Vendor contract added', row);
});

module.exports = {
  departments,
  locations,
  teams,
  categories,
  assetModels,
  vendors,
  vendorPerformance,
  listVendorContracts,
  addVendorContract,
};
