import React, { useEffect, useState } from "react";
import {
  CalendarDays, Clock3, Flag, Inbox, ChevronLeft, ChevronRight,
  Plus, Snowflake,
} from "lucide-react";

import Landscape from "./Landscape";
import RegularLandscape from "./RegularLandscape";
import TaskForm from "./TaskForm";
import { TaskDetails } from "./ItemPopover";
import useTaskEditor from "./useTaskEditor";
import useScrollFade from "./useScrollFade";
import Daily from "./Daily";
import Summary from "./Summary";
import { AreaOverview, PeriodPreview, ActivityGrid, WeekStrip } from "./Overview";
import { heading, label, relativeDay, sunday, shift, weekLabel } from "./dates";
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

function AgendaCard({ title, children }) {
  const scrollRef = useScrollFade();
  return <section ref={scrollRef} aria-label={title} tabIndex={0}>{children}</section>;
}

export default function Home({ active, area, winter, today }) {
  const [history, setHistory] = useState(null);
  const [selected, select] = useState(null);
  const week = selected || sunday(today);
  const current = week === sunday(today);
  const [tasks, setTasks] = useState(null);
  const [details, setDetails] = useState(null);
  const { draft, edit, save: change, remove: removeTask, busy, error, setError, deletion, cancelDeletion } =
    useTaskEditor({
      onSave(saved, editing) {
        setTasks(old => old.some(task => task.id === saved.id)
          ? old.map(task => task.id === saved.id ? saved : task) : [...old, saved]);
        if (editing) select(saved.week_start === sunday(today) ? null : saved.week_start);
      },
      onRemove(id) {
        setTasks(old => old.filter(task => task.id !== id));
        setDetails(null);
      },
    });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setError("");
    api("GET").then(setTasks).catch(e => setError(e.message));
  }, [retry]);
  useEffect(() => { edit(null); setDetails(null); }, [area?.id]);

  const byId = new Map(active.map(a => [a.id, a]));
  const visible = (tasks || []).filter(t => byId.has(t.area_id) && (!area || t.area_id === area.id));
  const weekly = visible.filter(t => t.week_start === week);
  const upcoming = visible.filter(t => !t.completed && t.due_date >= today)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));

  const detailTask = visible.find(task => task.id === details?.id);
  function inspect(task, anchor) {
    setError("");
    setDetails({ id: task.id, anchor });
  }

  function add(planned_day = current ? today : week) {
    setDetails(null);
    edit({ title: "", area_id: area?.id || "", week_start: week, planned_day,
      notes: "", due_date: null, completed: false });
  }

  function row(t, deadline, hideDueToday) {
    const owner = byId.get(t.area_id);
    const showPlanned = t.planned_day && (t.planned_day !== today || (deadline && area));
    const showBacklog = deadline && !t.planned_day;
    const showDue = !deadline && t.due_date && (!hideDueToday || t.due_date !== today);
    return (
      <div key={t.id} className={"task-row" + (!t.completed && t.planned_day && t.planned_day < today ? " task-overdue" : "")} style={{ "--accent": owner.color }}>
        <input type="checkbox" checked={t.completed} disabled={busy}
          aria-label={(t.completed ? "Reopen " : "Complete ") + t.title}
          onChange={() => change({ ...t, completed: !t.completed })} />
        <div className="task-row-content">
          {deadline && <time dateTime={t.due_date} title={label(t.due_date)}>Due {relativeDay(t.due_date, today)}</time>}
          <button className="edit-title" aria-label={"View " + t.title} aria-haspopup="dialog"
            title={owner.name} disabled={busy} onClick={event => inspect(t, event.currentTarget)}>{t.title}</button>
          {(showBacklog || showPlanned || showDue) && <div className="task-meta">
            {showPlanned && <span title={label(t.planned_day)}>Planned {relativeDay(t.planned_day, today)}</span>}
            {showBacklog && <span>Backlog · {weekLabel(t.week_start)}</span>}
            {showDue &&
              <span className="due-label" title={label(t.due_date)}>Due {relativeDay(t.due_date, today)}</span>}
          </div>}
          {t.notes && <details><summary>Notes</summary>{t.notes}</details>}
        </div>
      </div>
    );
  }
  const planned = weekly.filter(t => t.planned_day && t.planned_day !== today)
    .sort((a, b) => a.planned_day.localeCompare(b.planned_day));
  function panel(Symbol, title, items, empty, { deadline = false, hideDueToday = false } = {}) {
    const Card = area ? "section" : AgendaCard;
    return (
      <Card title={area ? undefined : title}>
        <h2><Symbol />{title}<span className="count">{items.length}</span>
          {area && deadline && <small>All weeks</small>}
        </h2>
        {items.length ? items.map(t => row(t, deadline, hideDueToday)) : <p className="quiet">{empty}</p>}
      </Card>
    );
  }
  const done = weekly.filter(t => t.completed).length;
  const Icon = area?.icon;
  const agenda = <>
    {current || !area
      ? panel(Clock3, area ? "Today" : "Today’s to-do", visible.filter(t => t.planned_day === today), "Nothing planned for today.", { hideDueToday: !area })
      : panel(CalendarDays, "Planned days", planned, "No tasks planned for this week.")}
    {panel(Flag, area ? "Upcoming deadlines" : "Upcoming", upcoming, "No upcoming deadlines.", { deadline: true })}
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
      {area?.starter_key === "cs" && <Summary today={today} cs revision={tasks} />}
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
        {error && !draft && !detailTask && <section role="alert">{error}</section>}
        {draft && <TaskForm task={draft} active={active} fixed={!!area}
          save={change} remove={removeTask} cancel={() => edit(null)} error={error} busy={busy}
          deletion={deletion} cancelDeletion={cancelDeletion} />}
        {detailTask && !draft && <TaskDetails task={detailTask} area={byId.get(detailTask.area_id)}
          anchor={details.anchor} close={() => setDetails(null)} edit={() => edit(detailTask)}
          toggle={() => change({ ...detailTask, completed: !detailTask.completed })} {...{ busy, error }} />}
        {area ? <div className="pair task-pair">{agenda}{otherDays}</div> : (
          <div className="overview">
            {winter && <>
              <Snowflake className="dashboard-flake flake-start" aria-hidden="true" />
              <Snowflake className="dashboard-flake flake-end" aria-hidden="true" />
              <Snowflake className="dashboard-flake flake-bottom" aria-hidden="true" />
            </>}
            <div className="planner-column">
              <div className="agenda">{agenda}</div>
              <WeekStrip {...{ today, week, visible, byId, inspect, add, busy }}
                move={(task, date) => change({ ...task, planned_day: date, week_start: sunday(date) })} />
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
