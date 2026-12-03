-- =============================================================================
-- IT Asset Lifecycle & Warranty Management System — MySQL Test / Seed Data
-- Run AFTER docs/schema.sql:
--   mysql -u root -p itam < docs/seed-test-data.sql
-- Local testing login password for all sample users below: TestPass!1234
-- (Change passwords immediately before any non-local deployment.)
-- =============================================================================

USE `itam`;

-- ---------------------------------------------------------------------------
-- 1. Permissions (29)
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO `permissions` (`id`, `code`, `name`, `module`, `description`) VALUES
  (UUID(), 'USER_VIEW', 'View users', 'Users', 'View users'),
  (UUID(), 'USER_CREATE', 'Create users', 'Users', 'Create users'),
  (UUID(), 'USER_EDIT', 'Edit users', 'Users', 'Edit users'),
  (UUID(), 'USER_DELETE', 'Delete users', 'Users', 'Delete users'),
  (UUID(), 'ROLE_MANAGE', 'Manage roles and permissions', 'Security', 'Manage roles and permissions'),
  (UUID(), 'ASSET_VIEW', 'View assets', 'Assets', 'View assets'),
  (UUID(), 'ASSET_CREATE', 'Create assets', 'Assets', 'Create assets'),
  (UUID(), 'ASSET_EDIT', 'Edit assets', 'Assets', 'Edit assets'),
  (UUID(), 'ASSET_DELETE', 'Delete assets', 'Assets', 'Delete assets'),
  (UUID(), 'ASSET_ASSIGN', 'Assign and return assets', 'Assets', 'Assign and return assets'),
  (UUID(), 'ASSET_TRANSFER', 'Transfer assets', 'Assets', 'Transfer assets'),
  (UUID(), 'ASSET_REPAIR', 'Repair assets', 'Assets', 'Repair assets'),
  (UUID(), 'ASSET_RETIRE', 'Retire assets', 'Assets', 'Retire assets'),
  (UUID(), 'ASSET_DISPOSE', 'Dispose assets', 'Assets', 'Dispose assets'),
  (UUID(), 'WARRANTY_VIEW', 'View warranties', 'Warranty', 'View warranties'),
  (UUID(), 'WARRANTY_CREATE', 'Create warranties', 'Warranty', 'Create warranties'),
  (UUID(), 'WARRANTY_EDIT', 'Edit warranties', 'Warranty', 'Edit warranties'),
  (UUID(), 'WARRANTY_CLAIM', 'Manage warranty claims', 'Warranty', 'Manage warranty claims'),
  (UUID(), 'MAINTENANCE_MANAGE', 'Manage maintenance', 'Maintenance', 'Manage maintenance'),
  (UUID(), 'PROCUREMENT_MANAGE', 'Manage procurement', 'Procurement', 'Manage procurement'),
  (UUID(), 'REQUEST_APPROVE', 'Approve department requests', 'Procurement', 'Approve department requests'),
  (UUID(), 'VENDOR_MANAGE', 'Manage vendors', 'Vendors', 'Manage vendors'),
  (UUID(), 'INVENTORY_MANAGE', 'Manage inventory', 'Inventory', 'Manage inventory'),
  (UUID(), 'TICKET_CREATE', 'Create service requests', 'Service', 'Create service requests'),
  (UUID(), 'TICKET_MANAGE', 'Manage service requests', 'Service', 'Manage service requests'),
  (UUID(), 'REPORT_VIEW', 'View and export reports', 'Reports', 'View and export reports'),
  (UUID(), 'AUDIT_VIEW', 'View audit logs', 'Audit', 'View audit logs'),
  (UUID(), 'SETTINGS_MANAGE', 'Manage settings', 'Settings', 'Manage settings'),
  (UUID(), 'DASHBOARD_VIEW', 'View dashboard', 'Dashboard', 'View dashboard');

-- ---------------------------------------------------------------------------
-- 2. Roles (7)
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO `roles` (`id`, `name`, `description`, `isSystem`) VALUES
  ('10000000-0000-4000-8000-000000000001', 'SUPER_ADMIN', 'Full platform control', 1),
  ('10000000-0000-4000-8000-000000000002', 'IT_ASSET_MANAGER', 'Owns the asset lifecycle, warranties, and inventory', 1),
  ('10000000-0000-4000-8000-000000000003', 'IT_TECHNICIAN', 'Repairs assets and works service tickets', 1),
  ('10000000-0000-4000-8000-000000000004', 'PROCUREMENT_OFFICER', 'Purchases equipment and manages vendors', 1),
  ('10000000-0000-4000-8000-000000000005', 'DEPARTMENT_MANAGER', 'Approves requests and oversees department assets', 1),
  ('10000000-0000-4000-8000-000000000006', 'EMPLOYEE', 'Uses assigned assets and raises service requests', 1),
  ('10000000-0000-4000-8000-000000000007', 'AUDITOR', 'Read-only access to records, reports, and audit history', 1);

-- ---------------------------------------------------------------------------
-- 3. Role-Permissions Mapping
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO `role_permissions` (`id`, `roleId`, `permissionId`)
SELECT UUID(), r.`id`, p.`id`
FROM `roles` r
JOIN `permissions` p
WHERE r.`name` = 'SUPER_ADMIN';

INSERT IGNORE INTO `role_permissions` (`id`, `roleId`, `permissionId`)
SELECT UUID(), r.`id`, p.`id`
FROM `roles` r
JOIN `permissions` p
WHERE r.`name` = 'IT_ASSET_MANAGER'
  AND p.`code` IN (
    'USER_VIEW', 'DASHBOARD_VIEW',
    'ASSET_VIEW', 'ASSET_CREATE', 'ASSET_EDIT', 'ASSET_DELETE', 'ASSET_ASSIGN', 'ASSET_TRANSFER', 'ASSET_REPAIR', 'ASSET_RETIRE', 'ASSET_DISPOSE',
    'WARRANTY_VIEW', 'WARRANTY_CREATE', 'WARRANTY_EDIT', 'WARRANTY_CLAIM',
    'MAINTENANCE_MANAGE', 'PROCUREMENT_MANAGE', 'REQUEST_APPROVE', 'VENDOR_MANAGE', 'INVENTORY_MANAGE',
    'TICKET_CREATE', 'TICKET_MANAGE', 'REPORT_VIEW', 'AUDIT_VIEW'
  );

INSERT IGNORE INTO `role_permissions` (`id`, `roleId`, `permissionId`)
SELECT UUID(), r.`id`, p.`id`
FROM `roles` r
JOIN `permissions` p
WHERE r.`name` = 'IT_TECHNICIAN'
  AND p.`code` IN (
    'DASHBOARD_VIEW', 'ASSET_VIEW', 'ASSET_EDIT', 'ASSET_ASSIGN', 'ASSET_REPAIR',
    'WARRANTY_VIEW', 'WARRANTY_CLAIM', 'MAINTENANCE_MANAGE', 'INVENTORY_MANAGE',
    'TICKET_MANAGE', 'TICKET_CREATE', 'REPORT_VIEW'
  );

INSERT IGNORE INTO `role_permissions` (`id`, `roleId`, `permissionId`)
SELECT UUID(), r.`id`, p.`id`
FROM `roles` r
JOIN `permissions` p
WHERE r.`name` = 'PROCUREMENT_OFFICER'
  AND p.`code` IN (
    'DASHBOARD_VIEW', 'USER_VIEW', 'ASSET_VIEW', 'ASSET_CREATE',
    'WARRANTY_VIEW', 'WARRANTY_CREATE', 'PROCUREMENT_MANAGE', 'VENDOR_MANAGE', 'INVENTORY_MANAGE',
    'TICKET_CREATE', 'REPORT_VIEW'
  );

INSERT IGNORE INTO `role_permissions` (`id`, `roleId`, `permissionId`)
SELECT UUID(), r.`id`, p.`id`
FROM `roles` r
JOIN `permissions` p
WHERE r.`name` = 'DEPARTMENT_MANAGER'
  AND p.`code` IN (
    'DASHBOARD_VIEW', 'USER_VIEW', 'ASSET_VIEW', 'ASSET_TRANSFER', 'WARRANTY_VIEW',
    'REQUEST_APPROVE', 'TICKET_CREATE', 'TICKET_MANAGE', 'REPORT_VIEW'
  );

INSERT IGNORE INTO `role_permissions` (`id`, `roleId`, `permissionId`)
SELECT UUID(), r.`id`, p.`id`
FROM `roles` r
JOIN `permissions` p
WHERE r.`name` = 'EMPLOYEE'
  AND p.`code` IN ('DASHBOARD_VIEW', 'ASSET_VIEW', 'WARRANTY_VIEW', 'TICKET_CREATE');

INSERT IGNORE INTO `role_permissions` (`id`, `roleId`, `permissionId`)
SELECT UUID(), r.`id`, p.`id`
FROM `roles` r
JOIN `permissions` p
WHERE r.`name` = 'AUDITOR'
  AND p.`code` IN ('DASHBOARD_VIEW', 'USER_VIEW', 'ASSET_VIEW', 'WARRANTY_VIEW', 'REPORT_VIEW', 'AUDIT_VIEW');

-- ---------------------------------------------------------------------------
-- 4. Settings & Sequences
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO `settings` (`key`, `value`) VALUES
  ('companyName', 'Enterprise IT Asset Management'),
  ('defaultCurrency', 'USD'),
  ('warrantyAlertThresholds', '[90,60,30,7]'),
  ('depreciationMethod', 'STRAIGHT_LINE'),
  ('defaultUsefulLifeYears', '4'),
  ('lowStockAlertEnabled', 'true');

INSERT INTO `sequences` (`name`, `current`) VALUES
  ('employee', 7),
  ('asset', 4),
  ('transfer', 1),
  ('warranty', 3),
  ('claim', 1),
  ('maintenance', 2),
  ('ticket', 1),
  ('procurement', 1),
  ('purchase_order', 1),
  ('inventory', 1),
  ('retirement', 1)
ON DUPLICATE KEY UPDATE `current` = GREATEST(`current`, VALUES(`current`));

-- ---------------------------------------------------------------------------
-- 5. Organization: Departments, Locations, Teams
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO `departments` (`id`, `name`, `code`, `description`) VALUES
  ('20000000-0000-4000-8000-000000000001', 'Information Technology', 'IT', 'Enterprise IT & Infrastructure'),
  ('20000000-0000-4000-8000-000000000002', 'Engineering', 'ENG', 'Product & Platform Engineering'),
  ('20000000-0000-4000-8000-000000000003', 'Finance', 'FIN', 'Corporate Finance & Procurement'),
  ('20000000-0000-4000-8000-000000000004', 'Human Resources', 'HR', 'People Operations');

INSERT IGNORE INTO `locations` (`id`, `name`, `code`, `type`, `address`, `city`, `country`) VALUES
  ('30000000-0000-4000-8000-000000000001', 'New York HQ', 'HQ-NYC', 'HQ', '100 Enterprise Plaza', 'New York', 'USA'),
  ('30000000-0000-4000-8000-000000000002', 'London Office', 'BR-LON', 'BRANCH', '22 Bishopsgate', 'London', 'UK'),
  ('30000000-0000-4000-8000-000000000003', 'Dallas Warehouse', 'WH-DAL', 'WAREHOUSE', '500 Logistics Way', 'Dallas', 'USA');

INSERT IGNORE INTO `teams` (`id`, `name`, `description`, `departmentId`) VALUES
  ('40000000-0000-4000-8000-000000000001', 'Infrastructure & Cloud', 'Servers, network, and security', '20000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000002', 'IT Service Desk', 'Endpoint provisioning and support', '20000000-0000-4000-8000-000000000001');

-- ---------------------------------------------------------------------------
-- 6. Users (password for all test users: TestPass!1234)
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO `users`
  (`id`, `employeeCode`, `firstName`, `lastName`, `email`, `passwordHash`, `status`, `roleId`, `departmentId`, `locationId`, `teamId`)
VALUES
  ('50000000-0000-4000-8000-000000000001', 'EMP-000001', 'System', 'Administrator', 'admin@itam.local', '$2a$10$ykzDxs9ntel6Fh9tguOnNOkOQpB1gW/95lCGTE7wdJdrTL5wIv2sS', 'ACTIVE', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', NULL),
  ('50000000-0000-4000-8000-000000000002', 'EMP-000002', 'Maya', 'Lin', 'manager@itam.local', '$2a$10$ykzDxs9ntel6Fh9tguOnNOkOQpB1gW/95lCGTE7wdJdrTL5wIv2sS', 'ACTIVE', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001'),
  ('50000000-0000-4000-8000-000000000003', 'EMP-000003', 'Devon', 'Brooks', 'tech@itam.local', '$2a$10$ykzDxs9ntel6Fh9tguOnNOkOQpB1gW/95lCGTE7wdJdrTL5wIv2sS', 'ACTIVE', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002'),
  ('50000000-0000-4000-8000-000000000004', 'EMP-000004', 'Elena', 'Rostova', 'procurement@itam.local', '$2a$10$ykzDxs9ntel6Fh9tguOnNOkOQpB1gW/95lCGTE7wdJdrTL5wIv2sS', 'ACTIVE', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', NULL),
  ('50000000-0000-4000-8000-000000000005', 'EMP-000005', 'Marcus', 'Vance', 'deptmanager@itam.local', '$2a$10$ykzDxs9ntel6Fh9tguOnNOkOQpB1gW/95lCGTE7wdJdrTL5wIv2sS', 'ACTIVE', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', NULL),
  ('50000000-0000-4000-8000-000000000006', 'EMP-000006', 'Liam', 'Patel', 'employee@itam.local', '$2a$10$ykzDxs9ntel6Fh9tguOnNOkOQpB1gW/95lCGTE7wdJdrTL5wIv2sS', 'ACTIVE', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', NULL),
  ('50000000-0000-4000-8000-000000000007', 'EMP-000007', 'Clara', 'Chen', 'auditor@itam.local', '$2a$10$ykzDxs9ntel6Fh9tguOnNOkOQpB1gW/95lCGTE7wdJdrTL5wIv2sS', 'ACTIVE', '10000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', NULL);

UPDATE `departments` SET `managerId` = '50000000-0000-4000-8000-000000000002' WHERE `id` = '20000000-0000-4000-8000-000000000001';
UPDATE `departments` SET `managerId` = '50000000-0000-4000-8000-000000000005' WHERE `id` IN ('20000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000004');

-- ---------------------------------------------------------------------------
-- 7. Asset Categories (15), Models, Vendors & Contracts
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO `asset_categories` (`id`, `name`, `code`, `assetType`, `isCustom`) VALUES
  ('60000000-0000-4000-8000-000000000001', 'Laptop', 'LAPTOP', 'HARDWARE', 0),
  ('60000000-0000-4000-8000-000000000002', 'Desktop', 'DESKTOP', 'HARDWARE', 0),
  ('60000000-0000-4000-8000-000000000003', 'Monitor', 'MONITOR', 'HARDWARE', 0),
  ('60000000-0000-4000-8000-000000000004', 'Printer', 'PRINTER', 'HARDWARE', 0),
  ('60000000-0000-4000-8000-000000000005', 'Server', 'SERVER', 'HARDWARE', 0),
  ('60000000-0000-4000-8000-000000000006', 'Router', 'ROUTER', 'HARDWARE', 0),
  ('60000000-0000-4000-8000-000000000007', 'Switch', 'SWITCH', 'HARDWARE', 0),
  ('60000000-0000-4000-8000-000000000008', 'Firewall', 'FIREWALL', 'HARDWARE', 0),
  ('60000000-0000-4000-8000-000000000009', 'Mobile', 'MOBILE', 'HARDWARE', 0),
  ('60000000-0000-4000-8000-000000000010', 'Tablet', 'TABLET', 'HARDWARE', 0),
  ('60000000-0000-4000-8000-000000000011', 'Projector', 'PROJECTOR', 'HARDWARE', 0),
  ('60000000-0000-4000-8000-000000000012', 'UPS', 'UPS', 'HARDWARE', 0),
  ('60000000-0000-4000-8000-000000000013', 'Storage', 'STORAGE', 'HARDWARE', 0),
  ('60000000-0000-4000-8000-000000000014', 'Accessories', 'ACCESSORY', 'ACCESSORY', 0),
  ('60000000-0000-4000-8000-000000000015', 'Software', 'SOFTWARE', 'SOFTWARE', 0);

INSERT IGNORE INTO `asset_models` (`id`, `name`, `manufacturer`, `modelNumber`, `categoryId`, `specifications`) VALUES
  ('61000000-0000-4000-8000-000000000001', 'Latitude 7440', 'Dell', 'LAT-7440', '60000000-0000-4000-8000-000000000001', '{"cpu":"Core i7","ram":"32GB","storage":"1TB NVMe"}'),
  ('61000000-0000-4000-8000-000000000002', 'MacBook Pro 16 M3', 'Apple', 'MBP16-M3', '60000000-0000-4000-8000-000000000001', '{"cpu":"M3 Pro","ram":"36GB","storage":"1TB SSD"}'),
  ('61000000-0000-4000-8000-000000000003', 'UltraSharp U2723QE', 'Dell', 'U2723QE', '60000000-0000-4000-8000-000000000003', '{"size":"27 inch","resolution":"4K"}'),
  ('61000000-0000-4000-8000-000000000004', 'Catalyst 9300-48P', 'Cisco', 'C9300-48P', '60000000-0000-4000-8000-000000000007', '{"ports":48,"poe":true}');

INSERT IGNORE INTO `vendors` (`id`, `name`, `code`, `email`, `phone`, `contactName`, `supportEmail`, `supportPhone`, `rating`) VALUES
  ('70000000-0000-4000-8000-000000000001', 'Dell Technologies', 'VND-DELL', 'enterprise@dell.example', '+1-800-555-0101', 'Sarah Jenkins', 'prosupport@dell.example', '+1-800-555-0199', 4.70),
  ('70000000-0000-4000-8000-000000000002', 'Apple Enterprise', 'VND-AAPL', 'business@apple.example', '+1-800-555-0201', 'Alex Morgan', 'applecare@apple.example', '+1-800-555-0299', 4.90),
  ('70000000-0000-4000-8000-000000000003', 'Cisco Systems', 'VND-CSCO', 'tac@cisco.example', '+1-800-555-0301', 'Priya Nair', 'tac@cisco.example', '+1-800-555-0399', 4.60);

INSERT IGNORE INTO `vendor_contracts` (`id`, `vendorId`, `title`, `contractNumber`, `startDate`, `endDate`, `value`, `terms`) VALUES
  ('71000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', 'Enterprise ProSupport Master Agreement', 'CTR-DELL-2026', '2026-01-01', '2028-12-31', 250000.00, 'Next business day onsite support across HQ and branch offices.');

-- ---------------------------------------------------------------------------
-- 8. Assets, Lifecycle History, Assignments & Transfers
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO `assets`
  (`id`, `assetCode`, `assetTag`, `serialNumber`, `name`, `categoryId`, `modelId`, `vendorId`, `locationId`, `departmentId`, `currentUserId`, `purchaseDate`, `purchaseCost`, `status`, `condition`, `qrToken`, `usefulLifeYears`, `salvageValue`)
VALUES
  ('80000000-0000-4000-8000-000000000001', 'AST-000001', 'ITAM-LT-001', 'SN-MBP-88412', 'MacBook Pro 16 M3 - Liam', '60000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000006', '2025-06-15', 2899.00, 'IN_USE', 'NEW', 'qr-token-80000000-0001-demo', 4, 290.00),
  ('80000000-0000-4000-8000-000000000002', 'AST-000002', 'ITAM-LT-002', 'SN-DELL-44219', 'Dell Latitude 7440 - Spare', '60000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', NULL, '2025-07-10', 1650.00, 'IN_STOCK', 'NEW', 'qr-token-80000000-0002-demo', 4, 165.00),
  ('80000000-0000-4000-8000-000000000003', 'AST-000003', 'ITAM-MON-001', 'SN-U27-19033', 'Dell UltraSharp 27 4K', '60000000-0000-4000-8000-000000000003', '61000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000005', '2025-05-01', 620.00, 'UNDER_REPAIR', 'FAIR', 'qr-token-80000000-0003-demo', 4, 62.00),
  ('80000000-0000-4000-8000-000000000004', 'AST-000004', 'ITAM-NET-001', 'SN-C9300-7712', 'Core Floor Switch - NYC', '60000000-0000-4000-8000-000000000007', '61000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', NULL, '2025-03-20', 4800.00, 'IN_USE', 'GOOD', 'qr-token-80000000-0004-demo', 5, 480.00);

INSERT IGNORE INTO `asset_lifecycle_history` (`id`, `assetId`, `userId`, `oldStatus`, `newStatus`, `reason`) VALUES
  ('81000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', NULL, 'IN_USE', 'Initial asset onboarding'),
  ('81000000-0000-4000-8000-000000000002', '80000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', NULL, 'IN_STOCK', 'Initial asset onboarding'),
  ('81000000-0000-4000-8000-000000000003', '80000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000001', NULL, 'UNDER_REPAIR', 'Initial asset onboarding'),
  ('81000000-0000-4000-8000-000000000004', '80000000-0000-4000-8000-000000000004', '50000000-0000-4000-8000-000000000001', NULL, 'IN_USE', 'Initial asset onboarding');

INSERT IGNORE INTO `asset_assignments`
  (`id`, `assetId`, `userId`, `assignedById`, `departmentId`, `locationId`, `status`, `remarks`)
VALUES
  ('82000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000006', '50000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'ACTIVE', 'Primary engineering workstation');

INSERT IGNORE INTO `asset_transfers`
  (`id`, `transferNumber`, `assetId`, `fromDepartmentId`, `toDepartmentId`, `fromLocationId`, `toLocationId`, `toUserId`, `requestedById`, `status`, `reason`)
VALUES
  ('83000000-0000-4000-8000-000000000001', 'TRF-000001', '80000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000005', '50000000-0000-4000-8000-000000000002', 'REQUESTED', 'New hire provisioning in London branch');

-- ---------------------------------------------------------------------------
-- 9. Warranties, Claims, Maintenance, Service Requests, Retirements
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO `warranties`
  (`id`, `warrantyNumber`, `assetId`, `vendorId`, `type`, `startDate`, `endDate`, `coverage`, `supportContact`, `status`)
VALUES
  ('90000000-0000-4000-8000-000000000001', 'WRN-000001', '80000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000002', 'MANUFACTURER', DATE_SUB(CURDATE(), INTERVAL 340 DAY), DATE_ADD(CURDATE(), INTERVAL 25 DAY), 'AppleCare+ Hardware & Battery', 'applecare@apple.example', 'EXPIRING_SOON'),
  ('90000000-0000-4000-8000-000000000002', 'WRN-000002', '80000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000001', 'ONSITE', DATE_SUB(CURDATE(), INTERVAL 60 DAY), DATE_ADD(CURDATE(), INTERVAL 670 DAY), 'Dell ProSupport Plus 3-Year Onsite', 'prosupport@dell.example', 'ACTIVE'),
  ('90000000-0000-4000-8000-000000000003', 'WRN-000003', '80000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000001', 'MANUFACTURER', DATE_SUB(CURDATE(), INTERVAL 359 DAY), DATE_ADD(CURDATE(), INTERVAL 6 DAY), 'Display Panel & Power Board', 'prosupport@dell.example', 'CLAIM_IN_PROGRESS');

INSERT IGNORE INTO `warranty_claims`
  (`id`, `claimNumber`, `assetId`, `warrantyId`, `reportedById`, `technicianId`, `vendorId`, `problem`, `status`, `verifiedAt`, `submittedAt`)
VALUES
  ('91000000-0000-4000-8000-000000000001', 'CLM-000001', '80000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000005', '50000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000001', 'Display flickering intermittently on USB-C input', 'CLAIM_SUBMITTED', NOW(), NOW());

INSERT IGNORE INTO `maintenance_records`
  (`id`, `recordNumber`, `assetId`, `technicianId`, `vendorId`, `maintenanceType`, `problem`, `priority`, `status`, `startedAt`, `completedAt`, `cost`, `resolution`, `warrantyCovered`, `nextDueAt`)
VALUES
  ('92000000-0000-4000-8000-000000000001', 'MNT-000001', '80000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000001', 'CORRECTIVE', 'USB-C controller diagnostic and panel swap', 'HIGH', 'IN_PROGRESS', NOW(), NULL, 0.00, NULL, 1, NULL),
  ('92000000-0000-4000-8000-000000000002', 'MNT-000002', '80000000-0000-4000-8000-000000000004', '50000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000003', 'PREVENTIVE', 'Quarterly IOS-XE firmware & fan inspection', 'MEDIUM', 'COMPLETED', DATE_SUB(NOW(), INTERVAL 3 HOUR), NOW(), 150.00, 'Firmware updated to recommended release.', 0, DATE_ADD(NOW(), INTERVAL 5 DAY));

INSERT IGNORE INTO `service_requests`
  (`id`, `ticketNumber`, `requesterId`, `assetId`, `category`, `priority`, `description`, `status`, `slaDueAt`)
VALUES
  ('93000000-0000-4000-8000-000000000001', 'TKT-000001', '50000000-0000-4000-8000-000000000006', '80000000-0000-4000-8000-000000000001', 'ACCESSORY', 'MEDIUM', 'Need USB-C multiport docking station for workstation.', 'OPEN', DATE_ADD(NOW(), INTERVAL 48 HOUR));

INSERT IGNORE INTO `asset_retirements`
  (`id`, `retirementNumber`, `assetId`, `requestedById`, `previousStatus`, `reason`, `status`)
VALUES
  ('94000000-0000-4000-8000-000000000001', 'RET-000001', '80000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000003', 'UNDER_REPAIR', 'Evaluating end-of-life replacement if panel claim fails', 'REQUESTED');

-- ---------------------------------------------------------------------------
-- 10. Procurement & Inventory
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO `procurement_requests`
  (`id`, `requestNumber`, `title`, `justification`, `status`, `totalEstimate`, `requesterId`, `departmentId`, `vendorId`, `managerApprovedById`, `managerApprovedAt`, `procurementApprovedById`, `procurementApprovedAt`)
VALUES
  ('a0000000-0000-4000-8000-000000000001', 'PR-000001', 'Q2 Engineering Laptops Replenishment', 'Buffer stock for planned engineering onboarding', 'PROCUREMENT_APPROVED', 14495.00, '50000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000005', NOW(), '50000000-0000-4000-8000-000000000004', NOW());

INSERT IGNORE INTO `procurement_items`
  (`id`, `requestId`, `categoryId`, `modelId`, `description`, `quantity`, `unitPrice`, `taxRate`)
VALUES
  ('a1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000002', 'MacBook Pro 16 M3 Pro', 5, 2899.00, 0.00);

INSERT IGNORE INTO `purchase_orders`
  (`id`, `poNumber`, `requestId`, `vendorId`, `createdById`, `status`, `orderDate`, `expectedDelivery`, `subtotal`, `taxTotal`, `total`)
VALUES
  ('a2000000-0000-4000-8000-000000000001', 'PO-000001', 'a0000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000004', 'ISSUED', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 14 DAY), 14495.00, 0.00, 14495.00);

INSERT IGNORE INTO `purchase_order_items`
  (`id`, `purchaseOrderId`, `categoryId`, `modelId`, `locationId`, `description`, `quantity`, `unitPrice`, `taxRate`, `receivedQty`, `warrantyMonths`, `unitName`)
VALUES
  ('a3000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'MacBook Pro 16 M3 Pro', 5, 2899.00, 0.00, 0, 24, 'MacBook Pro 16 M3');

INSERT IGNORE INTO `inventory`
  (`id`, `sku`, `name`, `categoryId`, `locationId`, `itemType`, `quantity`, `reorderLevel`, `unitCost`)
VALUES
  ('b0000000-0000-4000-8000-000000000001', 'INV-000001', 'USB-C 100W Docking Station', '60000000-0000-4000-8000-000000000014', '30000000-0000-4000-8000-000000000001', 'ACCESSORY', 3, 5, 185.00);

INSERT IGNORE INTO `inventory_movements`
  (`id`, `itemId`, `toLocationId`, `userId`, `movementType`, `quantity`, `reason`)
VALUES
  ('b1000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002', 'IN', 3, 'Opening inventory balance');

-- ---------------------------------------------------------------------------
-- 11. Sample Notification & Audit Log
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO `notifications`
  (`id`, `userId`, `type`, `title`, `message`, `entityType`, `entityId`)
VALUES
  ('c0000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002', 'WARRANTY_EXPIRY', 'Warranty expiring', 'Warranty WRN-000001 for ITAM-LT-001 expires in 30 days or less.', 'Warranty', '90000000-0000-4000-8000-000000000001');

INSERT IGNORE INTO `audit_logs`
  (`id`, `userId`, `action`, `entityType`, `entityId`, `newValues`, `ipAddress`)
VALUES
  ('d0000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', 'SYSTEM_SEED', 'System', 'itam', '{"status":"seeded"}', '127.0.0.1');
