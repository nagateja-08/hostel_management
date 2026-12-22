# PG PayTrack

A production-quality Paying Guest (PG) property, resident, room occupancy, and monthly rent ledger platform built for Indian PG owners.

## Key Capabilities

- **Dashboard**: Real-time Expected vs. Collected vs. Outstanding rent metrics, 6-month collection bar chart, payment status breakdown (`Paid`, `Partially Paid`, `Pending`), recent transactions, and quick WhatsApp rent reminders.
- **Tenant Management**: Full resident directory with room filtering, status filtering (`Active` / `Inactive`), add/edit/delete forms with room bed-capacity checks, and individual resident ledger pages (`/tenants/:id`).
- **Room Management**: Table and grid views showing capacity, occupied/available beds, monthly tariff, room status (`Vacant`, `Partially Occupied`, `Full`, `Maintenance`), and occupancy updates.
- **Payment Ledger & Manual Verification**: Supports `UPI`, `Cash`, and `Bank Transfer` with **multiple partial payments per billing month**. UPI references are never auto-verified—the owner must explicitly confirm receipt before reducing a resident's balance. Includes CSV export.
- **Outstanding Payments & WhatsApp Reminders**: Filterable pending/partially paid/overdue list with editable pre-filled WhatsApp reminder previews and reminder audit logs.
- **Reports & Exports**: Monthly collection report, outstanding aging report, payment method distribution, and per-resident payment history with CSV downloads.
- **Settings**: Property profile, UPI ID, default rent/deposit/due-day settings, customizable WhatsApp reminder template, and password management.

---

## Tech Stack

- **Frontend**: React 18, Vite, TypeScript, Tailwind CSS, React Router, Axios, Lucide React, Recharts
- **Backend**: Python FastAPI, SQLAlchemy 2.0, Pydantic v2, PyJWT, bcrypt
- **Database**: SQLite (local development), PostgreSQL via `psycopg` (production on Render)

---

## Local Development

### 1. Backend Setup

```bash
cd pg-paytrack/backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

On startup (`DEMO_SEED_ENABLED=true`), if the database has no owners yet, PG PayTrack seeds a realistic demo PG property with separate Admin and Resident portals:
- **PG Admin Demo**: `rajesh@srisairesidency.in` / `PayTrack@2026`
- **Tenant Portal Demo**: `pranav.k@gmail.com` (or mobile `9611556677`) / `Tenant@2026`

### 2. Frontend Setup

```bash
cd pg-paytrack/frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. In local dev, Vite proxies `/api` to `http://127.0.0.1:8000`, or you can set `VITE_API_BASE_URL=http://localhost:8000/api`.

### 3. Run Backend Tests

```bash
cd pg-paytrack/backend
pytest -v
```

---

## Render Deployment

`render.yaml` defines the full stack:
1. **Render PostgreSQL** (`pg-paytrack-db`)
2. **Render Web Service** (`pg-paytrack-api`, rootDir: `backend`)
3. **Render Static Site** (`pg-paytrack-web`, rootDir: `frontend`, SPA rewrite `/* -> /index.html`)

### Production Environment Variables

**Backend (`pg-paytrack-api`)**:
- `ENVIRONMENT=production`
- `DATABASE_URL` (auto-linked from Render PostgreSQL)
- `JWT_SECRET_KEY` (auto-generated secure secret via Render)
- `CORS_ORIGINS` (your Render static site URL, e.g. `https://pg-paytrack-web.onrender.com`)
- `FRONTEND_URL` (your Render static site URL)
- `DEMO_SEED_ENABLED` (`true` for demo data on fresh DB, or `false` for clean production)

**Frontend (`pg-paytrack-web`)**:
- `VITE_API_BASE_URL` (your Render API URL + `/api`, e.g. `https://pg-paytrack-api.onrender.com/api`)
