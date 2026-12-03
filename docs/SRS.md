# Software Requirements Specification (SRS)
## IT Asset Lifecycle & Warranty Management System

### 1. Functional Requirements

#### 1.1 Authentication & Security (FR-AUTH)
- **FR-AUTH-01:** Authenticate users via email and password verified with `bcryptjs` (configurable rounds, default 12).
- **FR-AUTH-02:** Issue short-lived JWT access tokens (`15m`) and rotating `HttpOnly` refresh token cookies (`7d`) stored hashed (`SHA-256`) in `refresh_tokens`.
- **FR-AUTH-03:** Detect refresh token reuse and immediately revoke all active refresh tokens for the compromised user.
- **FR-AUTH-04:** Enforce account lockout (`LOCKED` status + `lockedUntil`) after `LOCKOUT_MAX_ATTEMPTS` consecutive failed logins.
- **FR-AUTH-05:** Enforce password complexity (minimum 10 characters, upper, lower, digit, symbol) on creation, change, and reset, invalidating active sessions (`tokenVersion` increment).
- **FR-AUTH-06:** Protect cookie-based auth endpoints with double-submit CSRF tokens (`X-CSRF-Token` matching `csrfToken` cookie via `timingSafeEqual`).

#### 1.2 RBAC & Authorization (FR-RBAC)
- **FR-RBAC-01:** Support 7 system roles and 29 granular permission codes enforced via `authorize` / `authorizeAny` middleware on every API route.
- **FR-RBAC-02:** Scope asset queries by role (`EMPLOYEE` sees only assigned assets; `DEPARTMENT_MANAGER` sees department assets; financial fields stripped for non-authorized roles).

#### 1.3 Asset, Lifecycle & QR Management (FR-ASSET)
- **FR-ASSET-01:** Enforce valid state transitions via `ASSET_TRANSITIONS` and log every transition in the immutable `asset_lifecycle_history` table.
- **FR-ASSET-02:** Generate a cryptographically random `qrToken` per asset and render PNG QR labels pointing to `/scan/:qrToken`. Scanning requires authentication and authorization.

#### 1.4 Warranties, Maintenance & ITSM (FR-OPS)
- **FR-OPS-01:** Compute warranty status (`ACTIVE`, `EXPIRING_SOON`, `EXPIRED`) and send deduplicated alerts using `lastAlertBucket` for `90`, `60`, `30`, `7`, and `0` days.
- **FR-OPS-02:** Transition assets to `UNDER_REPAIR` during corrective maintenance and back to `IN_USE` on completion; compute repair count, total cost, average duration, and problematic assets/models/vendors.
- **FR-OPS-03:** Track IT Service Requests with priority-based SLA deadlines (`LOW`: 72h, `MEDIUM`: 48h, `HIGH`: 24h, `CRITICAL`: 8h).

#### 1.5 Procurement, Inventory & Reporting (FR-PROC)
- **FR-PROC-01:** Calculate line-item net, tax, and totals; on PO receipt, automatically create individual assets for hardware/software or increment stock for accessories/consumables, plus register initial warranties.
- **FR-PROC-02:** Generate 15 report types in JSON, CSV, Excel (`.xlsx`), and PDF formats.

### 2. Non-Functional Requirements
- **Security:** Helmet headers (HSTS in production), strict CORS allowlist, express-rate-limit, null-byte sanitization, parameterized Sequelize queries, extension + MIME allowlisted uploads.
- **Reliability:** ACID database transactions (`sequelize.transaction`) with row locks (`LOCK.UPDATE`) for assignments, transfers, stock moves, PO receiving, and retirements.
- **Auditability:** Append-only `audit_logs` and `asset_lifecycle_history` enforced by Sequelize hooks rejecting `update` and `destroy`.
