# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Rizwan uses Riz Planner to plan a week and decide what to work on each day
across personal projects, study, fitness and prayer.

## Product Purpose

Home brings all active areas together. A quick visit should answer three
questions. What am I doing today? What is due soon? What still needs a day
this week?

## Operating Context

The planner runs locally on Windows and is also used at iPhone widths.
Both light and dark themes matter. Top tabs switch between Home and
customizable areas, including when the tabs exceed the available width.

## Capabilities and Constraints

Home and area pages share saved tasks. Weeks start on Sunday. A task
without a planned day belongs to its week's backlog. Due dates are
independent of planned days and can fall outside the selected week.
Archiving hides an area's tasks and restoring brings them back.

## Brand Commitments

Riz Planner should feel like a quiet personal command center. OneNote's
section tabs are the reference for navigating between areas. The existing
interface uses a green mark, landscape artwork and user-selected area colors.

## Evidence on Hand

The dashboard lives in frontend/src/Home.jsx, navigation in
frontend/src/main.jsx and both themes in frontend/src/style.css.

## Product Principles

- Lead with today's work, upcoming deadlines and the weekly backlog.
- Keep the current area and selected week clear when switching views.
- Distinguish commitments from plans, especially when dates differ.
- Keep daily actions easy to reach on desktop and phone.
