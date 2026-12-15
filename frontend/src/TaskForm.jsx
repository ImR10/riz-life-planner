import React, { useEffect, useRef, useState } from "react";
import { label, sunday, shift, weekday } from "./dates";

export default function TaskForm({ task, active, fixed, save, remove, cancel, busy, error }) {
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
        <label>Week starting Sunday
          <input type="date" required value={draft.week_start}
            onChange={e => {
              const day = e.target.value;
              if (!day) return update({ week_start: "", planned_day: null });
              const start = sunday(day);
              const offset = draft.planned_day && weekday(draft.planned_day);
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
        {task.id && <label className="complete-field">
          <input type="checkbox" checked={draft.completed}
            onChange={e => update({ completed: e.target.checked })} /> Completed
        </label>}
        {(validation || error) && <p role="alert">{validation || error}</p>}
        <div className="task-actions">
          {task.id && <button type="button" className="delete-task" disabled={busy} onClick={remove}>Delete</button>}
          <button type="button" onClick={cancel} disabled={busy}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? "Saving…" : "Save task"}</button>
        </div>
      </form>
    </dialog>
  );
}
