# Business Requirements Document (BRD)
## IT Asset Lifecycle & Warranty Management System

### 1. Executive Summary
Organizations face significant financial leakage, security exposure, and compliance risk when hardware and software assets are tracked across spreadsheets or disconnected tools. AssetGuard Enterprise centralizes asset onboarding, assignment, transfers, warranty monitoring, maintenance, procurement, IT service requests, and certified disposal into a single auditable platform.

### 2. Business Objectives
- **100% Asset Visibility:** Maintain a single source of truth for every IT asset from procurement request through certified disposal.
- **Minimize Unplanned Cost:** Detect warranties expiring at 90, 60, 30, and 7 days to avoid out-of-warranty repair expenses.
- **Enforce Segregation of Duties:** Require multi-level approvals for procurement, transfers, and retirements (requesters cannot approve their own requests except Super Admin override).
- **Security & Regulatory Compliance:** Enforce least-privilege RBAC, protect sensitive financial/license data from unauthorized roles, verify data wipes prior to disposal, and retain an immutable audit trail.

### 3. Stakeholders & Roles
| Role | Responsibilities |
|---|---|
| **Super Admin** | Full system configuration, role/permission management, user administration, emergency overrides. |
| **IT Asset Manager** | End-to-end asset lifecycle ownership, assignments, transfers, warranties, inventory, retirements. |
| **IT Technician** | Maintenance execution, repair diagnostics, warranty claim troubleshooting, ITSM ticket fulfillment. |
| **Procurement Officer** | Vendor management, purchase order creation/issuance, goods receipt and asset onboarding. |
| **Department Manager** | Department-scoped asset visibility, transfer/procurement approvals. |
| **Employee** | View personally assigned assets/warranties, acknowledge asset receipt, raise IT service requests. |
| **Auditor** | Read-only inspection of asset registers, reports, and immutable audit logs. |

### 4. Key Business Processes
1. **Procure-to-Asset:** Purchase Request → Department Manager Approval → Procurement Approval → Purchase Order → Issued → Goods Received → Automated Asset & Manufacturer Warranty Creation.
2. **Assign-to-Return:** In-Stock Asset → Assigned to Employee → Employee Acknowledges (`IN_USE`) → Returned (`IN_STOCK`) with return condition grading.
3. **Inter-Branch / User Transfer:** Transfer Requested → Approved → Dispatched (`IN_TRANSIT`) → Accepted at destination.
4. **Warranty Lifecycle & Claims:** Automated daily/scheduled scan → Alerting at 90/60/30/7/0 days → Claim workflow from Issue Reported to Vendor Approval, Repair/Replacement, and Closure.
5. **Retire-to-Dispose:** Retirement Request → Approval (`RETIRED`) → Data Wipe Verification (`DATA_WIPED`) → Disposal with Vendor & Certificate Number (`DISPOSED`).
