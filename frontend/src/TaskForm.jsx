import React, { useEffect, useRef, useState } from "react";
import useScrollFade from "./useScrollFade";
import { sunday } from "./dates";
import { rescheduleTask } from "./taskPlanning";

function DeleteTaskChoices({ task, count, remove, cancel, busy, error }) {
  const [choice, setChoice] = useState("keep");
  const keep = useRef(null);
  useEffect(() => { keep.current.focus(); }, []);
  return (
    <form className="task-form" onSubmit={event => { event.preventDefault(); remove(choice); }}>
      <h2 id="task-heading">Delete task</h2>
      <p>“{task.title}” has {count} linked calendar {count === 1 ? "block" : "blocks"}.</p>
      <fieldset className="task-delete-options" disabled={busy}>
        <legend>What should happen to the blocks?</legend>
        <label className="check-field"><input ref={keep} type="radio" name="blocks" checked={choice === "keep"}
          onChange={() => setChoice("keep")} /> Keep blocks as standalone events</label>
        <label className="check-field"><input type="radio" name="blocks" checked={choice === "delete"}
          onChange={() => setChoice("delete")} /> Delete all linked blocks</label>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="task-actions">
        <button type="button" disabled={busy} onClick={cancel}>Cancel</button>
        <button type="submit" className="delete-task" disabled={busy}>Delete task</button>
      </div>
    </form>
  );
}

export default function TaskForm({ task, active, fixed, save, remove, cancel, busy, error, deletion, cancelDeletion }) {
  const dialog = useRef(null);
  const scrollRef = useScrollFade(dialog);
  const [draft, setDraft] = useState(task);
  const [day, setDay] = useState(task.planned_day ?? task.week_start);
  const [backlog, setBacklog] = useState(!task.planned_day);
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
    if (!day) return setValidation("Choose a date.");
    save({ ...draft, title: draft.title.trim(),
      week_start: sunday(day), planned_day: backlog ? null : day });
  }
  return (
    <dialog ref={scrollRef} aria-labelledby="task-heading" onCancel={e => {
      e.preventDefault();
      if (!busy) (deletion ? cancelDeletion : cancel)();
    }}>
      {deletion ? <DeleteTaskChoices task={task} count={deletion} remove={remove}
        cancel={cancelDeletion} busy={busy} error={error} /> : <form className="task-form" onSubmit={submit}>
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
        <label>Date
          <input type="date" required value={day} onClick={() => setBacklog(false)}
            onChange={e => {
              const next = e.target.value;
              if (task.id && next && next !== day) {
                setDraft(old => rescheduleTask(old, next));
              }
              setDay(next);
              setBacklog(false);
              setValidation("");
            }} />
        </label>
        <label className="check-field">
          <input type="checkbox" checked={backlog}
            onChange={e => setBacklog(e.target.checked)} /> Weekly backlog
        </label>
        <label>Due date (optional)
          <input type="date" value={draft.due_date || ""}
            onChange={e => update({ due_date: e.target.value || null })} />
        </label>
        <label>Notes (optional)
          <textarea rows={3} maxLength={5000} value={draft.notes}
            onChange={e => update({ notes: e.target.value })} />
        </label>
        {task.id && <label className="check-field">
          <input type="checkbox" checked={draft.completed}
            onChange={e => update({ completed: e.target.checked })} /> Completed
        </label>}
        {(validation || error) && <p role="alert">{validation || error}</p>}
        <div className="task-actions">
          {task.id && <button type="button" className="delete-task" disabled={busy} onClick={() => remove()}>Delete</button>}
          <button type="button" onClick={cancel} disabled={busy}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? "Saving…" : "Save task"}</button>
        </div>
      </form>}
    </dialog>
  );
}
