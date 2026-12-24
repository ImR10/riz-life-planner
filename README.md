# Riz Planner

Riz Planner is a personal dashboard for planning my week and tracking projects,
study, workouts, nutrition, and prayer. Home brings today's tasks, upcoming
deadlines, and the weekly backlog together, with a tab for each life area.

## Roadmap

- [x] Customizable area tabs and shared tasks saved in PostgreSQL
- [x] Home dashboard with a seven-day view, deadlines, and weekly backlog
- [x] Prayer times and check-ins, workout splits, nutrition logs, and activity streaks
- [x] On-demand Gemini summaries on Home and CS Stuff → Tasks
- [x] CS roadmap, manual completion, and practice history
- [x] Prayer history, past check-ins, and a daily Qur’an reminder
- [x] Horizontal calendar with saved events, area layers, and prayer times
- [ ] AI summaries for other areas
- [ ] Automatic task carry-forward, late warnings, and a weekly review
- [x] Schedule tasks as calendar blocks without changing task dates or status
- [ ] Recurring tasks and events, custom periods, and goal tracking
- [ ] Running logs and spaced repetition for CS practice

Already set up? Jump to [Start the app](#start-the-app).

## CS Stuff and Prayer

**CS Stuff** opens on **Tasks**. Under **NeetCode 150**, the suggestion is
the first incomplete problem in catalog order. Use **Quick log attempt**
to choose any topic and problem. Logging an attempt marks the problem complete.
You can change that status manually and edit saved attempts. The practice grid
counts distinct problems each day over 20 weeks. Spaced repetition is planned.

The catalog covers 150 problems across 18 topics. The tracker supplied 149
names. Comparing them with [NeetCode's index](https://github.com/neetcode-gh/leetcode/blob/main/.problemSiteData.json)
identified [Count Good Nodes in Binary Tree](https://leetcode.com/problems/count-good-nodes-in-binary-tree/)
as the missing problem. The migrations import no personal history and leave
saved progress intact.

**Generate Summary** on CS Stuff → Tasks sends Gemini CS task counts, topic
completion totals, and counts of attempts by outcome for the selected period.
Problem completion totals are all-time. Notes and prayer records stay local.
To enable summaries, set
`GEMINI_API_KEY` and `GEMINI_MODEL` in `backend/.env` and restart FastAPI.

**Prayer** shares today's check-ins and the saved city with Home. Choose
a week, month, or year and select a past day to edit its check-ins. Totals
use five prayers per day for the full period. Blank days mean no check-ins
are recorded. The three sourced reminders rotate daily and work offline.
Prayer tasks remain on Home.

## Calendar

Open **Home → Calendar** to add or edit events. Events use your browser's
local time and are saved to PostgreSQL. Each active area is a layer. Hiding
a layer only affects this browser. To see events from an archived area again,
restore the area under **Manage areas** and enable its layer if it was hidden.

Prayer markers use the city saved in this browser on Home or Prayer.
The Prayer layer controls marker visibility.

For an existing installation, run the backend dependency install once to add
the time-zone data package. The normal startup command then applies the
calendar migration.

Use **Schedule** beside an open task in Calendar to block out time on its
area layer. You can schedule the same task more than once. Completing it
keeps its blocks on the calendar. Moving the task to a different area moves
its linked blocks to that layer. Deleting the task lets you keep its blocks
as standalone events or delete them with the task.

With a mouse, drag a task title onto a date row to schedule one hour. Drag
the middle of a block to move it, or drag an edge to resize it in 15-minute
increments. Press **Esc** to cancel a drag. On a phone or with the keyboard,
use **Schedule** or open the block's edit form.

## First-time setup

Install Docker Desktop (Linux containers), Node.js 22.12+, and Python 3.14
for Windows with the `py` launcher. Run each block in Git Bash from the
project root.

**Backend**

```bash
cd backend
cp -n .env.example .env
py -3.14 -m venv .venv
./.venv/Scripts/python.exe -m pip install -r requirements.txt
```

In `backend/.env`, replace `replace_with_random_password` with a private
password before starting a fresh database. If PostgreSQL is already set up,
keep your existing `.env` and password.

**Frontend**

```bash
cd frontend
npm ci
```

## Start the app

Open Docker Desktop and wait for it to start. Then open two Git Bash
terminals at the project root.

**Terminal 1 — PostgreSQL and FastAPI**

```bash
cd backend &&
docker compose up -d --wait &&
./.venv/Scripts/python.exe -m app.db &&
./.venv/Scripts/python.exe -m uvicorn app.main:app --port 8010 --reload
```

Compose starts or reuses the PostgreSQL container on `127.0.0.1:5433` and
waits until it is ready. The migration command applies any pending database
updates. Wait for FastAPI to print `Application startup complete`.
On a fresh database, run `./.venv/Scripts/python.exe -m app.db --seed`
from `backend` once for the starter tabs, including CS Stuff and Prayer.  
If you archived either tab, restore it in **Manage areas.**

**Terminal 2 — React**

```bash
cd frontend && npm run dev
```

Open [Riz Planner](http://localhost:5173), or use the **Local** URL printed
by Vite. Keep both terminals open while using the app.

## Stop the app

Press **Ctrl+C** in both terminals. To stop PostgreSQL too, run
`docker compose stop` from `backend`. Docker keeps your data in the
`planner_data` volume. Removing that volume deletes your saved data.

## Private Vercel preview

The hosted build serves React and FastAPI from one HTTPS origin. Vite builds the
browser files into `backend/planner-web/` and the FastAPI entrypoint
`backend/server.py` serves them alongside `/api/…`. Hosted API responses use
`Cache-Control: private, no-store`, and hosted FastAPI docs are disabled.
Vercel discovers `server.py` at the backend root and installs runtime
dependencies from `backend/requirements.txt`, the same file used locally.
Keep that as the sole runtime dependency manifest. Vercel gives a root
`pyproject.toml` precedence, even when it only contains tool settings.
The hosted app can serve its generated `/assets/` files through FastAPI
when Vercel leaves the static mount in the function to preserve middleware.

### Prepare a separate Neon database

1. In Neon, create a **separate project** for synthetic preview data. Choose
   PostgreSQL 17 to match local development and a region near the Vercel
   function region. Create an empty database named `riz_planner_preview`.
2. In **Connect**, select that database and turn **Connection pooling** off.
   Copy the direct TLS connection string for the role that can create and
   update the schema. Keep the string private.
3. From the repo root in Git Bash, run the preview migration command below.
   It reuses the existing migrations and starter-area seed. It prompts for a
   direct Neon URL, checks the database name, and refuses a local or pooled
   connection. It leaves `backend/.env` alone.

```bash
cd backend
winpty ./.venv/Scripts/python.exe -m app.db --preview --seed
```

In PowerShell, run `cd backend` and then
`& "./.venv/Scripts/python.exe" -m app.db --preview --seed`. Use the
[local first-time setup](#first-time-setup) if the Python environment is
missing. Paste the URL only at the hidden prompt. If the terminal can't hide
input, use PowerShell.

4. In Neon **Connect**, turn **Connection pooling** back on and copy the
   pooled TLS URL for the app. Keep the direct URL for migrations and use the
   pooled one for FastAPI. [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)

### Configure Vercel

1. After approval to deploy, push the deployment-prep changes to a preview
   branch on GitHub. In Vercel, select your own account or intended team before
   choosing **Add New → Project** and importing the repo. Use the **FastAPI**
   preset and set **Root Directory** to `backend`. In **Build and Deployment**,
   enable **Include source files outside of the Root Directory** so the build
   can use `frontend/`. Select **Node.js 22.x**. Python is pinned to 3.14.
   Use the build command in `backend/vercel.json` and leave **Output Directory**
   at the framework default.
2. In **Settings → Deployment Protection**, select **Vercel Authentication**
   and **All Deployments**. If possible, set that as the team default before
   importing. Keep public exceptions, shareable access links, and automation
   bypasses disabled. If import creates an initial deployment before these
   settings are in place, let it build with no database credentials. Apply and
   verify protection before adding even the synthetic database connection.
   **Standard Protection** excludes production domains.
   [Vercel deployment protection](https://vercel.com/docs/deployment-protection)
3. In **Settings → Environment Variables**, enable access to **System
   Environment Variables** so the deployed backend can detect Vercel and skip
   local dotenv loading. Add the pooled test URL as the **Secret**
   `DATABASE_URL` for **Preview** only. Leave **Production**
   `DATABASE_URL` unset. Later, give Production its own database, runtime
   role, and Production-only secret. Keep `GEMINI_API_KEY`, `GEMINI_MODEL`,
   and `RIZ_PLANNER_ENABLE_GEMINI` unset for the first deployment. Redeploy the
   preview after adding its database variable.

### Verify access and sync with fake data

1. In a signed-out private browser, visit `/` and `/api/health` on the
   Preview URL, the production hostname, and any other assigned aliases. On
   Preview, also visit `/api/tasks` and `/api/daily/2026-12-23`. These requests
   should be denied or sent to sign-in without returning planner data. From
   Git Bash, test the raw API response against each hostname using a URL from
   the Vercel dashboard.

```bash
read -rp "Vercel HTTPS origin (no trailing slash): " planner_origin
curl -i "$planner_origin/"
curl -i "$planner_origin/api/tasks"
curl -i -X POST "$planner_origin/api/tasks" -H 'Content-Type: application/json' -d '{}'
unset planner_origin
```

   Expect the Vercel authentication response, rather than JSON from FastAPI
   or the planner page. A `422` from the empty POST means the request reached
   the API. If any hostname serves the planner or the API while signed out,
   keep real data off the project. The alternatives are to fix Vercel
   protection or add app sign-in with server-side authorization on every
   private FastAPI route.
2. Sign into the **same Preview URL** on your PC and iPhone with the Vercel
   account that has project access. On your PC, add a task called
   **Preview: read sample notes**, then schedule a block and add a fake
   prayer check-in or nutrition entry. Refresh on your iPhone and verify the
   records appear. Edit or complete the task on the iPhone, then refresh on
   the PC to confirm the change persists. Browser preferences such as theme,
   prayer location, and calendar zoom can be set separately on each device.
3. While signed in, confirm `/api/tasks` returns the test data with a
   `Cache-Control` header containing `no-store`, and `/docs`, `/redoc`,
   and `/openapi.json` each return `404`. AI Summary should report that it
   is disabled. To enable it later, review which planner fields go to
   Google, add `GEMINI_API_KEY` as a server-side secret and `GEMINI_MODEL`
   as configuration, and set `RIZ_PLANNER_ENABLE_GEMINI=1` in the chosen
   environment. [Gemini data terms](https://ai.google.dev/gemini-api/terms)

Keep using [Start the app](#start-the-app) for local development. The Vite
proxy still targets local FastAPI and your local `backend/.env` still points
to your local database. GitHub Actions still uses its disposable PostgreSQL
service. Before transferring real records, verify signed-out protection on
every hosted URL, pass the two-device test, back up the local database and
rehearse restoring it to an empty local database, and get explicit approval
for the transfer into a separate protected Production database.
