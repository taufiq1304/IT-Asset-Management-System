# Database Design & Schema

## 1. Entity-Relationship Overview

```mermaid
erDiagram
    ROLES ||--o{ USERS : assigns
    ROLES }o--o{ PERMISSIONS : grants
    DEPARTMENTS ||--o{ USERS : contains
    LOCATIONS ||--o{ USERS : houses
    TEAMS ||--o{ USERS : groups
    ASSET_CATEGORIES ||--o{ ASSET_MODELS : classifies
    ASSET_CATEGORIES ||--o{ ASSETS : categorizes
    ASSET_MODELS ||--o{ ASSETS : defines
    VENDORS ||--o{ ASSETS : supplies
    VENDORS ||--o{ VENDOR_CONTRACTS : holds
    ASSETS ||--o{ ASSET_ASSIGNMENTS : tracks
    ASSETS ||--o{ ASSET_TRANSFERS : moves
    ASSETS ||--o{ ASSET_LIFECYCLE_HISTORY : logs
    ASSETS ||--o{ WARRANTIES : covered_by
    WARRANTIES ||--o{ WARRANTY_CLAIMS : initiates
    ASSETS ||--o{ MAINTENANCE_RECORDS : serviced_by
    ASSETS ||--o{ SERVICE_REQUESTS : referenced_in
    ASSETS ||--o{ ASSET_RETIREMENTS : retired_via
    PROCUREMENT_REQUESTS ||--o{ PROCUREMENT_ITEMS : contains
    PROCUREMENT_REQUESTS ||--o{ PURCHASE_ORDERS : generates
    PURCHASE_ORDERS ||--o{ PURCHASE_ORDER_ITEMS : contains
    PURCHASE_ORDERS ||--o{ ASSETS : onboards
    INVENTORY_ITEMS ||--o{ INVENTORY_MOVEMENTS : records
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ AUDIT_LOGS : triggers
```

## 2. Core Tables

| Table | Purpose | Key Constraints & Strategy |
|---|---|---|
| `roles`, `permissions`, `role_permissions` | RBAC definitions | Unique `name` / `code`, composite unique `(roleId, permissionId)` |
| `departments`, `locations`, `teams` | Organizational hierarchy | Soft deletes (`paranoid: true`), unique `code`, indexed `type` |
| `users` | Accounts & security state | `defaultScope` omits `passwordHash`; lockout fields; `tokenVersion`; soft delete |
| `asset_categories`, `asset_models` | Catalog taxonomy | 15 seeded system categories + custom categories; JSON specs on models |
| `vendors`, `vendor_contracts` | Supplier directory & SLAs | Soft deletes, rating decimal, contract value & terms |
| `assets` | Core asset registry | Unique `assetCode`, `assetTag`, `serialNumber`, `qrToken`; indexed FKs; soft delete |
| `asset_assignments` | Custody history | Tracks `assignedAt`, `expectedReturnAt`, `returnedAt`, `returnCondition` |
| `asset_transfers` | Inter-user/dept/location moves | Unique `transferNumber`, workflow timestamps (`approvedAt`, `transferredAt`, `acceptedAt`) |
| `asset_lifecycle_history` | Status transition ledger | **Immutable** (update/destroy blocked by Sequelize hooks), `updatedAt: false` |
| `warranties`, `warranty_claims` | Coverage & vendor claims | Indexed `endDate` & `status`; `lastAlertBucket` deduplicates 90/60/30/7/0d alerts |
| `maintenance_records` | Preventive & corrective work | Tracks technician, vendor, cost, JSON parts, `warrantyCovered`, `nextDueAt` |
| `service_requests` | ITSM tickets | Priority SLA deadlines (`slaDueAt`), status timestamps |
| `procurement_requests`, `procurement_items` | Requisition & approvals | Manager + procurement two-stage approval tracking |
| `purchase_orders`, `purchase_order_items` | Purchasing & receipt | Tracks subtotal, tax, total, `receivedQty`, `warrantyMonths` for auto-onboarding |
| `inventory`, `inventory_movements` | Consumables & accessories | Reorder threshold tracking, `IN`/`OUT`/`TRANSFER`/`ADJUSTMENT` ledger |
| `asset_retirements` | End-of-life & disposal | Data wipe verification timestamps, disposal method, certificate number |
| `documents` | Uploaded evidence/invoices | Polymorphic `(entityType, entityId)` index, soft delete |
| `notifications`, `email_outbox` | Alerting & SMTP queue | Indexed `(userId, readAt)` for fast unread badge counts |
| `audit_logs` | Security & compliance trail | **Immutable** (append-only hooks), captures actor, old/new JSON, IP, User-Agent |
| `refresh_tokens`, `password_reset_tokens` | Session & recovery security | Stores only `SHA-256` token hashes; `replacedById` supports reuse detection |
| `settings`, `sequences` | Config & atomic code counters | Row-locked `Sequence` generation (`AST-000001`, `WRN-000001`, etc.) |
