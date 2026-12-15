import React, { useEffect, useState } from "react";
import {
  CalendarDays, Clock3, Flag, Inbox, ChevronLeft, ChevronRight,
  Plus, Pencil, Snowflake, Trash2,
} from "lucide-react";

import Landscape from "./Landscape";
import RegularLandscape from "./RegularLandscape";
import TaskForm from "./TaskForm";
import Daily from "./Daily";
import Summary from "./Summary";
import { AreaOverview, PeriodPreview, ActivityGrid, WeekStrip } from "./Overview";
import { heading, label, localDate, sunday, shift, weekLabel } from "./dates";
import { taskRequest as api } from "./taskApi";

const easternTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  timeZoneName: "short",
});

function BannerClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <time className="banner-clock" dateTime={now.toISOString()}>{easternTime.format(now)}</time>;
}

export default function Home({ active, area, winter }) {
  const [history, setHistory] = useState(null);
  const [today, setToday] = useState(() => localDate(new Date()));
  const [selected, select] = useState(null);
  const week = selected || sunday(today);
  const current = week === sunday(today);
  const [tasks, setTasks] = useState(null);
  const [draft, setDraft] = useState(null);
  const [deletion, setDeletion] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setToday(localDate(new Date())), 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    setError("");
    api("GET").then(setTasks).catch(e => setError(e.message));
  }, [retry]);
  useEffect(() => { setDraft(null); }, [area?.id]);

  const byId = new Map(active.map(a => [a.id, a]));
  const visible = (tasks || []).filter(t => byId.has(t.area_id) && (!area || t.area_id === area.id));
  const weekly = visible.filter(t => t.week_start === week);
  const upcoming = visible.filter(t => !t.completed && t.due_date >= today)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));

  function edit(task) {
    setError("");
    setDeletion(null);
    setDraft(task);
  }
  function add(planned_day = current ? today : week) {
    edit({ title: "", area_id: area?.id || "", week_start: week, planned_day,
      notes: "", due_date: null, completed: false });
  }
  async function change(task) {
    const { id, ...body } = task;
    setBusy(true);
    setError("");
    try {
      const saved = await api(id ? "PUT" : "POST", id, body);
      setTasks(old => id ? old.map(t => t.id === id ? saved : t) : [...old, saved]);
      if (draft) {
        if (saved) select(saved.week_start === sunday(today) ? null : saved.week_start);
        setDraft(null);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeTask(blocks) {
    setBusy(true);
    setError("");
    try {
      if (!blocks) {
        const { count } = await api("GET", draft.id, undefined, "/linked-blocks");
        if (count) {
          setDeletion(count);
          return;
        }
        if (!window.confirm('Permanently delete “' + draft.title + '”?')) return;
      }
      await api("DELETE", draft.id, undefined, blocks ? "?blocks=" + blocks : "");
      setTasks(old => old.filter(task => task.id !== draft.id));
      edit(null);
    } catch (problem) {
      if (problem.linkedBlocks) setDeletion(problem.linkedBlocks);
      else setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  function shortDate(day) {
    if (day === today) return "today";
    if (day === shift(today, 1)) return "tomorrow";
    return label(day, day.slice(0, 4) !== today.slice(0, 4));
  }

  function row(t, deadline) {
    const owner = byId.get(t.area_id);
    return (
      <div key={t.id} className="task-row" style={{ "--accent": owner.color }}>
        <input type="checkbox" checked={t.completed} disabled={busy}
          aria-label={(t.completed ? "Reopen " : "Complete ") + t.title}
          onChange={() => change({ ...t, completed: !t.completed })} />
        <div>
          {deadline && <time dateTime={t.due_date} title={label(t.due_date)}>Due {shortDate(t.due_date)}</time>}
          {area ? <b>{t.title}</b> :
            <button className="edit-title" aria-label={"Edit " + t.title} disabled={busy}
              title="Edit task" onClick={() => edit(t)}>{t.title}<Pencil aria-hidden="true" /></button>}
          <div className="task-meta">
            <a href={"#" + owner.slug}>{owner.name}</a>
            {t.planned_day && (deadline || t.planned_day !== today) &&
              <span title={label(t.planned_day)}>Planned {shortDate(t.planned_day)}</span>}
            {deadline && !t.planned_day && <span>Backlog · {weekLabel(t.week_start)}</span>}
            {!deadline && t.due_date &&
              <span className="due-label" title={label(t.due_date)}>Due {shortDate(t.due_date)}</span>}
          </div>
          {t.notes && <details><summary>Notes</summary>{t.notes}</details>}
        </div>
        {area && <>
          <button aria-label={"Edit " + t.title} disabled={busy} onClick={() => edit(t)}><Pencil /></button>
          <button aria-label={"Delete " + t.title} disabled={busy} onClick={() => change(t, true)}><Trash2 /></button>
        </>}
      </div>
    );
  }
  const planned = weekly.filter(t => t.planned_day && t.planned_day !== today)
    .sort((a, b) => a.planned_day.localeCompare(b.planned_day));
  function panel(Symbol, title, items, empty, deadline = false) {
    return (
      <section>
        <h2><Symbol />{title}<span className="count">{items.length}</span>
          {area && deadline && <small>All weeks</small>}
        </h2>
        {items.length ? items.map(t => row(t, deadline)) : <p className="quiet">{empty}</p>}
      </section>
    );
  }
  const done = weekly.filter(t => t.completed).length;
  const Icon = area?.icon;
  const agenda = <>
    {current || !area
      ? panel(Clock3, area ? "Today" : "Today’s to-do", visible.filter(t => t.planned_day === today), "Nothing planned for today.")
      : panel(CalendarDays, "Planned days", planned, "No tasks planned for this week.")}
    {panel(Flag, area ? "Upcoming deadlines" : "Upcoming", upcoming, "No upcoming deadlines.", true)}
    {panel(Inbox, "Weekly backlog", weekly.filter(t => !t.planned_day), "No unplanned tasks for this week.")}
  </>;
  const otherDays = current && panel(CalendarDays, "Other planned days", planned, "No tasks planned for other days.");
  return (
    <>
      <div className={area ? "hero task-hero" : "hero task-hero home-banner"} style={{ "--accent": area?.color }}>
        {winter ? <Landscape /> : <RegularLandscape />}
        <div>
          {area && <span className="today-label"><Icon />{label(today)}</span>}
          <h1>{area?.name || heading(today)}</h1>
          {!area && <BannerClock />}
          {area && tasks && <div className="progress">
            <progress aria-label="Weekly completion" max={weekly.length || 1} value={done} />
            {done} of {weekly.length} {weekly.length === 1 ? "task" : "tasks"} done {current ? "this week" : "for the selected week"}
          </div>}
        </div>
        {!area && <PeriodPreview today={today} winter={winter} />}
      </div>
      {area?.starter_key === "fitness" && <Daily key={today + "-fitness"} today={today} fitness />}
      {!area && <Summary today={today} />}
      {!active.length ? <section><p>No active areas.</p><a href="#manage">Create or restore an area</a></section>
      : !tasks ? <section role="status">{error || "Loading tasks…"}
        {error && <button onClick={() => setRetry(retry + 1)}>Retry</button>}</section>
      : <>
        <div className="week-tools">
          {!area && <strong className="welcome">Welcome, Rizwan!</strong>}
          <button aria-label="Previous week" onClick={() => select(shift(week, -7))}><ChevronLeft /></button>
          <b aria-live="polite">{weekLabel(week)}</b>
          <button aria-label="Next week" onClick={() => select(shift(week, 7))}><ChevronRight /></button>
          <button onClick={() => select(null)}>This week</button>
          <button className="primary" disabled={busy} onClick={() => add()}><Plus /> Add task</button>
        </div>
        {error && !draft && <section role="alert">{error}</section>}
        {draft && <TaskForm task={draft} active={active} fixed={!!area}
          save={change} remove={removeTask} cancel={() => edit(null)} error={error} busy={busy}
          deletion={deletion} cancelDeletion={() => { setDeletion(null); setError(""); }} />}
        {area ? <div className="pair task-pair">{agenda}{otherDays}</div> : (
          <div className="overview">
            {winter && <>
              <Snowflake className="dashboard-flake flake-start" aria-hidden="true" />
              <Snowflake className="dashboard-flake flake-end" aria-hidden="true" />
              <Snowflake className="dashboard-flake flake-bottom" aria-hidden="true" />
            </>}
            <div className="planner-column">
              <div className="agenda">{agenda}</div>
              <WeekStrip {...{ today, week, visible, byId, edit, add, busy }} />
            </div>
            <div className="focus-column">
              <AreaOverview {...{ active, visible, weekly, today, week }} />
              <ActivityGrid today={today} history={history} />
            </div>
          </div>
        )}
      </>}
      {!area && <Daily key={today} today={today} onHistory={setHistory} />}
    </>
  );
}
