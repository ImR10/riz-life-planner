import React, { useEffect, useRef, useState } from "react";
import {
  CalendarDays, Clock3, Flag, LayoutGrid, Inbox, ChevronLeft, ChevronRight,
  Plus, Pencil, Trash2,
} from "lucide-react";

function Landscape() {
  return (
    <svg
      className="landscape"
      viewBox="0 0 800 160"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#bce6df" />
          <stop offset=".75" stopColor="#fff2cb" />
        </linearGradient>
        <path
          id="pine"
          d="M0 0 -4 12 -2 11 -7 20 -4 19 -10 30 10 30 4 19 7 20 2 11 4 12Z"
        />
      </defs>
      <rect width="800" height="160" fill="url(#sky)" />
      <circle cx="531" cy="70" r="38" fill="#fff9d9" />
      <path
        fill="#9acdc1"
        d="M0 110 240 79 316 92 420 51 475 84 530 99 610 68 636 72 712 28 800 67V160H0Z"
      />
      <path
        fill="#66afa2"
        d="M0 130 291 53 359 85 385 83 525 129 611 90 651 86 800 32V160H0Z"
      />
      <path
        fill="#358b80"
        d="M0 145 306 92 400 111 489 136 612 116 702 79 800 65V160H0Z"
      />
      <path
        fill="#19695f"
        d="M0 160 290 115Q400 110 545 160Z M470 160Q650 144 800 80V160Z"
      />
      <g fill="#104e49">
        {Array.from({ length: 110 }, (_, i) => {
          const x = 550 + i * 2.4;
          const height = (0.3 + Math.sin(i * 42) ** 4) * ((x - 550) / 115);
          return (
            <use
              key={i}
              href="#pine"
              transform={`translate(${x} ${171 - (x - 550) ** 2 / 1200 - height * 29}) scale(${height})`}
            />
          );
        })}
      </g>
      <path
        d="M406 29q6 -1 9 4 3 -6 10 -7 M437 43q4 -1 6 2 3 -4 7 -4 M459 22q5 0 7 3 2 -4 6 -4"
        stroke="#33615b"
        strokeWidth="2"
        fill="none"
      />
    </svg>
  );
}

// Use local calendar dates throughout, including across daylight saving changes.
function localDate(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")].join("-");
}
const parse = day => new Date(day + "T12:00:00");
function shift(day, n) {
  const date = parse(day);
  date.setDate(date.getDate() + n);
  return localDate(date);
}
const monday = day => shift(day, -((parse(day).getDay() + 6) % 7));
const label = day => parse(day).toLocaleDateString("en-US", {
  weekday: "short", month: "short", day: "numeric", year: "numeric",
});

async function api(method, id, body) {
  const response = await fetch("/api/tasks" + (id ? "/" + id : ""), {
    method, headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
  });
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const detail = data?.detail;
    throw new Error(Array.isArray(detail) ? detail[0].msg :
      detail || "Tasks unavailable. Check FastAPI and the database migration.");
  }
  return data;
}

function TaskForm({ task, active, fixed, save, cancel, busy, error }) {
  const dialog = useRef(null);
  const [draft, setDraft] = useState(task);
  const [validation, setValidation] = useState("");
  useEffect(() => { dialog.current.showModal(); }, []);
  function update(changes) {
    setDraft(old => ({ ...old, ...changes }));
    setValidation("");
  }
  function submit(event) {
    event.preventDefault();
    if (!draft.title.trim()) return setValidation("Enter a task title.");
    if (!draft.area_id) return setValidation("Choose an area.");
    save({ ...draft, title: draft.title.trim() });
  }
  return (
    <dialog ref={dialog} aria-labelledby="task-heading" onCancel={e => {
      e.preventDefault();
      if (!busy) cancel();
    }}>
      <form className="task-form" onSubmit={submit}>
        <h2 id="task-heading">{task.id ? "Edit task" : "New task"}</h2>
        <label>Title
          <input autoFocus required maxLength={200} value={draft.title}
            onChange={e => update({ title: e.target.value })} />
        </label>
        <label>Area
          <select required disabled={fixed} value={draft.area_id}
            onChange={e => update({ area_id: Number(e.target.value) })}>
            <option value="">Choose an area</option>
            {active.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        <label>Week starting Monday
          <input type="date" required value={draft.week_start}
            onChange={e => {
              const day = e.target.value;
              if (!day) return update({ week_start: "", planned_day: null });
              const start = monday(day);
              const offset = draft.planned_day && (parse(draft.planned_day).getDay() + 6) % 7;
              update({ week_start: start, planned_day: offset == null ? null : shift(start, offset) });
            }} />
        </label>
        <span>Pick any date to select its week.</span>
        <label>Planned day
          <select value={draft.planned_day || ""}
            onChange={e => update({ planned_day: e.target.value || null })}>
            <option value="">Weekly backlog</option>
            {draft.week_start && Array.from({ length: 7 }, (_, i) => {
              const day = shift(draft.week_start, i);
              return <option key={day} value={day}>{label(day)}</option>;
            })}
          </select>
        </label>
        <label>Due date (optional)
          <input type="date" value={draft.due_date || ""}
            onChange={e => update({ due_date: e.target.value || null })} />
        </label>
        <label>Notes (optional)
          <textarea rows={3} maxLength={5000} value={draft.notes}
            onChange={e => update({ notes: e.target.value })} />
        </label>
        {(validation || error) && <p role="alert">{validation || error}</p>}
        <div className="task-actions">
          <button type="button" onClick={cancel} disabled={busy}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? "Saving…" : "Save task"}</button>
        </div>
      </form>
    </dialog>
  );
}

export default function Home({ active, area }) {
  const [today, setToday] = useState(() => localDate(new Date()));
  const [selected, select] = useState(null);
  const week = selected || monday(today);
  const current = week === monday(today);
  const [tasks, setTasks] = useState(null);
  const [draft, setDraft] = useState(null);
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
    setDraft(task);
  }
  async function change(task, remove = false) {
    const { id, ...body } = task;
    if (remove && !window.confirm('Permanently delete “' + task.title + '”?')) return;
    setBusy(true);
    setError("");
    try {
      const saved = await api(remove ? "DELETE" : id ? "PUT" : "POST", id, remove ? undefined : body);
      setTasks(old => remove ? old.filter(t => t.id !== id) :
        id ? old.map(t => t.id === id ? saved : t) : [...old, saved]);
      if (draft) {
        select(saved.week_start === monday(today) ? null : saved.week_start);
        setDraft(null);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function row(t) {
    const owner = byId.get(t.area_id);
    return (
      <div key={t.id} className="task-row" style={{ "--accent": owner.color }}>
        <input type="checkbox" checked={t.completed} disabled={busy}
          aria-label={(t.completed ? "Reopen " : "Complete ") + t.title}
          onChange={() => change({ ...t, completed: !t.completed })} />
        <div>
          <b>{t.title}</b>
          <div className="task-meta">
            <a href={"#" + owner.slug}>{owner.name}</a>
            {t.planned_day ? "Planned " + label(t.planned_day) : "Backlog · week of " + label(t.week_start)}
            {t.due_date && <span>Due {label(t.due_date)}</span>}
          </div>
          {t.notes && <details><summary>Notes</summary>{t.notes}</details>}
        </div>
        <button aria-label={"Edit " + t.title} disabled={busy} onClick={() => edit(t)}><Pencil /></button>
        <button aria-label={"Delete " + t.title} disabled={busy} onClick={() => change(t, true)}><Trash2 /></button>
      </div>
    );
  }
  const planned = weekly.filter(t => t.planned_day && t.planned_day !== today)
    .sort((a, b) => a.planned_day.localeCompare(b.planned_day));
  function list(items, empty) {
    return items.length ? items.map(row) : <p className="quiet">{empty}</p>;
  }
  const Icon = area?.icon;
  return (
    <>
      <div className="hero task-hero" style={{ "--accent": area?.color }}>
        <Landscape />
        <div>
          <span className="sample">{area ? <Icon /> : <CalendarDays />}{label(today)}</span>
          <h1>{area?.name || "Home"}</h1>
          {tasks && <span>{weekly.filter(t => t.completed).length} of {weekly.length} done for the selected week</span>}
        </div>
      </div>
      {!active.length ? <section><p>No active areas.</p><a href="#manage">Create or restore an area</a></section>
      : !tasks ? <section role="status">{error || "Loading tasks…"}
        {error && <button onClick={() => setRetry(retry + 1)}>Retry</button>}</section>
      : <>
        <div className="week-tools">
          <button aria-label="Previous week" onClick={() => select(shift(week, -7))}><ChevronLeft /></button>
          <b>{label(week)} – {label(shift(week, 6))}</b>
          <button aria-label="Next week" onClick={() => select(shift(week, 7))}><ChevronRight /></button>
          <button onClick={() => select(null)}>This week</button>
          <button className="primary" disabled={busy} onClick={() => edit({
            title: "", area_id: area?.id || "", week_start: week, planned_day: null,
            notes: "", due_date: null, completed: false,
          })}><Plus /> Add task</button>
        </div>
        {error && !draft && <section role="alert">{error}</section>}
        {draft && <TaskForm task={draft} active={active} fixed={!!area}
          save={change} cancel={() => edit(null)} error={error} busy={busy} />}
        <div className="pair task-pair">
          <section>
            {current && <>
              <h2><Clock3 />Today</h2>
              {list(weekly.filter(t => t.planned_day === today), "Nothing planned for today.")}
            </>}
            <h2><CalendarDays />{current ? "Other planned days" : "Planned days"}</h2>
            {list(planned, "No tasks planned for these days.")}
          </section>
          <section>
            <h2><Inbox />Weekly backlog</h2>
            {list(weekly.filter(t => !t.planned_day), "No unplanned tasks for this week.")}
          </section>
        </div>
        <section>
          <h2><Flag />Upcoming due dates<small>All weeks</small></h2>
          {list(upcoming, "No upcoming deadlines.")}
        </section>
        {!area && <section>
          <h2><LayoutGrid />Your areas<small>Selected week</small></h2>
          <div className="areas">
            {active.map(({ id, slug, name, color, icon: Badge }) => {
              const items = weekly.filter(t => t.area_id === id);
              return <a href={"#" + slug} key={slug} style={{ "--accent": color }}>
                <span className="badge"><Badge /></span>{name}
                <small>{items.filter(t => t.completed).length} of {items.length} done</small>
              </a>;
            })}
          </div>
        </section>}
      </>}
    </>
  );
}
