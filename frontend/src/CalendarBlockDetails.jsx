import React from "react";
import { calendarDateLabel, localDate } from "./dates";
import ItemPopover, { TaskDates } from "./ItemPopover";

const when = new Intl.DateTimeFormat("en-US", {
  weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});
const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

export default function CalendarBlockDetails({ block, area, task, close, edit, anchor, today, prayer = false }) {
  const start = new Date(block.starts_at);
  const end = new Date(block.ends_at);
  const startDay = localDate(start);
  const endDay = localDate(end);
  return (
    <ItemPopover {...{ area, close, edit, anchor }} title={block.title} compact={prayer}>
      <dl>
        <dt>{prayer ? "Prayer time" : "Scheduled time"}</dt>
        <dd>{prayer ? <time dateTime={block.starts_at}>{when.format(start)}</time> :
          startDay === endDay ? `${calendarDateLabel(startDay, today)}, ${clock.formatRange(start, end)}` :
            `${calendarDateLabel(startDay, today)}, ${clock.format(start)} – ${calendarDateLabel(endDay, today)}, ${clock.format(end)}`}</dd>
        {task && <TaskDates task={task} today={today} showPlanned={false} />}
        {block.notes && <><dt>{task ? "Block notes" : "Notes"}</dt><dd>{block.notes}</dd></>}
        {task?.notes && <><dt>Task notes</dt><dd>{task.notes}</dd></>}
      </dl>
    </ItemPopover>
  );
}
