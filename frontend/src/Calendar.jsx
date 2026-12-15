import React, { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Layers, ListTodo } from "lucide-react";
import { label, localDate, shift, sunday, weekday, weekLabel } from "./dates";
import { taskRequest } from "./taskApi";

const hours = Array.from({ length: 24 }, (_, hour) => hour);
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayMinutes = 24 * 60;
const monthName = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

// Illustrative time blocks live separately from task records. Offsets place
// them in whichever week is being previewed.
const previews = [
  { id: "focus", dayOffset: 1, startMinute: 9 * 60, durationMinutes: 120, title: "Focus session", color: "mint" },
  { id: "planning", dayOffset: 2, startMinute: 11 * 60 + 30, durationMinutes: 90, title: "Planning", color: "blue" },
  { id: "practice", dayOffset: 4, startMinute: 10 * 60, durationMinutes: 180, title: "Practice session", color: "violet" },
  { id: "review", dayOffset: 6, startMinute: 8 * 60 + 30, durationMinutes: 120, title: "Weekly review", color: "blue" },
];

function timeLabel(minutes) {
  const hour = Math.floor(minutes / 60);
  return (hour % 12 || 12) + ":" + String(minutes % 60).padStart(2, "0") + (hour < 12 ? " AM" : " PM");
}

function MiniMonth({ anchor, today, week, select }) {
  const first = anchor.slice(0, 8) + "01";
  const last = new Date(Number(first.slice(0, 4)), Number(first.slice(5, 7)), 0);
  const start = sunday(first);
  const end = shift(week, 6);
  const days = 7 * Math.ceil((last.getDate() + weekday(first)) / 7);
  return (
    <div className="mini-month">
      <h2>{monthName.format(last)}</h2>
      <div className="mini-month-grid">
        {weekdays.map(day => <span key={day} aria-hidden="true">{day.slice(0, 2)}</span>)}
        {Array.from({ length: days }, (_, i) => {
          const date = shift(start, i);
          return <button type="button" key={date} aria-label={"View week of " + label(date)}
            aria-current={date === today ? "date" : undefined} aria-pressed={date === anchor}
            data-in-week={date >= week && date <= end || undefined}
            data-outside={date.slice(0, 7) !== first.slice(0, 7) || undefined}
            onClick={() => select(date)}>{Number(date.slice(-2))}</button>;
        })}
      </div>
    </div>
  );
}

function Timeline({ week, today, minute, showSamples }) {
  const scroller = useRef(null);
  useEffect(() => {
    const track = scroller.current.querySelector(".calendar-hours");
    scroller.current.scrollLeft = track.offsetWidth * 7 / hours.length;
  }, []);

  return (
    <section className="calendar-timeline" aria-label="Weekly calendar">
      <div className="calendar-scroll" role="region" aria-label="Scrollable weekly timeline"
        aria-describedby="calendar-scroll-help" tabIndex={0} ref={scroller}>
        <div className="calendar-grid">
          <div className="calendar-row calendar-hour-row">
            <span className="calendar-day">Local time</span>
            <div className="calendar-hours" aria-hidden="true">
              {hours.map(hour => <span key={hour}>{hour % 12 || 12} {hour < 12 ? "AM" : "PM"}</span>)}
            </div>
          </div>
          {weekdays.map((weekday, i) => {
            const date = shift(week, i);
            const isToday = today === date;
            const blocks = showSamples ? previews.filter(block => block.dayOffset === i) : [];
            return (
              <div className="calendar-row" key={date} data-today={isToday || undefined}>
                <time className="calendar-day" dateTime={date} aria-current={isToday ? "date" : undefined}>
                  <span>{weekday}</span><b>{Number(date.slice(-2))}</b>
                  {isToday && <span className="calendar-today">Today</span>}
                </time>
                <div className="calendar-lane">
                  {blocks.map(block => {
                    const times = timeLabel(block.startMinute) + " – " + timeLabel(block.startMinute + block.durationMinutes);
                    return <div className="calendar-block" key={block.id} data-color={block.color}
                      style={{ left: block.startMinute / dayMinutes * 100 + "%",
                        width: block.durationMinutes / dayMinutes * 100 + "%" }}>
                      <b>{block.title}</b>
                      <span>Sample · {times}</span>
                    </div>;
                  })}
                  {isToday && <span className="calendar-now" style={{ left: minute / dayMinutes * 100 + "%" }}
                    aria-hidden="true" title={"Now, " + timeLabel(minute)} />}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <p className="calendar-footnote" id="calendar-scroll-help">Scroll horizontally to see all 24 hours. Sample blocks are for preview only.</p>
    </section>
  );
}

function CalendarTasks({ active, week }) {
  const [allOpen, setAllOpen] = useState(false);
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let ignore = false;
    taskRequest("GET").then(items => {
      if (!ignore) setTasks(items);
    }).catch(() => {
      if (!ignore) setError("Could not load tasks.");
    });
    return () => { ignore = true; };
  }, [attempt]);

  const byId = new Map(active.map(area => [area.id, area]));
  const end = shift(week, 6);
  const items = tasks?.filter(task => !task.completed && byId.has(task.area_id) &&
    (allOpen || task.week_start === week || (task.due_date >= week && task.due_date <= end)));
  return (
    <section className="calendar-side calendar-tasks">
      <h2><ListTodo aria-hidden="true" />Tasks</h2>
      <div className="calendar-task-filter">
        <label htmlFor="calendar-task-scope">Show</label>
        <select id="calendar-task-scope" value={allOpen ? "all" : "week"}
          onChange={event => setAllOpen(event.target.value === "all")}>
          <option value="week">Open this week</option>
          <option value="all">All open tasks</option>
        </select>
      </div>
      {error ? <div role="alert" className="calendar-task-error">{error} <button type="button" onClick={() => {
        setError("");
        retry(value => value + 1);
      }}>Retry</button></div> : !items ? <p role="status">Loading tasks…</p> :
        !items.length ? <p>{allOpen ? "No open tasks." : "No open tasks scheduled or due this week."}</p> :
        <ul className="calendar-task-list">
          {items.map(task => {
            const area = byId.get(task.area_id);
            return <li key={task.id}>
              <b>{task.title}</b>
              <a href={"#" + area.slug} className="calendar-area-label" style={{ "--area-color": area.color }}>{area.name}</a>
              <span>{task.planned_day ? "Planned " + label(task.planned_day, false) : "Backlog · " + weekLabel(task.week_start)}</span>
              {task.due_date && <span>Due {label(task.due_date, false)}</span>}
            </li>;
          })}
        </ul>}
    </section>
  );
}

export default function Calendar({ active }) {
  const [now, setNow] = useState(() => new Date());
  const [selected, select] = useState(null);
  const [showSamples, setShowSamples] = useState(true);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);
  const today = localDate(now);
  const anchor = selected ?? today;
  const week = sunday(anchor);
  const minute = now.getHours() * 60 + now.getMinutes();

  return (
    <div className="calendar-view">
      <div className="calendar-toolbar">
        <div>
          <h1><CalendarDays aria-hidden="true" />Calendar</h1>
          <p aria-live="polite">{weekLabel(week)}</p>
        </div>
        <div className="calendar-week-controls" role="group" aria-label="Calendar week">
          <button type="button" aria-label="Previous calendar week" onClick={() => select(shift(anchor, -7))}><ChevronLeft aria-hidden="true" /></button>
          <button type="button" aria-label="Next calendar week" onClick={() => select(shift(anchor, 7))}><ChevronRight aria-hidden="true" /></button>
          <button type="button" onClick={() => { setNow(new Date()); select(null); }}>Today</button>
        </div>
      </div>
      <div className="calendar-layout">
        <aside className="calendar-side calendar-navigation" aria-label="Calendar navigation and layers">
          <MiniMonth {...{ anchor, today, week, select }} />
          <div className="calendar-layers">
            <h2><Layers aria-hidden="true" />My calendars</h2>
            <label className="calendar-sample-filter"><input type="checkbox" checked={showSamples}
              onChange={event => setShowSamples(event.target.checked)} /> Show sample blocks</label>
            {active.length > 0 && <ul className="calendar-area-list" aria-label="Area layer previews">
              {active.map(area => <li key={area.id} className="calendar-area-label"
                style={{ "--area-color": area.color }}>{area.name}</li>)}
            </ul>}
            <p>Area layers are previews. Time blocks aren't saved in this version.</p>
          </div>
        </aside>
        <Timeline {...{ week, today, minute, showSamples }} />
        <CalendarTasks {...{ active, week }} />
      </div>
    </div>
  );
}
