# System Architecture

## 1. High-Level Topology

```mermaid
flowchart LR
    Client["React + Tailwind SPA (Vite)"] -->|HTTPS + Bearer JWT + CSRF| API["Express.js REST API (/api/v1)"]
    API --> MW["Security, Auth, RBAC, Validation Middleware"]
    MW --> Ctrl["Thin Controllers"]
    Ctrl --> Svc["Domain Services (Transactions & Locks)"]
    Svc --> ORM["Sequelize ORM Models"]
    ORM --> DB[("MySQL 8.4 / SQLite Dev")]
    Svc --> Store["Local Secure File Storage (/uploads)"]
    Svc --> Mail["SMTP Mailer / Email Outbox"]
    Sched["Background Scheduler"] --> Svc
```

## 2. Layered Backend Pattern
Every endpoint follows a strict separation of concerns:

`Route → Middleware (Auth / RBAC / Validation) → Controller → Service → Sequelize Model → MySQL`

- **Routes (`backend/src/routes/`):** Declare HTTP methods, paths, authorization requirements (`authorize` / `authorizeAny`), and validation chains. Zero business logic.
- **Controllers (`backend/src/controllers/`):** Extract request inputs, invoke service methods, and format uniform responses (`{ success: true, message, data, meta }`).
- **Services (`backend/src/services/`):** Encapsulate business rules, state machine validation, Sequelize transactions, notifications, and audit logging.
- **Models (`backend/src/models/`):** Define schema, foreign keys, indexes, scopes (`defaultScope` excluding `passwordHash`), and immutability hooks.

## 3. Security Architecture
- **Authentication:** Access JWT signed with `JWT_ACCESS_SECRET` (`15m` TTL) kept in memory on the frontend. Refresh token is an opaque 48-byte hex secret stored as a `SHA-256` hash in `refresh_tokens` and delivered in an `HttpOnly`, `SameSite=Lax` cookie scoped to `/api/v1/auth`.
- **CSRF Protection:** Double-submit cookie (`csrfToken`) verified against `X-CSRF-Token` using `crypto.timingSafeEqual`.
- **Session Revocation:** User `tokenVersion` is embedded in access JWTs and checked against the database on every authenticated request, enabling immediate global logout on password change or account deactivation.
- **Upload Security:** Multer disk storage with random filenames, size caps (`10MB`), and strict extension-to-MIME validation (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.docx`, `.xlsx`). Path traversal is prevented via `path.basename` + base-directory prefix verification.
- **Error Handling:** Centralized `errorHandler` maps Sequelize unique/validation/FK errors and `AppError` instances into uniform JSON error responses without leaking stack traces in production.
