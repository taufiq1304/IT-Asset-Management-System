# AssetGuard Enterprise — IT Asset Lifecycle & Warranty Management System

An enterprise-grade, security-hardened IT Asset Lifecycle, Warranty, Procurement, Maintenance, and Service Management platform built with **React.js + Tailwind CSS**, **Node.js + Express.js**, **MySQL**, and **Sequelize ORM**.

---

## Key Capabilities

- **Authentication & RBAC:** JWT access tokens, rotating HTTP-only refresh tokens with reuse detection, CSRF double-submit token protection, bcrypt password hashing, account lockout after failed attempts, password reset flow, 7 enterprise roles, and 29 granular permissions enforced on the backend.
- **Asset Lifecycle & QR Tracking:** Full status state machine (`REQUESTED → APPROVED → ORDERED → RECEIVED → VERIFIED → IN_STOCK → ASSIGNED → IN_USE → UNDER_REPAIR → IN_TRANSIT → LOST / STOLEN → RETIRED → DISPOSED`) with immutable `asset_lifecycle_history`, authenticated QR code generation/scanning, and document attachments.
- **Assignments & Transfers:** Employee/department/location assignments, acknowledgement, condition-tracked returns, and multi-step transfers (`REQUESTED → APPROVED → IN_TRANSIT → ACCEPTED`).
- **Warranty & Claims Management:** Automated 90/60/30/7/0-day expiry detection without duplicate alerts, email/in-app notifications, and full claim workflow (`ISSUE_REPORTED → VERIFICATION → ELIGIBLE → CLAIM_SUBMITTED → VENDOR_RESPONSE → APPROVED/REJECTED → REPAIR_REPLACEMENT → RETURNED → CLOSED`).
- **Maintenance, ITSM & Retirements:** Preventive/corrective maintenance with repair cost & problematic asset/model/vendor analytics, SLA-tracked IT Service Requests, and NIST-style data-wipe verified retirement/disposal workflows.
- **Procurement, Vendors & Inventory:** Multi-stage Purchase Requests (`DRAFT → SUBMITTED → MANAGER_APPROVED → PROCUREMENT_APPROVED`), Purchase Orders that automatically create assets and register warranties upon goods receipt, vendor performance scorecards, and stock movement tracking with low-stock alerts.
- **Dashboards, Reports & Audit Trail:** Role-specific dashboards (Admin, Asset Manager, Employee), 15 operational/financial/compliance reports exportable in **JSON, CSV, Excel (.xlsx), and PDF**, and an append-only immutable `audit_logs` trail.

---

## Project Structure

```text
├── backend/
│   ├── scripts/           # setup-env.js, dev-sqlite.js
│   ├── src/
│   │   ├── config/        # Environment & security configuration
│   │   ├── constants/     # Roles, permissions, state transitions, SLA hours
│   │   ├── controllers/   # Thin HTTP request/response handlers
│   │   ├── database/      # Sequelize connection, migrate.js, seed.js, reset.js
│   │   ├── middleware/    # Auth, RBAC, Helmet/CORS/CSRF/rate-limit, Multer upload, validation, errors
│   │   ├── models/        # 30+ Sequelize models, indexes, associations, immutability hooks
│   │   ├── routes/        # Modular /api/v1 REST routers
│   │   ├── services/      # Business logic, transactions, reporting, scheduler
│   │   ├── utils/         # Access scoping, crypto, query builder, errors, response helpers
│   │   ├── validators/    # express-validator chains
│   │   ├── app.js         # Express application wiring
│   │   └── server.js      # Server entrypoint & graceful shutdown
│   └── tests/             # Jest + Supertest integration, RBAC, security & workflow suites
├── frontend/
│   └── src/
│       ├── api/           # Axios client with automatic refresh-token & CSRF handling
│       ├── components/    # Layout, RBAC <Can />, DataTable, Modal, Badges
│       ├── context/       # AuthContext, ToastContext
│       └── pages/         # Dashboards, Assets, Warranties, Operations, Procurement, Reports, Admin
├── docs/
│   ├── BRD.md             # Business Requirements Document
│   ├── SRS.md             # Software Requirements Specification
│   ├── ARCHITECTURE.md    # System & Security Architecture
│   └── DATABASE.md        # Database Schema & ERD
└── docker-compose.yml     # MySQL 8.4 container for local/production-like setup
```

---

## Quick Start

### 1. Install Dependencies & Generate `.env`
```bash
npm run setup
```
Edit `backend/.env` and set your MySQL password (`DB_PASSWORD`), or use the zero-dependency SQLite local mode below.

### 2. Run with MySQL (Recommended / Production)
```bash
docker compose up -d mysql
npm run migrate
npm run seed
npm run dev
```

### 3. Run Locally with SQLite (Zero External DB Setup)
```bash
npm run dev:sqlite
```
On first run, `backend/seed-credentials.txt` (gitignored) is created with the generated initial Super Admin and demo role account credentials unless `ADMIN_PASSWORD` / `DEMO_PASSWORD` are set in `backend/.env`.

### 4. Run Tests & Production Build
```bash
npm test
npm run build
```

---

## Documentation Index

- [Business Requirements Document (BRD)](docs/BRD.md)
- [Software Requirements Specification (SRS)](docs/SRS.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [Database Design & Schema](docs/DATABASE.md)
