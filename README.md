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
