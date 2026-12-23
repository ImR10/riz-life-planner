import React, { useEffect, useRef, useState } from "react";
import useScrollFade from "./useScrollFade";
import { AlignLeft, CalendarDays, X } from "lucide-react";
import { localDate } from "./dates";
import { eventRequest } from "./calendarApi";

function localInput(value) {
  const date = new Date(value);
  return localDate(date) + "T" + date.toTimeString().slice(0, 5);
}

function toInstant(input, original) {
  if (original && input === localInput(original)) return new Date(original);
  const date = new Date(input);
  if (!Number.isFinite(date.getTime()) || localInput(date) !== input) {
    throw new Error("Choose a valid local date and time. Some times do not exist when clocks change.");
  }
  return date;
}

function BlockTimeFields({ name, value, change }) {
  const [date, time] = value.split("T");
  return <fieldset className="block-time-fields">
    <legend>{name}</legend>
    <input aria-label={`${name} date`} type="date" required value={date}
      onChange={event => change(`${event.target.value}T${time}`)} />
    <input aria-label={`${name} time`} type="time" required value={time}
      onChange={event => change(`${date}T${event.target.value}`)} />
  </fieldset>;
}

export default function EventForm({ event, task, day, active, close, changed }) {
  const dialog = useRef(null);
  const scrollRef = useScrollFade(dialog);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [startValue, setStart] = useState(() => event ? localInput(event.starts_at) : day + "T09:00");
  const [endOverride, setEnd] = useState(null);
  const taskId = task?.id ?? event?.task_id;
  const editingBlock = !!(event && taskId);
  const layer = active.find(area => area.id === (task?.area_id ?? event?.area_id));
  const startTime = Date.parse(startValue);
  const defaultEnd = task && endOverride === null && Number.isFinite(startTime)
    ? new Date(startTime + 60 * 60000) : null;
  const endValue = endOverride ?? (task ? (defaultEnd ? localInput(defaultEnd) : "") :
    event ? localInput(event.ends_at) : day + "T10:00");
  useEffect(() => { dialog.current.showModal(); }, []);

  async function save(submit) {
    submit.preventDefault();
    const fields = new FormData(submit.currentTarget);
    setError("");
    setBusy(true);
    try {
      const start = toInstant(startValue, event?.starts_at);
      const end = defaultEnd ?? toInstant(endValue, event?.ends_at);
      if (end <= start) throw new Error("End must be after start.");
      const saved = await eventRequest(event ? "PUT" : "POST", event ? "/" + event.id : "", {
        title: fields.get("title"),
        area_id: taskId ? (task?.area_id ?? event.area_id) : Number(fields.get("area_id")),
        ...(taskId && { task_id: taskId }),
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        notes: fields.get("notes"),
      });
      changed(saved);
    } catch (problem) { setError(problem.message); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (!window.confirm('Delete "' + event.title + '" permanently?')) return;
    setError("");
    setBusy(true);
    try {
      await eventRequest("DELETE", "/" + event.id);
      changed(null);
    } catch (problem) { setError(problem.message); }
    finally { setBusy(false); }
  }

  return (
    <dialog className={editingBlock ? "block-editor" : undefined} ref={scrollRef} aria-labelledby="event-heading" onCancel={e => {
      e.preventDefault();
      if (!busy) close();
    }}>
      {editingBlock ? <form className="task-form block-editor-form" onSubmit={save}>
        <div className="block-editor-header">
          <h2 id="event-heading">Edit task block</h2>
          <button type="button" className="block-editor-close" aria-label="Close editor" onClick={close} disabled={busy}><X aria-hidden="true" /></button>
          <button className="primary" disabled={busy}>{busy ? "Saving…" : "Save block"}</button>
        </div>
        <input className="block-editor-title" name="title" aria-label="Title" required autoFocus maxLength={200} defaultValue={event.title} />
        <div className="block-editor-times">
          <BlockTimeFields name="Start" value={startValue} change={setStart} />
          <BlockTimeFields name="End" value={endValue} change={setEnd} />
        </div>
        <div className="block-editor-details">
          <div className="block-editor-layer">
            <CalendarDays aria-hidden="true" />
            <div><span>Calendar</span><strong className="calendar-area-label" style={{"--area-color": layer?.color ?? "var(--muted)"}}>{layer?.name ?? "Unavailable area"}</strong></div>
          </div>
          <label className="block-editor-notes">
            <AlignLeft aria-hidden="true" /><span>Description</span>
            <textarea name="notes" rows={5} maxLength={5000} placeholder="Add a description" defaultValue={event.notes} />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <button type="button" className="block-editor-delete" onClick={remove} disabled={busy}>Delete block</button>
      </form> : <form className="task-form event-form" onSubmit={save}>
        <h2 id="event-heading">{task ? "Schedule task" : taskId ? "Edit task block" : event ? "Edit event" : "New event"}</h2>
        {taskId && <p className="event-link-note">Linked task block · {layer?.name ?? "Unavailable area"}</p>}
        <label>Title<input name="title" required autoFocus={!task} maxLength={200} defaultValue={event?.title ?? task?.title} /></label>
        {!taskId && <div className="event-calendar-field">
          <label htmlFor="event-calendar">Calendar</label>
          <select id="event-calendar" name="area_id" required defaultValue={event?.area_id ?? active[0]?.id}>
            {active.map(area => <option key={area.id} value={area.id}>{area.name}</option>)}
          </select>
        </div>}
        <label>Start<input type="datetime-local" name="starts_at" required autoFocus={!!task}
          value={startValue} onChange={e => setStart(e.target.value)} /></label>
        <label>End<input type="datetime-local" name="ends_at" required
          value={endValue} onChange={e => setEnd(e.target.value)} /></label>
        <label>Notes (optional)<textarea name="notes" rows={3} maxLength={5000} defaultValue={event?.notes} /></label>
        {error && <p role="alert">{error}</p>}
        <div className="task-actions">
          {event && <button type="button" className="delete-task" onClick={remove} disabled={busy}>Delete</button>}
          <button type="button" onClick={close} disabled={busy}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? "Saving…" : taskId ? "Save block" : "Save event"}</button>
        </div>
      </form>}
    </dialog>
  );
}
