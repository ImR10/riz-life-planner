import React, { useEffect, useRef } from "react";
import { Pencil, X } from "lucide-react";
import { label } from "./dates";

const when = new Intl.DateTimeFormat("en-US", {
  weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});

export default function CalendarBlockDetails({ block, area, task, close, edit, prayer = false }) {
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  const description = block.notes?.trim() || task?.notes?.trim();

  return (
    <dialog className="calendar-details" ref={dialog} aria-labelledby="calendar-details-title"
      onCancel={event => { event.preventDefault(); close(); }}>
      <button type="button" className="calendar-details-close"
        aria-label={prayer ? "Close prayer details" : "Close block details"} onClick={close}>
        <X aria-hidden="true" />
      </button>
      {area && <div className="calendar-area-label" style={{ "--area-color": area.color }}>{area.name}</div>}
      <h2 id="calendar-details-title">{block.title}</h2>
      <p className="calendar-details-time">
        {prayer ? <time dateTime={block.starts_at}>{when.format(new Date(block.starts_at))}</time> :
          when.formatRange(new Date(block.starts_at), new Date(block.ends_at))}
      </p>
      {(description || task?.due_date) && <dl>
        {description && <><dt>Description</dt><dd>{description}</dd></>}
        {task?.due_date && <><dt>Deadline</dt><dd>
          <time dateTime={task.due_date}>{label(task.due_date)}</time>
        </dd></>}
      </dl>}
      {edit && <div className="calendar-details-actions">
        <button type="button" className="primary" onClick={edit}><Pencil aria-hidden="true" /> Edit</button>
      </div>}
    </dialog>
  );
}
