import React, { useRef, useState } from "react";
import { Snowflake, Flame, ChevronRight, Grid3X3, Layers, Plus, CalendarDays } from "lucide-react";
import { label, sunday, shift, weekLabel } from "./dates";
import { DayAgenda } from "./ItemPopover";

export function PeriodPreview({ today, winter }) {
  const start = "2026-12-13";
  const end = "2027-01-14";
  const remaining = (Date.parse(end) - Date.parse(today)) / 86400000 + 1;
  return (
    <aside className="period" aria-label="Sample period">
      <div>
        {winter ? <Snowflake aria-hidden="true" /> : <CalendarDays aria-hidden="true" />}<b>Winter Break</b>
        <span className="period-remaining">{today < start ? "Upcoming" : remaining <= 0 ? "Ended" :
          remaining === 1 ? "Last day" : remaining + " days left"}</span>
      </div>
      <span>Dec 13, 2026 – Jan 14, 2027</span>
    </aside>
  );
}

export function WeekStrip({ today, week, visible, byId, inspect, add, busy, move }) {
  const [agenda, showAgenda] = useState(null);
  const [dragged, setDragged] = useState(null);
  const [target, setTarget] = useState(null);
  const ignoreClickUntil = useRef(0);
  const itemsFor = date => visible.filter(task => task.planned_day === date || task.due_date === date);
  function item(task, date, origin) {
    const owner = byId.get(task.area_id);
    const due = task.due_date === date;
    const planned = task.planned_day === date;
    return (
      <button key={task.id} disabled={busy} aria-haspopup="dialog"
        draggable={!busy}
        onDragStart={event => {
          event.dataTransfer.setData("application/x-planner-day-task", String(task.id));
          event.dataTransfer.effectAllowed = "move";
          setDragged(task.id);
        }}
        onDragEnd={() => {
          ignoreClickUntil.current = Date.now() + 300;
          setDragged(null);
          setTarget(null);
        }}
        onClick={event => {
          if (Date.now() < ignoreClickUntil.current) return;
          if (origin) showAgenda(null);
          inspect(task, origin ?? event.currentTarget);
        }}
        className={"day-task" + (!task.completed && task.planned_day && task.planned_day < today ? " task-overdue" : "")} style={{ "--accent": owner.color }} title={owner.name + " · " + task.title}>
        <span>{due ? (planned ? "Planned + due" : "Due") : "Planned"}</span>
        <b className="day-task-title">{task.completed ? <s>{task.title}</s> : task.title}</b>
      </button>
    );
  }
  return (
    <section className="glance">
      <h2><CalendarDays />Week at a glance<small>{weekLabel(week)}</small></h2>
      <div className="day-grid">
        {days.map((name, i) => {
          const date = shift(week, i);
          const items = itemsFor(date);
          return (
            <div key={date} className={"day-cell" + (target === date ? " day-drop-target" : "")} aria-current={today === date ? "date" : undefined}
              onDragOver={event => {
                if (!busy && dragged !== null) {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setTarget(date);
                }
              }}
              onDrop={event => {
                event.preventDefault();
                const task = visible.find(t => t.id === dragged);
                setDragged(null);
                setTarget(null);
                ignoreClickUntil.current = Date.now() + 300;
                if (!busy && task && task.planned_day !== date) move(task, date);
              }}>
              <button className="day-add" disabled={busy} onClick={() => add(date)}
                aria-label={"Add task on " + label(date)} title={"Add task on " + label(date)}>
                {name}<b>{Number(date.slice(-2))}</b><Plus />
              </button>
              <div>
                {items.slice(0, 3).map(task => item(task, date))}
                {items.length > 3 && <button className="day-more" aria-haspopup="dialog"
                  onClick={event => showAgenda({ day: date, anchor: event.currentTarget })}>
                  + {items.length - 3} more
                </button>}
              </div>
            </div>
          );
        })}
      </div>
      {agenda && <DayAgenda {...agenda} close={() => showAgenda(null)}>
        {itemsFor(agenda.day).map(task => item(task, agenda.day, agenda.anchor))}
      </DayAgenda>}
    </section>
  );
}

export function AreaOverview({ active, visible, weekly, today, week }) {
  const [range, setRange] = useState("Week");
  const anchor = sunday(today) === week ? today : shift(week, 3);
  const inMonth = visible.filter(t => t.planned_day?.slice(0, 7) === anchor.slice(0, 7));
  const scoped = range === "Day" ? visible.filter(t => t.planned_day === today)
    : range === "Month" ? inMonth : weekly;
  const captions = {
    Day: label(today, false),
    Week: weekLabel(week),
    Month: new Date(anchor + "T12:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" }),
  };
  return (
    <section className="focus">
      <h2><Layers />Progress</h2>
      <div className="filters" role="group" aria-label="Progress view">
        {Object.keys(captions).map(name =>
          <button key={name} aria-pressed={range === name} onClick={() => setRange(name)}>{name}</button>)}
      </div>
      <p className="scope" aria-live="polite">{captions[range]}</p>
      {active.map(area => {
        const items = scoped.filter(t => t.area_id === area.id);
        const done = items.filter(t => t.completed).length;
        const Icon = area.icon;
        return (
          <a className="focus-row" key={area.id} href={"#" + area.slug} style={{ "--accent": area.color }}>
            <Icon /><b>{area.name}</b>
            <small>{items.length ? done + " / " + items.length + " done" : "No tasks"}</small>
            <ChevronRight />
            <span className="meter" aria-hidden="true"><i style={{ width: (items.length ? done / items.length * 100 : 0) + "%" }} /></span>
          </a>
        );
      })}
    </section>
  );
}

const categories = ["All", "Workouts", "Prayer", "Nutrition"];
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const month = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

export function ActivityGrid({ today, history }) {
  const [filter, setFilter] = useState("All");
  const weeks = Array.from({ length: 24 }, (_, i) => shift(sunday(today), (i - 23) * 7));
  const counts = new Map();
  for (const { day, category } of history ?? []) {
    if (filter === "All" || category === filter) counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  let streak = 0;
  let cursor = counts.has(today) ? today : shift(today, -1);
  while (counts.has(cursor)) {
    streak++;
    cursor = shift(cursor, -1);
  }
  const description = streak + " consecutive days with " + (filter === "All" ? "any activity" : filter) + " logged";
  return (
    <section className="history">
      <h2><Grid3X3 />Activity
        {history && <span className="streak" role="img" title={description} aria-label={description}>
          <Flame aria-hidden="true" />{streak}
        </span>}
      </h2>
      {!history ? <p role="status">Waiting for daily logs...</p> : <>
        <div className="filters" role="group" aria-label="Filter activity">
          {categories.map(name => (
            <button key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>
          ))}
        </div>
        <div className="heatmap" role="img" aria-label={filter + " activity over the last 24 weeks. " + description}>
          <div className="week-column" aria-hidden="true"><span />
            {days.map((name, i) => <span key={name}>{i % 2 ? "" : name}</span>)}
          </div>
          {weeks.map(start => (
            <div className="week-column" key={start} aria-hidden="true">
              <span>{Number(start.slice(-2)) <= 7 && month.format(new Date(start))}</span>
              {days.map((_, i) => {
                const day = shift(start, i);
                const count = counts.get(day) ?? 0;
                const status = count ? (filter === "All" ? count === 1 ? "1 category logged" : count + " categories logged" : filter + " logged") : "No activity logged";
                return day > today ? <span key={day} /> :
                  <i key={day} data-level={filter === "All" ? count : count * 3}
                    title={label(day) + " - " + status} />;
              })}
            </div>
          ))}
        </div>
        <div className="activity-key">
          <span><i />No activity logged</span>
          {filter === "All" ? <span>Categories per day
            {[1, 2, 3].map(n => <i key={n} data-level={n} />)}1-3
          </span> : <span><i data-level="3" />Logged</span>}
        </div>
      </>}
    </section>
  );
}
