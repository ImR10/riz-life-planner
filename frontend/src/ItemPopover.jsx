import React, { useLayoutEffect, useRef } from "react";
import useScrollFade from "./useScrollFade";
import { Pencil, X } from "lucide-react";
import { calendarDateLabel, calendarWeekLabel, label, weekLabel } from "./dates";

function outside(event) {
  if (event.target !== event.currentTarget) return false;
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
  return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
}

export default function ItemPopover({ anchor, title, close, area, edit, busy, compact, children }) {
  const dialog = useRef(null);
  const scrollRef = useScrollFade(dialog);
  const backdropPress = useRef(false);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    function position() {
      if (!anchor?.isConnected) return;
      const rect = anchor.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = node;
      const gap = 10;
      const maxX = window.innerWidth - width - gap;
      const maxY = window.innerHeight - height - gap;
      const right = rect.right + gap <= maxX;
      const left = rect.left - width - gap >= gap;
      const x = right ? rect.right + gap : left ? rect.left - width - gap : rect.left;
      const y = right || left ? rect.top : rect.bottom + gap <= maxY ? rect.bottom + gap : rect.top - height - gap;
      node.style.setProperty("--item-left", Math.max(gap, Math.min(x, maxX)) + "px");
      node.style.setProperty("--item-top", Math.max(gap, Math.min(y, maxY)) + "px");
    }
    position();
    window.addEventListener("resize", position);
    return () => {
      window.removeEventListener("resize", position);
      node.close();
    };
  }, [anchor]);
  return (
    <dialog className="item-popover" ref={scrollRef} aria-labelledby="item-popover-title"
      data-anchored={!!anchor?.isConnected || undefined}
      data-compact={compact || undefined}
      onCancel={event => { event.preventDefault(); if (!busy) close(); }}
      onPointerDown={event => { backdropPress.current = outside(event); }}
      onClick={event => { if (!busy && backdropPress.current && outside(event)) close(); backdropPress.current = false; }}>
      <div className="item-popover-tools">
        {edit && <button type="button" aria-label="Edit" title="Edit" disabled={busy} onClick={edit}><Pencil aria-hidden="true" /></button>}
        <button type="button" aria-label="Close details" autoFocus disabled={busy} onClick={close}><X aria-hidden="true" /></button>
      </div>
      {area && <div className="calendar-area-label" style={{ "--area-color": area.color }}>{area.name}</div>}
      <h2 id="item-popover-title">{title}</h2>
      {children}
    </dialog>
  );
}

export function TaskDates({ task, today, showPlanned = true }) {
  return <>
    <dt>{task.planned_day || today ? "Assigned week" : "Weekly backlog"}</dt>
    <dd>{today ? calendarWeekLabel(task.week_start, today) : weekLabel(task.week_start)}
      {today && !task.planned_day && " (Backlog)"}</dd>
    {showPlanned && task.planned_day && <><dt>Planned day</dt><dd>{today ? calendarDateLabel(task.planned_day, today) : label(task.planned_day)}</dd></>}
    {task.due_date && <><dt>Due date</dt><dd>{today ? calendarDateLabel(task.due_date, today) : label(task.due_date)}</dd></>}
  </>;
}

export function TaskDetails({ task, area, close, edit, toggle, error, busy, anchor, today, showPlanned }) {
  return (
    <ItemPopover {...{ anchor, area, close, edit, busy }} title={task.title}>
      <dl><TaskDates {...{task, today, showPlanned}} />
        {task.notes && <><dt>Notes</dt><dd>{task.notes}</dd></>}
      </dl>
      {error && <p role="alert">{error}</p>}
      <label className="item-completion">
        <input type="checkbox" checked={task.completed} disabled={busy} onChange={toggle} />
        {task.completed ? "Completed" : "Mark complete"}
      </label>
    </ItemPopover>
  );
}

export function DayAgenda({ day, anchor, close, children }) {
  return <ItemPopover {...{ anchor, close }} title={label(day)}>
    <div className="item-day-list">{children}</div>
  </ItemPopover>;
}
