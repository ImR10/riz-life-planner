# Riz Planner working rules

This file records the owner's standing preferences from building Riz Planner.
Use the latest explicit request when preferences change. Historical phase
boundaries describe what was deferred at the time. Implement future functionality
only when requested. This is project guidance, rather than an installed Codex skill.

## Working process

- Inspect the current React, FastAPI, PostgreSQL, migrations, tests, and CI before
  changing behavior. Explain existing behavior and essential additions briefly.
- Preserve working features, saved records, both themes, and existing checks.
- For a requested design exploration or approval gate, show concrete directions
  before implementation and wait for the owner's choice.
- Keep changes scoped. Explain material behavior changes and tradeoffs.
- Use installed Impeccable guidance when explicitly requested and available.
- Report actual checks and limitations. Distinguish browser viewport checks from
  physical iPhone testing, and mocked calls from live provider verification.
- Never claim persistence, hosted deployment, or external API verification
  without performing it.
- Ask before deploying, changing external production settings, transferring real
  data, or performing destructive database operations. A push to a deployment
  branch can trigger Vercel.
- Keep local startup documentation concise and Windows/Git Bash friendly.
  Do not reintroduce optional automatic startup or the removed Vite
  ECONNREFUSED troubleshooting section without a request.

## Structure and navigation

- Home is the global hub. Dashboard and Calendar are Home subviews.
- Areas are customizable top-level tabs, with Home first. Preserve the
  OneNote-inspired tab style, drag reordering, and small-screen access.
- Use saved active area names and colors. Avoid permanently hardcoding tabs.
- Latest names include CS Stuff and Activity. Activity is intended to contain
  workouts, nutrition, and running. Keep existing identity assets for the profile,
  Rivet, SSRL, and the mosque icon for Prayer.
- CS Stuff opens on Tasks, followed by NeetCode 150 and Interview Prep.
  Its AI summary belongs on Tasks. NeetCode shows the suggested next problem.

## Visual direction and accessibility

- Aim for a compact, polished personal command center with clear hierarchy.
- Preserve regular light/dark styling and the optional winter presentation.
  Regular styling is the default. Retain the existing theme control behavior.
- Winter styling uses forest/mountain scenery, restrained frost, snow edges,
  and layered snowfall. Avoid faded-out panes that impair readability.
- Small flakes fall faster in foreground layers with varied drift and occasional
  clusters. Large blurred flakes belong behind them, moving slowly and subtly.
- Keep the scenic date banner, welcome beneath it, period dates, and remaining
  days at the top right of the period card. The clock includes seconds and the
  app's existing Eastern-time behavior.
- Use real data when available. Label illustrative values and prototypes clearly.
  Empty activity cells mean no activity logged.
- Do not add Recent Wins, decorative charts, fake controls, or invented progress.
- Keep panels compact, with weekly backlog connected to Week at a Glance and
  aligned progress/activity panels. Avoid converting everything to oversized cards.
- Hide card scrollbars unless explicitly requested. Preserve scrolling and use
  a subtle bottom fade when more content is available.
- Support keyboard access, visible focus, readable contrast, and touch controls.
  Adapt panels and timelines for iPhone widths.
- Use recognizable pencil icons for Edit and close controls with accessible labels.
  Area markers on task details and sidebar cards are filled color squares.

## Tasks and calendar

- Weeks run Sunday through Saturday.
- Required task fields are title, area, and assigned week. Planned day, due date,
  and notes are optional. Prevent blank titles and explain validation errors.
- A task without a planned day belongs to its assigned week's backlog.
- Use a simple date input with a Weekly backlog checkbox. Selecting a planned
  date exits backlog mode. Avoid the old separate planned-day dropdown and help text.
- Home, area pages, and calendar represent the same stored tasks.
- Tasks planned for the current day appear in Today's to-do as the date rolls over.
- Today's to-do also includes unfinished tasks planned one through seven days
  ago, with a red accent and a red relative label based on the missed planned
  day. Hide these from that card after seven days while preserving their records.
- Red task outlines belong only in Week at a Glance. Other cards use the
  overdue accent and label in Today's to-do.
- Moving a task's planned day by dragging or the task form clears its old due
  date by default. A new deadline can be entered after changing the date.
- Week at a Glance places each task once, preferring its planned day to its
  due date. Calendar time blocks keep their independent task relationship.
- Keep planned day, assigned week, due date, and scheduled time distinct.
- Scheduling, moving, or resizing a linked block must preserve task dates,
  backlog membership, due date, and completion.
- One task can have multiple blocks. Completing a task preserves its blocks.
- Deleting a block deletes that block alone. Deleting a task with blocks offers
  keep-as-standalone by default, delete linked blocks, or cancel. Apply atomically.
- Show details before editing existing tasks, deadlines, and events. Include
  title, area, relevant labeled dates/times, optional notes, Edit, and close.
  Keep completion available and confirm permanent deletion.
- Preserve the horizontal calendar orientation, with days down the left and
  hours across. Make blocks and titles readable, handle overlap and overnight
  events, and truncate long titles intentionally with full details accessible.
- Keep form-based Schedule/edit alternatives for keyboard and phone use.
- Drag scheduling defaults to one hour. Move/resize snaps to 15 minutes, with
  a 15-minute minimum. Preview changes, prevent duplicate drops and accidental
  edit clicks, and restore the saved position on failed saves.
- Place fixed-size zoom controls directly below My calendars, independent of
  timeline height. Returning to Calendar scrolls to the current-time marker.
- Use one Schedule action at the task sidebar's top right and a task picker.
  Already scheduled tasks are hidden from the sidebar/picker. Preserve their
  records and support independently scheduled sessions through existing flows.
- Task titles remain draggable without six-dot handles. Omit link icons in blocks.
- Remove a task from a day's due banner when it has a block on that day. Indicate
  a same-day deadline subtly in red, an upcoming deadline in yellow, and omit
  deadline accents when none exists.
- Use relative date wording such as today, tmr, in 2 days, this week, or next week,
  with MM/DD in parentheses when appropriate. Include a year when crossing years.
  Backlog labels use parentheses. Avoid redundant planned-today/due-today labels.
- Progress has Day, Week, and Month views with date labels right-aligned.
  Project progress is deferred.
- Area layers follow area names/colors automatically. Hiding and archiving
  preserve events. Restoring the area makes its layer available again.

## Prayer, activity, and nutrition

- Reuse the existing AlAdhan source, saved location, calculation settings, and
  time zone. Never invent unavailable prayer times. Explain failures honestly.
- Show the five prayers and times next to the completion ring. Center the
  next-prayer HH:MM:SS countdown above the ring and align checkbox rows.
- Keep location text concise. Omit provider, country, and time-zone suffixes.
  Prayer card icons use the shared green accent. Daily tracker cards omit dates.
- Calendar prayer markers are derived five-minute magenta markers, clickable for
  prayer/time details, read-only, cached/reused, and controlled by the Prayer
  layer. Showing them never records completion.
- Preserve prayer, workout, nutrition, and activity streak displays.
- Prayer history uses stacked bars for the week and larger month cells with
  daily counts out of five and color intensity. Avoid redundant date/edit rows.
- Nutrition shows a kcal ring with protein, carbohydrate, and fat bars to its
  right, gram counts at the ends, and Log food/Set target below.
- Workouts use the saved split and today's focus. External Liftcard and
  MyFitnessPal logging are future ideas until explicitly implemented.
- Do not reintroduce the removed weekly-workouts sample widget.

## NeetCode 150 and attempts

- Use the title NeetCode 150. Keep the topic tree natural and spacious enough.
- Allow bounded pan in both axes, wheel zoom, middle-button drag, and recenter.
  Hide graph scrollbars.
- Completed topics get a restrained brighter treatment.
- Keep the problem title/link, number, difficulty, and completion easy to find.
- Use inline attempt logging, with date and notes expanded beneath duration.
- Default language is Python, superseding the earlier Java preference.
- Accept exact durations including hours, minutes, and seconds.
- Preserve four distinct outcomes, confidence 1–3, optional duration, date,
  language, and notes. Logging an attempt auto-checks completion, which remains
  independently editable.
- Keep failed-save inputs, helpful errors, and temporary success feedback.
- History prioritizes MM/DD/YY dates, with language, confidence indicators, and
  time in scannable columns. Retain contextual relative dates where already used.
- Make whole attempts editable with a pencil beside the time.
- Quick log attempt selects topic then problem and opens its usual detail view.
- Practice grid counts one distinct problem per day even with multiple attempts.
  Aggregate attempt totals may count every attempt. Graph views toggle week/month.
- Suggested problem follows the next incomplete catalog problem. Spaced repetition
  remains planned until explicitly implemented.
- Clicking outside the detail sidebar closes it. Keep the close control too.

## AI summaries

- Generate only on explicit button clicks. Home scope choices are Today, This
  Week, and This Month. Put Generate Summary on the right.
- Keep the summary panel compact and clear, with loading/error/empty states and
  generation time. Winter styling can include a snow border.
- Backend reads real planner data and calculates counts/dates in code. Send only
  a minimal snapshot, excluding task notes and sensitive details by default.
- Keep summaries read-only. Distinguish suggestions from facts and forbid
  invented deadlines, progress, trends, or relationships.
- Keep Gemini keys server-side, model configurable, and provider errors sanitized.
  Mock Gemini in tests. Hosted enablement requires explicit configuration.

## Persistence, tests, and deployment

- Use PostgreSQL and repeatable additive migrations. Preserve records and starter
  areas. Seeding is optional, repeat-safe, and respects archived starters.
- Use the existing isolated planner_test database for backend tests. Verify its
  identity. Never direct destructive tests at development, Preview, or Production.
- Keep push/PR GitHub Actions checks and frontend builds working.
- Keep .env files, keys, credentials, connection strings, and dumps out of Git,
  chat, logs, frontend bundles, and test output.
- Store backups outside the repository. Verify restorations with aggregate table
  counts and migration history without printing personal records.
- Keep local, synthetic Preview, and Production databases separate.
- Use direct certificate-verified TLS with an owner for authorized restores and
  migrations. Use a restricted runtime role and pooled connection for the app.
- Runtime access covers necessary data operations and sequences, with read-only
  migration history and no ownership or elevated/schema-creation privileges.
- Inspect an existing role before changes. Never blindly recreate it or reset
  its password. Enter credentials only through hidden local prompts.
- Use Production-only Vercel DATABASE_URL secrets and separate Preview secrets.
  Verify authentication protects the frontend and API across all deployed URLs.
- Keep API responses private/no-store, hosted docs disabled, and startup migrations
  out of Vercel Functions. Preserve the tested requirements.txt packaging setup.
- Explain deployment effects before pushing or changing hosted configuration.
