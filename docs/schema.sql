-- =============================================================================
-- IT Asset Lifecycle & Warranty Management System — MySQL 8.4 Schema
-- Matches Sequelize models in backend/src/models/index.js
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `itam`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `itam`;

SET FOREIGN_KEY_CHECKS = 0;

-- 1. RBAC: Roles, Permissions, Role-Permissions
CREATE TABLE IF NOT EXISTS `roles` (
  `id` CHAR(36) NOT NULL,
  `name` VARCHAR(64) NOT NULL,
  `description` VARCHAR(255) NOT NULL DEFAULT '',
  `isSystem` TINYINT(1) NOT NULL DEFAULT 1,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_roles_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `permissions` (
  `id` CHAR(36) NOT NULL,
  `code` VARCHAR(64) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `module` VARCHAR(64) NOT NULL,
  `description` VARCHAR(255) NOT NULL DEFAULT '',
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_permissions_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `role_permissions` (
  `id` CHAR(36) NOT NULL,
  `roleId` CHAR(36) NOT NULL,
  `permissionId` CHAR(36) NOT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_role_permissions_pair` (`roleId`, `permissionId`),
  CONSTRAINT `fk_role_permissions_role` FOREIGN KEY (`roleId`) REFERENCES `roles` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_role_permissions_permission` FOREIGN KEY (`permissionId`) REFERENCES `permissions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Organization: Departments, Locations, Teams, Users
CREATE TABLE IF NOT EXISTS `departments` (
  `id` CHAR(36) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `code` VARCHAR(32) NOT NULL,
  `description` VARCHAR(500) NULL,
  `parentId` CHAR(36) NULL,
  `managerId` CHAR(36) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deletedAt` DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_departments_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `locations` (
  `id` CHAR(36) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `code` VARCHAR(32) NOT NULL,
  `type` VARCHAR(32) NOT NULL DEFAULT 'BRANCH',
  `address` VARCHAR(255) NULL,
  `city` VARCHAR(80) NULL,
  `country` VARCHAR(80) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deletedAt` DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_locations_code` (`code`),
  INDEX `idx_locations_type` (`type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `teams` (
  `id` CHAR(36) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `description` VARCHAR(500) NULL,
  `departmentId` CHAR(36) NULL,
  `leadId` CHAR(36) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deletedAt` DATETIME NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_teams_department` FOREIGN KEY (`departmentId`) REFERENCES `departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id` CHAR(36) NOT NULL,
  `employeeCode` VARCHAR(32) NOT NULL,
  `firstName` VARCHAR(80) NOT NULL,
  `lastName` VARCHAR(80) NOT NULL,
  `email` VARCHAR(180) NOT NULL,
  `passwordHash` VARCHAR(255) NOT NULL,
  `phone` VARCHAR(32) NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  `failedLoginAttempts` INT NOT NULL DEFAULT 0,
  `lockedUntil` DATETIME NULL,
  `tokenVersion` INT NOT NULL DEFAULT 0,
  `mustChangePassword` TINYINT(1) NOT NULL DEFAULT 0,
  `lastLoginAt` DATETIME NULL,
  `passwordChangedAt` DATETIME NULL,
  `roleId` CHAR(36) NULL,
  `departmentId` CHAR(36) NULL,
  `locationId` CHAR(36) NULL,
  `teamId` CHAR(36) NULL,
  `managerId` CHAR(36) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deletedAt` DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_employeeCode` (`employeeCode`),
  UNIQUE KEY `uq_users_email` (`email`),
  INDEX `idx_users_status` (`status`),
  INDEX `idx_users_departmentId` (`departmentId`),
  INDEX `idx_users_roleId` (`roleId`),
  CONSTRAINT `fk_users_role` FOREIGN KEY (`roleId`) REFERENCES `roles` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_users_department` FOREIGN KEY (`departmentId`) REFERENCES `departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_users_location` FOREIGN KEY (`locationId`) REFERENCES `locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_users_team` FOREIGN KEY (`teamId`) REFERENCES `teams` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Catalog & Vendors
CREATE TABLE IF NOT EXISTS `asset_categories` (
  `id` CHAR(36) NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `code` VARCHAR(32) NOT NULL,
  `assetType` VARCHAR(24) NOT NULL DEFAULT 'HARDWARE',
  `description` VARCHAR(500) NULL,
  `isCustom` TINYINT(1) NOT NULL DEFAULT 0,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deletedAt` DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_asset_categories_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `asset_models` (
  `id` CHAR(36) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `manufacturer` VARCHAR(120) NULL,
  `modelNumber` VARCHAR(80) NULL,
  `specifications` JSON NULL,
  `categoryId` CHAR(36) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deletedAt` DATETIME NULL,
  PRIMARY KEY (`id`),
  INDEX `idx_asset_models_categoryId` (`categoryId`),
  CONSTRAINT `fk_asset_models_category` FOREIGN KEY (`categoryId`) REFERENCES `asset_categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `vendors` (
  `id` CHAR(36) NOT NULL,
  `name` VARCHAR(160) NOT NULL,
  `code` VARCHAR(32) NOT NULL,
  `email` VARCHAR(180) NULL,
  `phone` VARCHAR(40) NULL,
  `address` VARCHAR(255) NULL,
  `website` VARCHAR(180) NULL,
  `contactName` VARCHAR(120) NULL,
  `supportEmail` VARCHAR(180) NULL,
  `supportPhone` VARCHAR(40) NULL,
  `rating` DECIMAL(3,2) NULL,
  `notes` TEXT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deletedAt` DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_vendors_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `vendor_contracts` (
  `id` CHAR(36) NOT NULL,
  `vendorId` CHAR(36) NULL,
  `title` VARCHAR(160) NOT NULL,
  `contractNumber` VARCHAR(80) NOT NULL,
  `startDate` DATE NULL,
  `endDate` DATE NULL,
  `value` DECIMAL(14,2) NULL,
  `terms` TEXT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deletedAt` DATETIME NULL,
  PRIMARY KEY (`id`),
  INDEX `idx_vendor_contracts_vendorId` (`vendorId`),
  CONSTRAINT `fk_vendor_contracts_vendor` FOREIGN KEY (`vendorId`) REFERENCES `vendors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Procurement
CREATE TABLE IF NOT EXISTS `procurement_requests` (
  `id` CHAR(36) NOT NULL,
  `requestNumber` VARCHAR(32) NOT NULL,
  `title` VARCHAR(180) NOT NULL,
  `justification` TEXT NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
  `neededBy` DATE NULL,
  `totalEstimate` DECIMAL(14,2) NULL,
  `notes` TEXT NULL,
  `managerApprovedAt` DATETIME NULL,
  `procurementApprovedAt` DATETIME NULL,
  `rejectionReason` TEXT NULL,
  `requesterId` CHAR(36) NULL,
  `departmentId` CHAR(36) NULL,
  `managerApprovedById` CHAR(36) NULL,
  `procurementApprovedById` CHAR(36) NULL,
  `rejectedById` CHAR(36) NULL,
  `vendorId` CHAR(36) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_procurement_requests_number` (`requestNumber`),
  INDEX `idx_procurement_requests_status` (`status`),
  INDEX `idx_procurement_requests_departmentId` (`departmentId`),
  CONSTRAINT `fk_pr_requester` FOREIGN KEY (`requesterId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_pr_department` FOREIGN KEY (`departmentId`) REFERENCES `departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_pr_mgr_approver` FOREIGN KEY (`managerApprovedById`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_pr_proc_approver` FOREIGN KEY (`procurementApprovedById`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_pr_rejected_by` FOREIGN KEY (`rejectedById`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_pr_vendor` FOREIGN KEY (`vendorId`) REFERENCES `vendors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `procurement_items` (
  `id` CHAR(36) NOT NULL,
  `requestId` CHAR(36) NULL,
  `categoryId` CHAR(36) NULL,
  `modelId` CHAR(36) NULL,
  `description` VARCHAR(255) NOT NULL,
  `quantity` INT NOT NULL,
  `unitPrice` DECIMAL(14,2) NULL,
  `taxRate` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_pi_request` FOREIGN KEY (`requestId`) REFERENCES `procurement_requests` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_pi_category` FOREIGN KEY (`categoryId`) REFERENCES `asset_categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_pi_model` FOREIGN KEY (`modelId`) REFERENCES `asset_models` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `purchase_orders` (
  `id` CHAR(36) NOT NULL,
  `poNumber` VARCHAR(32) NOT NULL,
  `requestId` CHAR(36) NULL,
  `vendorId` CHAR(36) NULL,
  `createdById` CHAR(36) NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
  `orderDate` DATE NULL,
  `expectedDelivery` DATE NULL,
  `subtotal` DECIMAL(14,2) NULL,
  `taxTotal` DECIMAL(14,2) NULL,
  `total` DECIMAL(14,2) NULL,
  `invoiceNumber` VARCHAR(80) NULL,
  `deliveryNotes` TEXT NULL,
  `receivedAt` DATETIME NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_purchase_orders_number` (`poNumber`),
  INDEX `idx_purchase_orders_status` (`status`),
  INDEX `idx_purchase_orders_vendorId` (`vendorId`),
  CONSTRAINT `fk_po_request` FOREIGN KEY (`requestId`) REFERENCES `procurement_requests` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_po_vendor` FOREIGN KEY (`vendorId`) REFERENCES `vendors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_po_creator` FOREIGN KEY (`createdById`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `purchase_order_items` (
  `id` CHAR(36) NOT NULL,
  `purchaseOrderId` CHAR(36) NULL,
  `categoryId` CHAR(36) NULL,
  `modelId` CHAR(36) NULL,
  `locationId` CHAR(36) NULL,
  `description` VARCHAR(255) NOT NULL,
  `quantity` INT NOT NULL,
  `unitPrice` DECIMAL(14,2) NULL,
  `taxRate` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `receivedQty` INT NOT NULL DEFAULT 0,
  `warrantyMonths` INT NOT NULL DEFAULT 12,
  `unitName` VARCHAR(120) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_poi_po` FOREIGN KEY (`purchaseOrderId`) REFERENCES `purchase_orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_poi_category` FOREIGN KEY (`categoryId`) REFERENCES `asset_categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_poi_model` FOREIGN KEY (`modelId`) REFERENCES `asset_models` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_poi_location` FOREIGN KEY (`locationId`) REFERENCES `locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Assets, Assignments, Transfers, Lifecycle History
CREATE TABLE IF NOT EXISTS `assets` (
  `id` CHAR(36) NOT NULL,
  `assetCode` VARCHAR(32) NOT NULL,
  `assetTag` VARCHAR(64) NOT NULL,
  `serialNumber` VARCHAR(120) NULL,
  `name` VARCHAR(160) NOT NULL,
  `categoryId` CHAR(36) NULL,
  `modelId` CHAR(36) NULL,
  `vendorId` CHAR(36) NULL,
  `locationId` CHAR(36) NULL,
  `departmentId` CHAR(36) NULL,
  `currentUserId` CHAR(36) NULL,
  `purchaseOrderId` CHAR(36) NULL,
  `purchaseDate` DATE NULL,
  `purchaseCost` DECIMAL(14,2) NULL,
  `currency` VARCHAR(8) NOT NULL DEFAULT 'USD',
  `status` VARCHAR(32) NOT NULL DEFAULT 'IN_STOCK',
  `condition` VARCHAR(24) NOT NULL DEFAULT 'GOOD',
  `notes` TEXT NULL,
  `licenseKey` VARCHAR(255) NULL,
  `qrToken` VARCHAR(80) NOT NULL,
  `usefulLifeYears` INT NOT NULL DEFAULT 4,
  `salvageValue` DECIMAL(14,2) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deletedAt` DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_assets_code` (`assetCode`),
  UNIQUE KEY `uq_assets_tag` (`assetTag`),
  UNIQUE KEY `uq_assets_serial` (`serialNumber`),
  UNIQUE KEY `uq_assets_qrToken` (`qrToken`),
  INDEX `idx_assets_status` (`status`),
  INDEX `idx_assets_categoryId` (`categoryId`),
  INDEX `idx_assets_departmentId` (`departmentId`),
  INDEX `idx_assets_locationId` (`locationId`),
  INDEX `idx_assets_currentUserId` (`currentUserId`),
  INDEX `idx_assets_vendorId` (`vendorId`),
  CONSTRAINT `fk_assets_category` FOREIGN KEY (`categoryId`) REFERENCES `asset_categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_assets_model` FOREIGN KEY (`modelId`) REFERENCES `asset_models` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_assets_vendor` FOREIGN KEY (`vendorId`) REFERENCES `vendors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_assets_location` FOREIGN KEY (`locationId`) REFERENCES `locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_assets_department` FOREIGN KEY (`departmentId`) REFERENCES `departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_assets_currentUser` FOREIGN KEY (`currentUserId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_assets_po` FOREIGN KEY (`purchaseOrderId`) REFERENCES `purchase_orders` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `asset_assignments` (
  `id` CHAR(36) NOT NULL,
  `assetId` CHAR(36) NULL,
  `userId` CHAR(36) NULL,
  `assignedById` CHAR(36) NULL,
  `departmentId` CHAR(36) NULL,
  `locationId` CHAR(36) NULL,
  `assignedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expectedReturnAt` DATETIME NULL,
  `returnedAt` DATETIME NULL,
  `returnCondition` VARCHAR(24) NULL,
  `remarks` TEXT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  `overdueNotifiedAt` DATETIME NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_assignments_assetId` (`assetId`),
  INDEX `idx_assignments_userId` (`userId`),
  INDEX `idx_assignments_status` (`status`),
  CONSTRAINT `fk_assignments_asset` FOREIGN KEY (`assetId`) REFERENCES `assets` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_assignments_user` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_assignments_assignedBy` FOREIGN KEY (`assignedById`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_assignments_department` FOREIGN KEY (`departmentId`) REFERENCES `departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_assignments_location` FOREIGN KEY (`locationId`) REFERENCES `locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `asset_transfers` (
  `id` CHAR(36) NOT NULL,
  `transferNumber` VARCHAR(32) NOT NULL,
  `assetId` CHAR(36) NULL,
  `fromUserId` CHAR(36) NULL,
  `toUserId` CHAR(36) NULL,
  `fromDepartmentId` CHAR(36) NULL,
  `toDepartmentId` CHAR(36) NULL,
  `fromLocationId` CHAR(36) NULL,
  `toLocationId` CHAR(36) NULL,
  `requestedById` CHAR(36) NULL,
  `approvedById` CHAR(36) NULL,
  `acceptedById` CHAR(36) NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'REQUESTED',
  `reason` VARCHAR(500) NOT NULL,
  `remarks` TEXT NULL,
  `requestedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `approvedAt` DATETIME NULL,
  `transferredAt` DATETIME NULL,
  `acceptedAt` DATETIME NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_transfers_number` (`transferNumber`),
  INDEX `idx_transfers_assetId` (`assetId`),
  INDEX `idx_transfers_status` (`status`),
  CONSTRAINT `fk_transfers_asset` FOREIGN KEY (`assetId`) REFERENCES `assets` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_transfers_fromUser` FOREIGN KEY (`fromUserId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_transfers_toUser` FOREIGN KEY (`toUserId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_transfers_fromDept` FOREIGN KEY (`fromDepartmentId`) REFERENCES `departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_transfers_toDept` FOREIGN KEY (`toDepartmentId`) REFERENCES `departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_transfers_fromLoc` FOREIGN KEY (`fromLocationId`) REFERENCES `locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_transfers_toLoc` FOREIGN KEY (`toLocationId`) REFERENCES `locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_transfers_requestedBy` FOREIGN KEY (`requestedById`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_transfers_approvedBy` FOREIGN KEY (`approvedById`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_transfers_acceptedBy` FOREIGN KEY (`acceptedById`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `asset_lifecycle_history` (
  `id` CHAR(36) NOT NULL,
  `assetId` CHAR(36) NULL,
  `userId` CHAR(36) NULL,
  `oldStatus` VARCHAR(32) NULL,
  `newStatus` VARCHAR(32) NOT NULL,
  `reason` VARCHAR(255) NULL,
  `remarks` TEXT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_lifecycle_assetId` (`assetId`),
  INDEX `idx_lifecycle_createdAt` (`createdAt`),
  CONSTRAINT `fk_lifecycle_asset` FOREIGN KEY (`assetId`) REFERENCES `assets` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_lifecycle_user` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Warranties, Claims, Maintenance, Service Requests, Retirements
CREATE TABLE IF NOT EXISTS `warranties` (
  `id` CHAR(36) NOT NULL,
  `warrantyNumber` VARCHAR(40) NOT NULL,
  `assetId` CHAR(36) NULL,
  `vendorId` CHAR(36) NULL,
  `type` VARCHAR(32) NOT NULL DEFAULT 'MANUFACTURER',
  `startDate` DATE NOT NULL,
  `endDate` DATE NOT NULL,
  `coverage` TEXT NULL,
  `exclusions` TEXT NULL,
  `supportContact` VARCHAR(180) NULL,
  `contractNumber` VARCHAR(80) NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  `lastAlertBucket` INT NULL,
  `notes` TEXT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deletedAt` DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_warranties_number` (`warrantyNumber`),
  INDEX `idx_warranties_assetId` (`assetId`),
  INDEX `idx_warranties_status` (`status`),
  INDEX `idx_warranties_endDate` (`endDate`),
  CONSTRAINT `fk_warranties_asset` FOREIGN KEY (`assetId`) REFERENCES `assets` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_warranties_vendor` FOREIGN KEY (`vendorId`) REFERENCES `vendors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `warranty_claims` (
  `id` CHAR(36) NOT NULL,
  `claimNumber` VARCHAR(32) NOT NULL,
  `assetId` CHAR(36) NULL,
  `warrantyId` CHAR(36) NULL,
  `reportedById` CHAR(36) NULL,
  `technicianId` CHAR(36) NULL,
  `vendorId` CHAR(36) NULL,
  `problem` TEXT NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'ISSUE_REPORTED',
  `reportedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `verifiedAt` DATETIME NULL,
  `submittedAt` DATETIME NULL,
  `vendorRespondedAt` DATETIME NULL,
  `resolvedAt` DATETIME NULL,
  `closedAt` DATETIME NULL,
  `resolution` TEXT NULL,
  `rejectionReason` TEXT NULL,
  `cost` DECIMAL(14,2) NULL,
  `coveredByWarranty` TINYINT(1) NOT NULL DEFAULT 1,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_warranty_claims_number` (`claimNumber`),
  INDEX `idx_claims_assetId` (`assetId`),
  INDEX `idx_claims_status` (`status`),
  CONSTRAINT `fk_claims_asset` FOREIGN KEY (`assetId`) REFERENCES `assets` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_claims_warranty` FOREIGN KEY (`warrantyId`) REFERENCES `warranties` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_claims_reporter` FOREIGN KEY (`reportedById`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_claims_technician` FOREIGN KEY (`technicianId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_claims_vendor` FOREIGN KEY (`vendorId`) REFERENCES `vendors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `maintenance_records` (
  `id` CHAR(36) NOT NULL,
  `recordNumber` VARCHAR(32) NOT NULL,
  `assetId` CHAR(36) NULL,
  `technicianId` CHAR(36) NULL,
  `vendorId` CHAR(36) NULL,
  `warrantyClaimId` CHAR(36) NULL,
  `maintenanceType` VARCHAR(24) NOT NULL,
  `problem` TEXT NOT NULL,
  `priority` VARCHAR(16) NOT NULL DEFAULT 'MEDIUM',
  `status` VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  `scheduledAt` DATETIME NULL,
  `startedAt` DATETIME NULL,
  `completedAt` DATETIME NULL,
  `cost` DECIMAL(14,2) NULL,
  `parts` JSON NULL,
  `resolution` TEXT NULL,
  `warrantyCovered` TINYINT(1) NOT NULL DEFAULT 0,
  `nextDueAt` DATETIME NULL,
  `dueNotifiedAt` DATETIME NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_maintenance_number` (`recordNumber`),
  INDEX `idx_maintenance_assetId` (`assetId`),
  INDEX `idx_maintenance_status` (`status`),
  INDEX `idx_maintenance_nextDueAt` (`nextDueAt`),
  CONSTRAINT `fk_maintenance_asset` FOREIGN KEY (`assetId`) REFERENCES `assets` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_maintenance_technician` FOREIGN KEY (`technicianId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_maintenance_vendor` FOREIGN KEY (`vendorId`) REFERENCES `vendors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_maintenance_claim` FOREIGN KEY (`warrantyClaimId`) REFERENCES `warranty_claims` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `service_requests` (
  `id` CHAR(36) NOT NULL,
  `ticketNumber` VARCHAR(32) NOT NULL,
  `requesterId` CHAR(36) NULL,
  `technicianId` CHAR(36) NULL,
  `assetId` CHAR(36) NULL,
  `category` VARCHAR(32) NOT NULL,
  `priority` VARCHAR(16) NOT NULL DEFAULT 'MEDIUM',
  `description` TEXT NOT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  `slaDueAt` DATETIME NULL,
  `resolution` TEXT NULL,
  `pendingReason` VARCHAR(255) NULL,
  `openedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `assignedAt` DATETIME NULL,
  `resolvedAt` DATETIME NULL,
  `closedAt` DATETIME NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_service_requests_number` (`ticketNumber`),
  INDEX `idx_tickets_status` (`status`),
  INDEX `idx_tickets_requesterId` (`requesterId`),
  INDEX `idx_tickets_technicianId` (`technicianId`),
  CONSTRAINT `fk_tickets_requester` FOREIGN KEY (`requesterId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_tickets_technician` FOREIGN KEY (`technicianId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_tickets_asset` FOREIGN KEY (`assetId`) REFERENCES `assets` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `asset_retirements` (
  `id` CHAR(36) NOT NULL,
  `retirementNumber` VARCHAR(32) NOT NULL,
  `assetId` CHAR(36) NULL,
  `requestedById` CHAR(36) NULL,
  `approvedById` CHAR(36) NULL,
  `dataWipeVerifiedById` CHAR(36) NULL,
  `disposalVendorId` CHAR(36) NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'REQUESTED',
  `previousStatus` VARCHAR(32) NULL,
  `reason` VARCHAR(500) NOT NULL,
  `retirementDate` DATE NULL,
  `dataWipeStatus` VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  `dataWipeVerifiedAt` DATETIME NULL,
  `disposalMethod` VARCHAR(80) NULL,
  `certificateNumber` VARCHAR(80) NULL,
  `disposedAt` DATETIME NULL,
  `remarks` TEXT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_retirements_number` (`retirementNumber`),
  INDEX `idx_retirements_assetId` (`assetId`),
  INDEX `idx_retirements_status` (`status`),
  CONSTRAINT `fk_retirements_asset` FOREIGN KEY (`assetId`) REFERENCES `assets` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_retirements_requestedBy` FOREIGN KEY (`requestedById`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_retirements_approvedBy` FOREIGN KEY (`approvedById`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_retirements_wipeVerifier` FOREIGN KEY (`dataWipeVerifiedById`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_retirements_vendor` FOREIGN KEY (`disposalVendorId`) REFERENCES `vendors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Inventory
CREATE TABLE IF NOT EXISTS `inventory` (
  `id` CHAR(36) NOT NULL,
  `sku` VARCHAR(64) NOT NULL,
  `name` VARCHAR(160) NOT NULL,
  `categoryId` CHAR(36) NULL,
  `locationId` CHAR(36) NULL,
  `itemType` VARCHAR(24) NOT NULL DEFAULT 'CONSUMABLE',
  `quantity` INT NOT NULL DEFAULT 0,
  `reorderLevel` INT NOT NULL DEFAULT 5,
  `unitCost` DECIMAL(14,2) NULL,
  `lastLowStockAlertAt` DATETIME NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deletedAt` DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_inventory_sku` (`sku`),
  INDEX `idx_inventory_locationId` (`locationId`),
  INDEX `idx_inventory_categoryId` (`categoryId`),
  CONSTRAINT `fk_inventory_category` FOREIGN KEY (`categoryId`) REFERENCES `asset_categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_location` FOREIGN KEY (`locationId`) REFERENCES `locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `inventory_movements` (
  `id` CHAR(36) NOT NULL,
  `itemId` CHAR(36) NULL,
  `fromLocationId` CHAR(36) NULL,
  `toLocationId` CHAR(36) NULL,
  `userId` CHAR(36) NULL,
  `movementType` VARCHAR(24) NOT NULL,
  `quantity` INT NOT NULL,
  `reason` VARCHAR(255) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_inv_movements_itemId` (`itemId`),
  CONSTRAINT `fk_inv_movements_item` FOREIGN KEY (`itemId`) REFERENCES `inventory` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_inv_movements_fromLoc` FOREIGN KEY (`fromLocationId`) REFERENCES `locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_inv_movements_toLoc` FOREIGN KEY (`toLocationId`) REFERENCES `locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_inv_movements_user` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Notifications, Documents, Audit Logs, Auth Tokens & System Tables
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` CHAR(36) NOT NULL,
  `userId` CHAR(36) NULL,
  `type` VARCHAR(64) NOT NULL,
  `title` VARCHAR(180) NOT NULL,
  `message` TEXT NOT NULL,
  `entityType` VARCHAR(64) NULL,
  `entityId` VARCHAR(64) NULL,
  `readAt` DATETIME NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_notifications_user_read` (`userId`, `readAt`),
  CONSTRAINT `fk_notifications_user` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `documents` (
  `id` CHAR(36) NOT NULL,
  `entityType` VARCHAR(64) NOT NULL,
  `entityId` VARCHAR(64) NOT NULL,
  `fileName` VARCHAR(255) NOT NULL,
  `originalName` VARCHAR(255) NOT NULL,
  `mimeType` VARCHAR(120) NOT NULL,
  `size` INT NOT NULL,
  `uploadedById` CHAR(36) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deletedAt` DATETIME NULL,
  PRIMARY KEY (`id`),
  INDEX `idx_documents_entity` (`entityType`, `entityId`),
  CONSTRAINT `fk_documents_uploadedBy` FOREIGN KEY (`uploadedById`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` CHAR(36) NOT NULL,
  `userId` CHAR(36) NULL,
  `action` VARCHAR(80) NOT NULL,
  `entityType` VARCHAR(64) NOT NULL,
  `entityId` VARCHAR(64) NULL,
  `oldValues` JSON NULL,
  `newValues` JSON NULL,
  `ipAddress` VARCHAR(64) NULL,
  `userAgent` VARCHAR(255) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_audit_entity` (`entityType`, `entityId`),
  INDEX `idx_audit_action` (`action`),
  INDEX `idx_audit_createdAt` (`createdAt`),
  INDEX `idx_audit_userId` (`userId`),
  CONSTRAINT `fk_audit_user` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `refresh_tokens` (
  `id` CHAR(36) NOT NULL,
  `userId` CHAR(36) NULL,
  `replacedById` CHAR(36) NULL,
  `tokenHash` VARCHAR(128) NOT NULL,
  `expiresAt` DATETIME NOT NULL,
  `revokedAt` DATETIME NULL,
  `ipAddress` VARCHAR(64) NULL,
  `userAgent` VARCHAR(255) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_refresh_tokens_hash` (`tokenHash`),
  INDEX `idx_refresh_tokens_userId` (`userId`),
  CONSTRAINT `fk_refresh_tokens_user` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `id` CHAR(36) NOT NULL,
  `userId` CHAR(36) NULL,
  `tokenHash` VARCHAR(128) NOT NULL,
  `expiresAt` DATETIME NOT NULL,
  `usedAt` DATETIME NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_reset_tokens_hash` (`tokenHash`),
  CONSTRAINT `fk_reset_tokens_user` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `settings` (
  `key` VARCHAR(80) NOT NULL,
  `value` TEXT NOT NULL,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sequences` (
  `name` VARCHAR(40) NOT NULL,
  `current` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `email_outbox` (
  `id` CHAR(36) NOT NULL,
  `toAddress` VARCHAR(180) NOT NULL,
  `subject` VARCHAR(180) NOT NULL,
  `body` TEXT NOT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
