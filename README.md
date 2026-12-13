# Riz Planner · Phase 1

React and Vite serve the dashboard. FastAPI provides a live health check.
All Home sections use a fixed sample week in frontend/src/sample.js.
Only the theme preference persists in browser storage. No PostgreSQL server,
credentials, or environment variables are required.

Use Python 3.12 and Node.js 22.12+ (tested with Node 24). Open two terminals
in the repository root.

## 1. FastAPI

On macOS or Linux:

```sh
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --reload
```

On Windows PowerShell:

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

## 2. React

```sh
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173 or the address Vite prints. On subsequent runs
use just the final command in each directory. Stop each with Ctrl+C.

For iPhone testing on trusted Wi-Fi, run the frontend with
`npm run dev -- --host 0.0.0.0` and open Vite's Network address on the phone.
Allow the Vite port through the PC firewall on the private network if needed.
The backend stays on loopback. Vite proxies /api to port 8000.

## Checks

- Visit http://127.0.0.1:8000/api/health and expect `{"status":"ok"}`.
  The header checks this endpoint through Vite every 15 seconds.
  Stop and restart FastAPI to verify Offline and Connected.
- Switch tabs, use browser Back, toggle the theme and reload.
- Run `npm run build` in frontend to check the production bundle.

Area names and icons live in frontend/src/areas.js. Future work can replace
sample data with API responses backed by PostgreSQL.
