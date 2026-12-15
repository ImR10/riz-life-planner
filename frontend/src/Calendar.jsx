import React, { useEffect, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Layers, ListTodo, Plus } from "lucide-react";
import { label, localDate, shift, sunday, weekday, weekLabel } from "./dates";
import { taskRequest } from "./taskApi";

import CalendarTimeline, { weekdays } from "./CalendarTimeline";
import EventForm from "./EventForm";
import { eventRequest } from "./calendarApi";
import { prayerWeek, readPrayerLocation } from "./prayerSchedule";
const monthName = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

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

function CalendarTasks({ active, week, schedule }) {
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
              <button type="button" className="calendar-schedule" aria-label={"Schedule " + task.title}
                onClick={() => schedule(task)}>Schedule</button>
            </li>;
          })}
        </ul>}
    </section>
  );
}

export default function Calendar({ active }) {
  const [now, setNow] = useState(() => new Date());
  const [selected, select] = useState(null);
  const [hidden, setHidden] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("planner-hidden-layers"));
      return Array.isArray(saved) ? saved : [];
    } catch { return []; }
  });
  const [location, setLocation] = useState(readPrayerLocation);
  const [eventResult, setEventResult] = useState(null);
  const [prayerResult, setPrayerResult] = useState(null);
  const [eventRevision, refreshEvents] = useState(0);
  const [prayerRevision, retryPrayer] = useState(0);
  const [editor, edit] = useState(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    try { localStorage.setItem("planner-hidden-layers", JSON.stringify(hidden)); }
    catch { /* Layer filters remain available for the current session. */ }
  }, [hidden]);
  useEffect(() => {
    function syncLocation(event) {
      if (event.key === "prayerLocation" || event.key === null) setLocation(readPrayerLocation());
    }
    window.addEventListener("storage", syncLocation);
    return () => window.removeEventListener("storage", syncLocation);
  }, []);
  const today = localDate(now);
  const anchor = selected ?? today;
  const week = sunday(anchor);
  const minute = now.getHours() * 60 + now.getMinutes();
  const byId = new Map(active.map(area => [area.id, area]));
  const prayerArea = active.find(area => area.starter_key === "prayer");
  const prayerVisible = !!prayerArea && !hidden.includes(prayerArea.id);
  const eventKey = week + "/" + eventRevision;
  const prayerKey = JSON.stringify([week, location, prayerRevision]);

  useEffect(() => {
    let ignore = false;
    const bounds = new URLSearchParams({
      start: new Date(week + "T00:00").toISOString(),
      end: new Date(shift(week, 7) + "T00:00").toISOString(),
    });
    eventRequest("GET", "?" + bounds).then(items => {
      if (!ignore) setEventResult({ key: eventKey, items });
    }).catch(error => {
      if (!ignore) setEventResult({ key: eventKey, error: error.message });
    });
    return () => { ignore = true; };
  }, [week, eventKey]);

  useEffect(() => {
    if (!prayerVisible || !location) return;
    let ignore = false;
    prayerWeek(location, week).then(result => {
      if (!ignore) setPrayerResult({ key: prayerKey, ...result });
    }).catch(() => {
      if (!ignore) setPrayerResult({ key: prayerKey, markers: [], partial: true });
    });
    return () => { ignore = true; };
  }, [prayerVisible, location, week, prayerKey]);

  const eventData = eventResult?.key === eventKey ? eventResult : null;
  const events = (eventData?.items ?? []).filter(event => byId.has(event.area_id) && !hidden.includes(event.area_id));
  const prayerData = prayerResult?.key === prayerKey ? prayerResult : null;
  const prayers = prayerVisible ? prayerData?.markers ?? [] : [];

  function changed(event) {
    edit(null);
    if (event) {
      const start = new Date(event.starts_at);
      if (start >= new Date(shift(week, 7) + "T00:00") ||
          new Date(event.ends_at) <= new Date(week + "T00:00")) {
        select(localDate(start));
      }
      setNotice(hidden.includes(event.area_id) ? "Event saved to a hidden layer." : "Event saved.");
    } else {
      setNotice("Event deleted.");
    }
    refreshEvents(n => n + 1);
  }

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
          <button type="button" className="primary calendar-new" disabled={!active.length}
            onClick={() => { setNotice(""); edit({}); }}><Plus aria-hidden="true" /> New event</button>
        </div>
      </div>
      <div className="calendar-layout">
        <aside className="calendar-side calendar-navigation" aria-label="Calendar navigation and layers">
          <MiniMonth {...{ anchor, today, week, select }} />
          <div className="calendar-layers">
            <h2><Layers aria-hidden="true" />My calendars</h2>
            {active.length ? <ul className="calendar-area-list">
              {active.map(area => <li key={area.id}><label className="calendar-layer-toggle">
                <input type="checkbox" checked={!hidden.includes(area.id)} onChange={event => {
                  const shown = event.target.checked;
                  setHidden(ids => shown ? ids.filter(id => id !== area.id) : [...ids, area.id]);
                }} />
                <span className="calendar-area-label" style={{ "--area-color": area.color }}>{area.name}</span>
              </label></li>)}
            </ul> : <p>Create or restore an area to add events.</p>}
            {prayerVisible && (!location
              ? <p>Set your location on the <a href="#home">Dashboard Prayer card</a> to see prayer times.</p>
              : !prayerData ? <p role="status">Loading prayer times…</p>
              : prayerData.partial ? <div className="calendar-inline-message">
                <p role="status">{prayers.length ? "Some prayer times are unavailable." : "Prayer times are unavailable."}</p>
                <button type="button" onClick={() => retryPrayer(n => n + 1)}>Retry</button>
              </div> : <p className="calendar-prayer-key">Magenta markers show prayer times.</p>)}
          </div>
        </aside>
        <div className="calendar-center">
          {eventData?.error ? <div className="calendar-inline-message" role="alert">
            {eventData.error} <button type="button" onClick={() => refreshEvents(n => n + 1)}>Retry</button>
          </div> : !eventData ? <p className="calendar-status" role="status">Loading events…</p> :
            !events.length ? <p className="calendar-status" role="status">No visible events this week.</p> : null}
          {notice && <p className="calendar-status" role="status">{notice}</p>}
          <CalendarTimeline {...{ week, today, minute, events, prayers, byId, prayerVisible }}
            edit={event => { setNotice(""); edit({ event }); }} />
        </div>
        <CalendarTasks {...{ active, week }} schedule={task => { setNotice(""); edit({ task }); }} />
      </div>
      {editor && <EventForm event={editor.event} task={editor.task}
        day={editor.task?.week_start === week && editor.task.planned_day || anchor}
        active={active} close={() => edit(null)} changed={changed} />}
    </div>
  );
}
