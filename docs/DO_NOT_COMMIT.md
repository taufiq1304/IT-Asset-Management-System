# Files & Folders That Must NOT Be Pushed to GitHub

All items below contain **secrets, generated credentials, local database state, uploaded user files, build artifacts, or dependencies** and are excluded by [`.gitignore`](../.gitignore).

## 1. Secrets, Environment & Credentials (Critical — Never Commit)
| Path | Reason |
|---|---|
| `.env`, `backend/.env`, `frontend/.env`, `.env.*` | Contains `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `DB_PASSWORD`, and `SMTP_PASS`. Commit only `backend/.env.example` with empty secret placeholders. |
| `seed-credentials.txt`, `backend/seed-credentials.txt` | Contains plain-text generated passwords for the seeded Super Admin and demo role accounts. |
| Private keys / TLS certs (`*.pem`, `*.key`, `*.pfx`, `*.crt`) | Server TLS/signing keys if added locally. |

## 2. Local Databases & User Uploads (Do Not Commit)
| Path | Reason |
|---|---|
| `backend/data/` (`backend/data/dev.sqlite`) | Local SQLite development database containing runtime records and password hashes. |
| `*.sqlite`, `*.sqlite3`, `*.db` | Any local database files created outside `backend/data/`. |
| `uploads/`, `backend/uploads/` | User-uploaded invoices, warranty documents, and disposal certificates. |
| `backend/uploads-test/` | Temporary upload directory created during Jest test runs. |

## 3. Dependencies & Build Artifacts (Do Not Commit)
| Path | Reason |
|---|---|
| `node_modules/`, `backend/node_modules/`, `frontend/node_modules/` | Installed npm packages (thousands of files; restored via `npm run setup`). |
| `dist/`, `frontend/dist/` | Compiled Vite production bundle (rebuilt via `npm run build`). |
| `coverage/` | Jest test coverage output. |

## 4. Logs, OS & IDE Files (Do Not Commit)
| Path | Reason |
|---|---|
| `*.log`, `npm-debug.log*` | Runtime and npm error logs. |
| `.DS_Store`, `Thumbs.db` | macOS and Windows folder thumbnail caches. |
| `.vscode/`, `.idea/` | Personal IDE workspace settings. |

---

## Verify Before Pushing to GitHub
Run `git status` before every commit/push and confirm none of the files above appear as untracked or staged:

```bash
git status --ignored
```
