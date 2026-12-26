# Riz Planner

[Open Riz Planner](https://riz-life-planner.vercel.app/)

A personal planner for organizing projects, study, prayer, workouts, and nutrition.
Home brings daily plans, deadlines, and the weekly backlog together. Customizable
area tabs keep each part of life accessible on a PC or iPhone.

## Demo / Screenshots

The hosted app requires authorized access. A repository screenshot is still to be
added. Use synthetic data and hide personal details before sharing screenshots.

## Installation

These commands are for Windows with Git Bash. Install Git, Node.js 22.12+,
Python 3.14 with the Windows `py` launcher, and Docker Desktop using Linux
containers. Start Docker Desktop before running the database.

### Clone the repository

```bash
git clone https://github.com/ImR10/riz-life-planner.git
cd riz-life-planner
```

### Install the backend

```bash
cd backend
cp -n .env.example .env
py -3.14 -m venv .venv
./.venv/Scripts/python.exe -m pip install -r requirements.txt
cd ..
```

For a new local database, replace `replace_with_random_password` in
`backend/.env` with a private password. Preserve an existing installation's
environment file and password. The example connects to local PostgreSQL on
`127.0.0.1:5433`, with database and role `planner`.

### Install the frontend

```bash
cd frontend
npm ci
cd ..
```

## Usage

Open two Git Bash terminals at the repository root.

### Terminal 1 — database and backend

```bash
cd backend &&
docker compose up -d --wait &&
./.venv/Scripts/python.exe -m app.db &&
./.venv/Scripts/python.exe -m uvicorn app.main:app --port 8010 --reload
```

Docker starts or reuses PostgreSQL 17 and waits for it to become ready. The
migration command applies pending schema updates. Wait for FastAPI to report
`Application startup complete`.

On a fresh installation, optionally create the starting areas once from
`backend/`.

```bash
./.venv/Scripts/python.exe -m app.db --seed
```

The seed is repeat-safe. Restore archived starting areas through **Manage areas**.

### Terminal 2 — frontend

```bash
cd frontend
npm run dev
```

Open [the local app](http://localhost:5173), or the Local URL printed by Vite.
Vite forwards API requests to FastAPI on port 8010. Keep both terminals open.

### Stop and restart

Press **Ctrl+C** in both terminals. To stop the database, run
`docker compose stop` from `backend/`. Run the startup commands again next time.
Saved records persist in Docker's `planner_data` volume. Deleting that volume
deletes the database.

### Using the planner

Today's to-do also shows unfinished tasks planned one through seven days ago.
Their red accent and relative label refer to the missed planned day. On day
eight they leave that card and remain saved for review. Week at a Glance keeps
one position per task, using its planned day before its deadline. Moving a task
to another planned day clears its old deadline by default; the edit form lets
you enter a new deadline before saving. Calendar time blocks retain their
existing independent scheduling behavior.

- **Home → Dashboard** shows today's tasks, upcoming deadlines, weekly backlog,
area progress, and daily tracking. Weeks run Sunday through Saturday.
- **Home → Calendar** shows days as rows and time horizontally. Create events,
schedule tasks, and use the zoom controls. Select an item for details, then
the pencil to edit. Schedule and edit forms support phone and keyboard use.
- A task's assigned week, planned day, due date, and scheduled blocks have
separate meanings. A backlog task has no planned day. Scheduling a block
leaves those task fields intact. Deleting a task with blocks offers a choice
to keep them as standalone events or delete them.
- **Manage areas** creates, renames, recolors, archives, and restores areas.
Active areas provide calendar layers automatically. Restore an archived area
to access its calendar layer again.
- **CS Stuff → Tasks** contains tasks and the area AI summary.
**NeetCode 150** contains the interactive topic map, problem suggestions,
editable attempts, and practice history. Python is the default language.
Logging an attempt marks the problem complete, with manual completion still
available. The practice grid counts distinct problems per day.
- **Prayer** shares check-ins with Home and provides history and daily reminders.
Set the city on Home or Prayer to load prayer times. Calendar prayer markers
are derived from those times. Location, theme, zoom, and layer visibility
are browser preferences.

### Optional Gemini summaries

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in `backend/.env`, then restart FastAPI.
Choose a model available to your account and review its costs and data terms.
Summaries run when requested. Notes are excluded from the summary snapshot.
Hosted summaries additionally require `RIZ_PLANNER_ENABLE_GEMINI=1`.

## Checks and CI

GitHub Actions runs frontend tests and a production build, plus backend tests
against temporary PostgreSQL, on pushes and pull requests. View results in the
repository's **Actions** tab.

Frontend checks, from the repository root.

```bash
cd frontend
npm test
npm run build
```

Backend checks require a separate disposable database on port 55432. These
credentials are public test-only values matching `backend/test_support.py`.
Run once to create the test container.

```bash
docker run --name riz-planner-tests -d \
  -e POSTGRES_USER=planner_test \
  -e POSTGRES_PASSWORD=disposable_test_only \
  -e POSTGRES_DB=planner_test \
  -p 127.0.0.1:55432:5432 postgres:17-alpine
```

Wait until `docker exec riz-planner-tests pg_isready -U planner_test -d planner_test`
reports ready. On later sessions, reuse it with `docker start riz-planner-tests`.

```bash
cd backend
./.venv/Scripts/python.exe -m pip install -r requirements-test.txt
./.venv/Scripts/python.exe -m unittest discover -v
```

The test helper fixes the connection to `planner_test`, verifies the database
and role, and applies migrations. Tests can remove test records. Keep this
database separate from local planner, Preview, and Production data.

## Hosting and data safety

The Vercel project uses `backend/` as its root, includes source files outside
that directory, and builds the React frontend with `backend/vercel.json`.
`backend/server.py` serves the built frontend and API from one origin.
Runtime dependencies come from `backend/requirements.txt`. Hosted API responses
disable caching, and interactive API docs are disabled.

Use separate Neon Preview and Production databases. Set each pooled
`DATABASE_URL` as a Vercel **Secret** scoped to its corresponding environment.
Production uses a restricted runtime role. Apply migrations separately through
a direct TLS connection using the schema owner. Migrations are not run at
hosted startup. Verify **Vercel Authentication → All Deployments** protection
for the site and API on every production and preview URL before accessing
personal records.

For an empty synthetic Preview database named `riz_planner_preview`, the
existing helper privately prompts for the direct connection and can initialize
the schema and starter areas.

```bash
cd backend
winpty ./.venv/Scripts/python.exe -m app.db --preview --seed
```

If Git Bash cannot hide input, use PowerShell and run
`& "./.venv/Scripts/python.exe" -m app.db --preview --seed` from `backend/`.
Use the pooled runtime connection in Vercel after initialization. Redeploy the
appropriate environment after updating its secrets.

Verify signed-out access to both `/` and `/api/tasks` requires authentication.
Then check saved data on PC and iPhone while signed in. Health checks alone
do not establish database connectivity. Local and hosted databases are
independent. Local records only reach hosted storage through an explicit transfer.

Keep credentials, local environment files, and database dumps out of Git.
Store backups privately outside the repository and verify restores before
moving data. Changes to hosted resources and data transfers require explicit
authorization. Deployment protection is essential because the app currently
has no application-level login.

## Roadmap

- [x] Persistent customizable areas and shared tasks
- [x] Dashboard, weekly backlog, and horizontal calendar
- [x] Task scheduling, event editing, dragging, and resizing
- [x] Prayer times, check-ins, and history
- [x] Workout splits, nutrition logs, and activity views
- [x] NeetCode 150, editable attempts, and practice history
- [x] On-demand AI summaries on Home and CS Stuff Tasks
- [x] Frontend/backend CI and isolated database tests
- [ ] Automatic carry-forward and weekly review
- [ ] CS spaced repetition and interview-prep functionality
- [ ] Recurring items, custom periods, and goal tracking
- [ ] Running logs and external fitness/nutrition integrations
- [ ] AI summaries for additional areas

See [skills.md](skills.md) for the standing product, design, and development
preferences used when extending the planner.

## Rivet document workspace

Open **Rivet → Notes** to search, create, and open titled documents. The editor
supports headings, bold, italic, links, nested bullet and numbered lists, and
undo/redo. Type `/` at the beginning of a paragraph to choose a block, or use
the toolbar. Use **Ctrl/Cmd+B**, **Ctrl/Cmd+I**, and **Ctrl/Cmd+S** for quick editing.
Use Tab and Shift+Tab inside lists to change nesting.

Edits autosave about one second after typing pauses. The header shows saving,
saved, and failure states, with Save and Retry available. Unsaved drafts are
kept in this browser for recovery after refresh. If browser storage is blocked
or full, a warning appears. Browser drafts contain note text on that device and
do not sync between devices until the server save succeeds.

Revision checks prevent stale edits from silently overwriting another session.
When a conflict occurs, keep the draft as a separate note or explicitly load
the latest saved version. Notes remain preserved when their area is archived.
Folders, uploads, deletion, and full revision history are deferred.

### Document migration and hosted rollout

Migration `012_note_documents.sql` creates `note_documents` and copies every
nonempty legacy note into a titled document. Text is imported literally,
including line breaks, and the original `area_notes` rows are retained.
A unique legacy-area key prevents duplicate imports. The standard migration
runner records the migration and does not run it again.

Local startup applies pending migrations with
`./.venv/Scripts/python.exe -m app.db` from `backend/`. Test runs use only the
isolated `planner_test` database. Preview and Production require separate,
explicit owner-run migration steps.

Before a hosted rollout:

1. Verify the target project, branch, and database. Take a fresh private backup.
2. Review `backend/migrations/012_note_documents.sql`. Confirm migration
   `011_area_notes.sql` and its table already exist.
3. Test on the synthetic Preview database first.
4. Review [the complete Production SQL transaction](docs/sql/012_note_documents_production.sql).
   It contains the table creation, legacy-note import, runtime grants, verification,
   and migration-ledger entry. Run the entire file together as the database owner
   after the Production preflight and synthetic Preview migration test pass.
   Running only the grants and ledger portion cannot create the required table.
5. Verify the returned metadata and aggregate import counts before deploying.
   The Production script checks the database name and stops if migration 012
   or its table already exists. Preview requires its own database-name guard
   and the correct Preview runtime role.
If the migration is already recorded, inspect the existing schema and grants
instead of rerunning its CREATE statements. An error before COMMIT should be
followed by ROLLBACK and diagnosis.

Verify imports without exposing note contents:

```sql
SELECT count(*) AS original_notes,
       count(d.id) AS imported_notes,
       count(*) FILTER (
           WHERE d.body #>> '{content,0,content,0,text}' = n.content
       ) AS exact_text_matches
FROM public.area_notes n
LEFT JOIN public.note_documents d ON d.legacy_area_id = n.area_id
WHERE n.content <> '';
```

Run that comparison immediately after migration, before editing imported
documents. All three counts should match. Also verify the runtime role can
read, create, and update documents in Preview. Production writes should only
be tested intentionally after deployment. Keep deployment protection enabled.

The app stores Tiptap JSON in PostgreSQL. Documents have stable IDs, an area,
title, timestamps, and revision number. Future folders and attachments can
reference those IDs without changing task or calendar records.
