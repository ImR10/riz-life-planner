import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Layers, ListTodo, Minus, Plus } from "lucide-react";
import { calendarDateLabel, calendarWeekLabel, label, localDate, shift, sunday, weekday, weekLabel } from "./dates";
import { taskRequest } from "./taskApi";

import CalendarTimeline, { weekdays } from "./CalendarTimeline";
import CalendarBlockDetails from "./CalendarBlockDetails";
import EventForm from "./EventForm";
import TaskForm from "./TaskForm";
import { TaskDetails } from "./ItemPopover";
import { eventRequest } from "./calendarApi";
import { dayMinutes, wallMinute } from "./calendarDragMath";
import { prayerWeek, readPrayerLocation } from "./prayerSchedule";
import useCalendarDrag from "./useCalendarDrag";
import useTaskEditor from "./useTaskEditor";
const monthName = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });
const zoomLevels = [75, 100, 125, 150, 175, 200];
const dragDate = new Intl.DateTimeFormat("en-US", {
  weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});

function timelineCenter(board) {
  return (board.clientWidth - board.querySelector(".calendar-day").offsetWidth) / 2;
}

function showCurrentTime(board, now) {
  const width = board.querySelector(".calendar-hours").getBoundingClientRect().width;
  board.scrollLeft = width * wallMinute(now) / dayMinutes - timelineCenter(board);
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

function useCalendarTasks() {
  const [tasks, setTasks] = useState(null);
  const [scheduled, setScheduled] = useState(new Set());
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let ignore = false;
    taskRequest("GET", undefined, undefined, "?include_scheduling=true").then(items => {
      if (ignore) return;
      setScheduled(new Set(items.filter(task => task.has_calendar_block).map(task => task.id)));
      setTasks(items.map(({has_calendar_block, ...task}) => task));
    }).catch(() => {
      if (!ignore) setError("Could not load tasks.");
    });
    return () => { ignore = true; };
  }, [attempt]);
  return {
    tasks, setTasks, scheduled, error,
    markScheduled(id) { setScheduled(ids => new Set(ids).add(id)); },
    retry() { setError(""); retry(value => value + 1); },
  };
}

function SchedulePicker({ tasks, byId, close, choose }) {
  const dialog = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);
  return <dialog ref={dialog} aria-labelledby="schedule-picker-heading" onCancel={event => { event.preventDefault(); close(); }}>
    <form className="task-form" onSubmit={event => {
      event.preventDefault();
      const id = Number(new FormData(event.currentTarget).get("task"));
      const task = tasks.find(item => item.id === id);
      if (task) choose(task);
    }}>
      <h2 id="schedule-picker-heading">Choose a task to schedule</h2>
      <div className="event-calendar-field">
        <label htmlFor="calendar-schedule-task">Task</label>
        <select id="calendar-schedule-task" name="task" defaultValue="" required autoFocus>
          <option value="" disabled>Select a task</option>
          {tasks.map(task => <option key={task.id} value={task.id}>
            {task.title} · {byId.get(task.area_id).name}
          </option>)}
        </select>
      </div>
      <div className="task-actions"><button type="button" onClick={close}>Cancel</button>
        <button className="primary">Continue</button></div>
    </form>
  </dialog>;
}

function CalendarTasks({ active, week, today, schedule, startDrag, inspect, taskList, busy }) {
  const [allOpen, setAllOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [moreBelow, setMoreBelow] = useState(false);
  const scroll = useRef(null);
  const { tasks, scheduled, error, retry } = taskList;
  const byId = new Map(active.map(area => [area.id, area]));
  const end = shift(week, 6);
  const items = tasks?.filter(task => !task.completed && byId.has(task.area_id) &&
    (allOpen || task.week_start === week || (task.due_date >= week && task.due_date <= end)));
  const unscheduled = items?.filter(task => !scheduled.has(task.id));
  const showList = !error && !!unscheduled?.length;

  function updateFade() {
    const list = scroll.current;
    if (list) setMoreBelow(list.scrollTop + list.clientHeight < list.scrollHeight - 1);
  }

  useEffect(() => {
    if (!showList) return;
    const resize = new ResizeObserver(updateFade);
    resize.observe(scroll.current);
    resize.observe(scroll.current.firstElementChild);
    updateFade();
    return () => resize.disconnect();
  }, [showList]);

  return (
    <section className="calendar-side calendar-tasks">
      <div className="calendar-task-heading">
        <h2><ListTodo aria-hidden="true" />Tasks</h2>
        <button type="button" className="calendar-schedule" aria-haspopup="dialog"
          disabled={!showList || busy} onClick={() => setPicking(true)}>Schedule</button>
      </div>
      <div className="calendar-task-filter">
        <label htmlFor="calendar-task-scope">Show</label>
        <select id="calendar-task-scope" value={allOpen ? "all" : "week"}
          onChange={event => setAllOpen(event.target.value === "all")}>
          <option value="week">Open this week</option>
          <option value="all">All open tasks</option>
        </select>
      </div>
      {error ? <div role="alert" className="calendar-task-error">{error} <button type="button" onClick={retry}>
        Retry</button></div> : !items ? <p role="status">Loading tasks…</p> :
        !showList ? <p>{allOpen ? "No unscheduled open tasks." : "No unscheduled open tasks this week."}</p> :
        <div className="calendar-task-scroll-wrap" data-more-below={moreBelow || undefined}>
          <div className="calendar-task-scroll" ref={scroll} tabIndex={0} role="region" aria-label="Unscheduled tasks" onScroll={updateFade}>
            <ul className="calendar-task-list">
              {unscheduled.map(task => {
                const area = byId.get(task.area_id);
                return <li key={task.id}>
                  <button type="button" className="calendar-task-drag" aria-haspopup="dialog"
                    title="View details or drag to schedule"
                    onPointerDown={event => startDrag(event, "task", task)}
                    onClick={event => inspect(task, event.currentTarget)}>
                    <b>{task.title}</b>
                  </button>
                  <a href={"#" + area.slug} className="calendar-area-label" style={{ "--area-color": area.color }}>{area.name}</a>
                  {!task.planned_day && <span>{calendarWeekLabel(task.week_start, today)} (Backlog)</span>}
                  {task.due_date && <span>Due {calendarDateLabel(task.due_date, today)}</span>}
                </li>;
              })}
            </ul>
          </div>
        </div>}
      {picking && <SchedulePicker tasks={unscheduled} byId={byId} close={() => setPicking(false)} choose={task => {
        setPicking(false);
        schedule(task);
      }} />}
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
  const [details, inspect] = useState(null);
  const [zoom, setZoom] = useState(() => {
    try {
      const saved = Number(localStorage.getItem("planner-calendar-zoom"));
      return zoomLevels.includes(saved) ? saved : 100;
    } catch { return 100; }
  });
  const [notice, setNotice] = useState("");
  const [dragError, setDragError] = useState("");
  const [savingDrag, setSavingDrag] = useState(false);
  const dragPending = useRef(false);
  const scroller = useRef(null);
  const zoomAnchor = useRef(null);
  const taskList = useCalendarTasks();
  const taskEditor = useTaskEditor({
    onSave(saved, editing) {
      taskList.setTasks(old => old.map(task => task.id === saved.id ? saved : task));
      if (editing) refreshEvents(n => n + 1);
    },
    onRemove(id) {
      taskList.setTasks(old => old.filter(task => task.id !== id));
      inspect(null);
      refreshEvents(n => n + 1);
    },
  });
  const hourWidth = 110 * zoom / 100;
  useLayoutEffect(() => { showCurrentTime(scroller.current, new Date()); }, []);
  useLayoutEffect(() => {
    const anchor = zoomAnchor.current;
    if (anchor && scroller.current) {
      scroller.current.scrollLeft = anchor.hour * hourWidth - anchor.center;
      zoomAnchor.current = null;
    }
  }, [hourWidth]);
  useEffect(() => {
    try { localStorage.setItem("planner-calendar-zoom", String(zoom)); }
    catch { /* Zoom still works for this session. */ }
  }, [zoom]);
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
  const minute = wallMinute(now);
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
  const tasksById = new Map((taskList.tasks ?? []).map(task => [task.id, task]));
  const deadlines = (taskList.tasks ?? []).filter(task => task.due_date && byId.has(task.area_id) && !hidden.includes(task.area_id));
  const detailTask = details?.kind === "task" && taskList.tasks?.find(task => task.id === details.id);
  const detailEvent = details?.kind === "event" && (events.find(event => event.id === details.block.id) ?? details.block);
  const prayerData = prayerResult?.key === prayerKey ? prayerResult : null;
  const prayers = prayerVisible ? prayerData?.markers ?? [] : [];
  const { start: startDrag, preview, handlers } = useCalendarDrag({
    scroller, onCommit: saveDrag, disabled: savingDrag || !!editor || !!details || !!taskEditor.draft || !eventData?.items,
  });

  function inspectTask(task, anchor) {
    if (dragPending.current) return;
    taskEditor.setError("");
    inspect({ kind: "task", id: task.id, anchor });
  }

  function zoomBy(step) {
    const next = zoomLevels[zoomLevels.indexOf(zoom) + step];
    if (!next) return;
    const board = scroller.current;
    if (board) {
      const center = timelineCenter(board);
      zoomAnchor.current = { center, hour: (board.scrollLeft + center) / hourWidth };
    }
    setZoom(next);
  }

  function goToToday() {
    const current = new Date();
    setNow(current);
    select(null);
    showCurrentTime(scroller.current, current);
  }

  async function saveDrag(operation, item, { start, end }) {
    const creating = operation === "task";
    if (dragPending.current ||
        (!creating && start.getTime() === Date.parse(item.starts_at) && end.getTime() === Date.parse(item.ends_at))) return;
    dragPending.current = true;
    setSavingDrag(true);
    setNotice("");
    setDragError("");
    try {
      const saved = await eventRequest(creating ? "POST" : "PUT", creating ? "" : "/" + item.id, {
        title: item.title,
        area_id: item.area_id,
        task_id: creating ? item.id : item.task_id,
        starts_at: start.toISOString(), ends_at: end.toISOString(),
        notes: creating ? "" : item.notes,
      });
      if (creating) taskList.markScheduled(item.id);
      const startOfWeek = Date.parse(week + "T00:00");
      const endOfWeek = Date.parse(shift(week, 7) + "T00:00");
      if (Date.parse(saved.starts_at) < endOfWeek && Date.parse(saved.ends_at) > startOfWeek) {
        setEventResult(result => {
          if (result?.key !== eventKey || !result.items) return result;
          const items = result.items.filter(event => event.id !== saved.id);
          return { ...result, items: [...items, saved] };
        });
        setNotice("Event saved.");
      } else {
        changed(saved);
      }
      if (creating && hidden.includes(saved.area_id)) {
        setHidden(ids => ids.filter(id => id !== saved.area_id));
        setNotice("Block saved. Its calendar layer is visible now.");
      }
    } catch (problem) {
      setDragError("Could not save the calendar change. " + problem.message + " Refresh to check before retrying.");
    } finally {
      dragPending.current = false;
      setSavingDrag(false);
    }
  }

  function changed(event) {
    edit(null);
    inspect(null);
    setDragError("");
    if (event) {
      if (event.task_id) taskList.markScheduled(event.task_id);
      const start = new Date(event.starts_at);
      if (start >= new Date(shift(week, 7) + "T00:00") ||
          new Date(event.ends_at) <= new Date(week + "T00:00")) {
        select(localDate(start));
      }
      setNotice(hidden.includes(event.area_id) ? "Event saved to a hidden layer." : "Event saved.");
    } else {
      setNotice("Event deleted.");
      taskList.retry();
    }
    refreshEvents(n => n + 1);
  }

  return (
    <div className="calendar-view" data-dragging={preview ? preview.operation : undefined}
      style={{ "--hour-width": hourWidth + "px", "--calendar-scale": zoom / 100 }} {...handlers}>
      <div className="calendar-toolbar">
        <div>
          <h1><CalendarDays aria-hidden="true" />Calendar</h1>
          <p aria-live="polite">{weekLabel(week)}</p>
        </div>
        <div className="calendar-toolbar-actions">
          <div className="calendar-week-controls" role="group" aria-label="Calendar week">
            <button type="button" aria-label="Previous calendar week" onClick={() => select(shift(anchor, -7))}><ChevronLeft aria-hidden="true" /></button>
            <button type="button" aria-label="Next calendar week" onClick={() => select(shift(anchor, 7))}><ChevronRight aria-hidden="true" /></button>
            <button type="button" onClick={goToToday}>Today</button>
          </div>
          <button type="button" className="primary calendar-new" disabled={!active.length || savingDrag}
            onClick={() => { setNotice(""); edit({}); }}><Plus aria-hidden="true" /> New event</button>
        </div>
      </div>
      <div className="calendar-layout">
        <div className="calendar-left">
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
          <div className="calendar-zoom" role="group" aria-label="Calendar zoom">
            <button type="button" aria-label="Zoom out" onClick={() => zoomBy(-1)}
              disabled={zoom === zoomLevels[0] || !!preview || savingDrag}><Minus aria-hidden="true" /></button>
            <output aria-label="Zoom level">{zoom}%</output>
            <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1)}
              disabled={zoom === zoomLevels.at(-1) || !!preview || savingDrag}><Plus aria-hidden="true" /></button>
          </div>
        </div>
        <div className="calendar-center">
          {eventData?.error ? <div className="calendar-inline-message" role="alert">
            {eventData.error} <button type="button" onClick={() => refreshEvents(n => n + 1)}>Retry</button>
          </div> : !eventData && <p className="calendar-status" role="status">Loading events…</p>}
          {notice && <p className="calendar-status" role="status">{notice}</p>}
          {savingDrag && <p className="calendar-status" role="status">Saving calendar change…</p>}
          {dragError && <p className="calendar-status" role="alert">{dragError}</p>}
          <CalendarTimeline {...{ week, today, minute, events, deadlines, prayers, byId, tasksById, prayerVisible, scroller, startDrag, preview, hourWidth }}
            inspect={(block, anchor) => { if (!dragPending.current) inspect({ kind: "event", block, anchor }); }}
            inspectTask={inspectTask} />
        </div>
        <CalendarTasks {...{ active, week, today, startDrag, taskList }} busy={savingDrag} inspect={inspectTask} schedule={task => {
          if (!dragPending.current) { setNotice(""); edit({ task }); }
        }} />
      </div>
      {preview && <div className="calendar-drag-preview" aria-hidden="true"
        style={{
          left: Math.max(8, Math.min(preview.x + 14, window.innerWidth - 266)),
          top: Math.max(8, Math.min(preview.y + 17, window.innerHeight - 72)),
        }}>
        {preview.range ? <>
          <b>{preview.item.title}</b>
          <span>{dragDate.formatRange(preview.range.start, preview.range.end)}</span>
        </> : <span>{preview.day ? "No valid time here" : "Drop on a day and time"}</span>}
      </div>}
      {detailEvent && !editor && <CalendarBlockDetails block={detailEvent} anchor={details.anchor}
        area={byId.get(detailEvent.area_id)} task={tasksById.get(detailEvent.task_id)} today={today}
        close={() => inspect(null)} edit={() => { setNotice(""); edit({ event: detailEvent }); }} />}
      {detailTask && !taskEditor.draft && <TaskDetails task={detailTask} anchor={details.anchor}
        today={today} showPlanned={false}
        area={byId.get(detailTask.area_id)} close={() => inspect(null)} edit={() => taskEditor.edit(detailTask)}
        toggle={() => taskEditor.save({ ...detailTask, completed: !detailTask.completed })}
        busy={taskEditor.busy} error={taskEditor.error} />}
      {taskEditor.draft && <TaskForm task={taskEditor.draft} active={active} save={taskEditor.save}
        remove={taskEditor.remove} cancel={() => taskEditor.edit(null)} error={taskEditor.error}
        busy={taskEditor.busy} deletion={taskEditor.deletion} cancelDeletion={taskEditor.cancelDeletion} />}
      {editor && <EventForm event={editor.event} task={editor.task}
        day={editor.task?.week_start === week && editor.task.planned_day || anchor}
        active={active} close={() => edit(null)} changed={changed} />}
    </div>
  );
}
