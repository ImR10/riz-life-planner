# Riz Planner · Phase 3A

**Already set up?** Start with [PowerShell](#manual-startup-in-powershell)
or [Git Bash](#manual-startup-in-git-bash). For a new machine, follow
[first-time Windows setup](#first-time-windows-setup).

Open http://localhost:5173 and select **Manage areas** to create, edit, archive
or restore areas. Names are trimmed, 1–80 characters and unique ignoring case,
including archived names. Swipe the tabs horizontally on narrow screens.
Theme preference stays in browser storage.

## Tasks and weekly planning

For an existing installation, run the backend startup commands below.
The migration runner applies pending SQL files once. Migration 003 keeps planned dates and due dates intact. Backlog tasks use the Sunday before their previous Monday start.
Restart FastAPI after upgrading. No new dependencies or seed data are needed.

- **Add task** on Home lets you choose an active area. An area tab locks the
  form to that area. Edit on Home to reassign a task. Titles are required
  (up to 200 characters) and notes are optional (up to 5,000 characters).
- Weeks run Sunday through Saturday using the browser's local calendar.
  Use the arrows or **This week**. In the editor, picking a date sets its
  Sunday as the week start. Changing weeks keeps the planned weekday.
- **Planned day** controls when you intend to work on a task. Choose
  **Weekly backlog** to clear it. **Due date** is independent and can be
  outside the week. Upcoming due dates lists unfinished tasks due today
  or later across all weeks in the current view.
- Check a task to complete it or uncheck to reopen. The pencil edits it.
  The trash button asks for confirmation before permanent deletion.
- Archiving an area hides its tasks from all lists and blocks changes.
  Restoring the area brings them back with their dates and status intact.

Home and area tabs share a React task list. FastAPI reads active-area tasks
with GET /api/tasks. POST creates a row, PUT /api/tasks/{id} replaces its
editable fields and DELETE removes it. PostgreSQL stores one row per task
with an area foreign key. React updates the same list after successful writes.
Refresh to see changes from a different device or browser window.

Unfinished tasks stay in their original week until moved manually. A null
planned_day means backlog. A later carry-forward feature can move an open
task by updating week_start and clearing planned_day while retaining its ID
and due_date. Movement history would need separate storage.

## Start after a Windows reboot

Once setup is complete, choose manual or automatic startup. Your areas
survive restarts. Skip dependency installs and seeding on normal days.

### Manual startup in PowerShell

Open the project folder in Cursor or VS Code and open two PowerShell terminals
at the project root. If you use native PostgreSQL, start its service
and skip both Docker commands.

**Terminal 1 — PostgreSQL and FastAPI**

```powershell
Set-Location backend
docker desktop start
docker compose up -d --wait
.\.venv\Scripts\python.exe -m app.db
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8010 --reload
```

Wait for `Application startup complete`. If a command fails, fix that
error before continuing.

**Terminal 2 — React**

```powershell
Set-Location frontend
npm.cmd run dev
```

Open [Riz Planner](http://localhost:5173) or use the Local URL printed by
Vite. Keep both terminals open while using the app. To check all three
services, open [areas](http://localhost:5173/api/areas) and
[tasks](http://localhost:5173/api/tasks) through Vite. Both should return
JSON lists, even if empty. If Vite picked another port, use it for both links.

**To stop**, press Ctrl+C in each terminal. To stop PostgreSQL too,
run `docker compose stop` in the backend terminal. Your data stays in
the Docker volume.

### Manual startup in Git Bash

For the Docker setup on this PC, open two Git Bash terminals at the
project root. Skip these steps if the servers are already running.

**Terminal 1 — PostgreSQL and FastAPI**

```bash
cd backend &&
  docker desktop start &&
  docker compose up -d --wait &&
  .venv/Scripts/python.exe -m app.db &&
  .venv/Scripts/python.exe -m uvicorn app.main:app --port 8010 --reload
```

**Terminal 2 — React** (after FastAPI reports `Application startup complete`)

```bash
cd frontend && npm run dev
```

Open the **Local** URL printed by Vite (usually http://localhost:5173).
Keep both terminals open. Press Ctrl+C in each to stop the servers.

### If Vite reports ECONNREFUSED 127.0.0.1:8010

Check Terminal 1 for errors. FastAPI must be listening on port 8010.
Use the existing Windows virtual environment. On this PC, plain
`python -m venv .venv` can replace it with MSYS2 Python, which cannot
install the required psycopg binary. For a fresh environment use
`py -3.14 -m venv .venv` in PowerShell and install requirements as below.
Once FastAPI starts, select **Retry** in the app.

### Optional automatic startup at Windows sign-in

For the Docker setup, save the following as `Start Riz Planner.cmd`
on your Desktop using Notepad's **Save as type → All files**. Adjust
the project path if you move the folder.

```bat
@echo off
cd /d "%USERPROFILE%\OneDrive\Coding Programs\Python Programs\riz-life-planner\backend" || goto failed
docker desktop start || goto failed
docker compose up -d --wait || goto failed
.\.venv\Scripts\python.exe -m app.db || goto failed
start "Riz API" cmd /k .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8010 --reload
cd /d "..\frontend" || goto failed
start "Riz React" cmd /k npm.cmd run dev -- --open --strictPort
exit /b 0

:failed
echo Startup failed. Check the error above.
pause
exit /b 1
```

1. With the two servers stopped, double-click the file to test it.
   It starts Docker, waits for PostgreSQL, runs migrations, opens both
   server windows and asks Vite to open the browser. If the API is still
   starting when the page opens, select **Retry**.
2. To run it automatically, press **Win+R**, enter `shell:startup` and
   press Enter. Place a **shortcut** to the file in that folder.
3. At your next sign-in, leave the two server windows open or minimized.
   Skip the manual commands. To disable automatic startup, remove the
   shortcut from the Startup folder.

## First-time Windows setup

Use PowerShell in the repository root. Install Node.js 22.12+ and Python
3.12 or newer with the Windows py launcher (tested with 3.14). Choose one
database option. Keep backend/.env private. An existing DATABASE_URL in
your shell takes precedence over that file.

### Docker Desktop (configured on this PC)

Start Docker Desktop with Linux containers. Run from the repository root.

```powershell
Set-Location backend
if (!(Test-Path .env)) {
  (Get-Content .env.example) -replace 'replace_with_random_password', ([guid]::NewGuid().ToString('N')) | Set-Content .env -Encoding ascii
}
docker compose up -d --wait
```

Compose exposes PostgreSQL 17 on 127.0.0.1 port 5433. Keep the generated
password for the life of the volume. Changing .env alone does not update
a database password. Use `docker compose stop` in backend to stop it.
Removing the volume deletes stored data.

### Alternative with native PostgreSQL

Install PostgreSQL 17 for Windows with pgAdmin and command line tools.
Keep the service running. Use port 5432 if free or choose another free port
(e.g. 5435 if another app uses 5432). In pgAdmin connect as postgres.
Under Login/Group Roles create a login named planner with a private password
and no superuser rights. Under Databases create planner with planner as owner.
From the repository root run `Set-Location backend`. Create backend/.env
with just the following line, substituting your port and URL-encoded password.

```dotenv
DATABASE_URL=postgresql://planner:YOUR_PASSWORD@127.0.0.1:5432/planner
```

### Backend (either option)

Continue in backend. Skip venv creation if it already exists.

```powershell
if (!(Test-Path .venv\Scripts\python.exe)) { py -3 -m venv .venv }
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m app.db
# Optional starters
.\.venv\Scripts\python.exe -m app.db --seed
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8010 --reload
```

The migration command applies pending numbered SQL files in order in a
transaction. Add a new migration for schema changes. Seed uses stable keys
for Rivet, dormOS, CS Prep, Activity and Prayer. Conflicts are skipped,
including existing names, renamed starters and archived starters.

### Frontend

Open a second PowerShell window at the repository root.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Visit http://localhost:5173 or the URL Vite prints. The proxy expects FastAPI
on 8010 because port 8000 is occupied on this PC. The header shows Offline if FastAPI stops responding.
Open http://localhost:5173/api/areas to check database access too.
For trusted private Wi-Fi testing, use `npm.cmd run dev -- --host 0.0.0.0`
and open the Network URL on your iPhone. Anyone who can reach Vite can
edit your areas. Keep it off public networks.

## AI Summary on Home

In your existing `backend/.env`, set `GEMINI_API_KEY` to your key and
`GEMINI_MODEL` to the model ID you want to use. Leave your database settings
in place. Check model access and free-tier limits for your project in
[Google AI Studio](https://aistudio.google.com/usage). Google lists
`gemini-3.5-flash-lite` as a free-tier option, subject to project availability
and quota. See [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing).

Stop the existing backend with Ctrl+C. From the project root in Windows
PowerShell, restart it with the following commands. Keep the frontend running.

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8010 --reload
```

In Git Bash, use these commands from the project root.

```bash
cd backend
.venv/Scripts/python.exe -m uvicorn app.main:app --port 8010 --reload
```

Open Home, pick a scope, and click **Generate Summary**. To test with a known
task, choose Today after adding a task with today's planned day or due date.
Today matches planned days and due dates. This Week follows Sunday through
Saturday, and This Month uses the calendar month. Those longer scopes also
include backlog tasks assigned to overlapping weeks. Archived areas are
excluded from every scope.

FastAPI reads tasks from PostgreSQL and calculates current status counts.
It sends Gemini dates, counts, and up to 24 task records with titles, area
names, and scheduling and completion fields. Task notes and daily logs are
excluded. Keep information you don't want sent to Google out of task titles
and area names when using this feature. The key stays on the backend.

Generation runs only when requested and skips Gemini for empty scopes.
The response is read-only and stays on the page until you navigate away,
change scope, or refresh. CI tests the endpoint using disposable PostgreSQL
and mocks Gemini.

## Continuous integration (CI)

CI automatically checks changes in clean environments. On pushes and pull
requests, [the CI workflow](.github/workflows/ci.yml) starts two independent
jobs on GitHub's Ubuntu runners. Open **Actions → CI → a run** and select
a job to read its step logs. Pull requests also show results under **Checks**.

- **React build** uses Node 22 (use 22.12+ locally), installs the locked
  dependencies with `npm ci` and builds the production bundle with Vite.
  This catches build errors without starting FastAPI or testing browser behavior.
- **FastAPI and PostgreSQL** uses Python 3.14 and PostgreSQL 17 Alpine to
  match the Windows setup. `requirements-test.txt` includes the application
  requirements and HTTPX for FastAPI's in-process TestClient. GitHub starts
  a fresh PostgreSQL service and waits for it to become healthy. Before any
  tests run, `setUpModule` checks the database and role, then runs the same
  migrations as `app.db`. Tests exercise creation, a separate connection
  reading the committed row, blank-name validation, archive/restore, and
  repeatable migrations and seeding. Discovery includes test_tasks.py for
  task validation, area association, week changes, completion, reopening,
  deletion and archive protection. GitHub discards the service after the job.

Neither job deploys anything or needs your local servers, .env or GitHub secrets.

### Run the checks locally (PowerShell or Git Bash)

Start Docker Desktop. Run each block from the repository root in a fresh
terminal. For Git Bash, use `npm` in place of `npm.cmd` if preferred.
Stop Vite before installing because npm ci replaces frontend/node_modules.

```sh
cd frontend
npm.cmd ci
npm.cmd run build
```

For the backend, start an independent disposable container. The password
below is a public test fixture for this container only. No volume is shared
with the app. Tests override DATABASE_URL only inside the test process and
use loopback port 55432, separate from the app's port 5433. Leave .env alone.
Do not run the standalone app.db command for tests since it uses app settings.

```sh
docker run --rm -d --name riz-ci-postgres -p 127.0.0.1:55432:5432 -e POSTGRES_DB=planner_test -e POSTGRES_USER=planner_test -e POSTGRES_PASSWORD=disposable_test_only postgres:17-alpine
docker exec riz-ci-postgres psql -U planner_test -d planner_test -c "SELECT current_database(), current_user;"
```

If the database is starting, repeat the second command in a few seconds.
Verify both values are `planner_test` before continuing. If the port or
container name is occupied, check `docker ps` before proceeding.

```sh
cd backend
py -3.14 -m venv .ci/.venv
./.ci/.venv/Scripts/python.exe -m pip install -r requirements-test.txt
./.ci/.venv/Scripts/python.exe -m unittest discover -v
```

The separate virtual environment is ignored by Git. Reuse it on subsequent
runs. HTTP tests use unique names so they can run repeatedly. Stop only
the test container when finished. Its disposable data is removed automatically.

```sh
docker stop riz-ci-postgres
```

## Manual app checks

- Add a backlog task on Home. Open its area, plan it for today and set a
  different due date. Complete it on Home, reload and reopen it in the area.
  Move it to next week, then check both cancellation and confirmed deletion.


- Create an area, edit its name and color, archive it and confirm the tab
  disappears. Restore it, restart both servers and the database, then reload
  and check the tab and color. Try a blank name, dark mode and browser Back.
- Explore GET and POST /api/areas and PATCH /api/areas/{id} at
  http://127.0.0.1:8010/docs. Use include_archived=true for all areas.
  PATCH accepts name and color together or archived alone.
