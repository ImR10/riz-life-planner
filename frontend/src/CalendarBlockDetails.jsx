import React from "react";
import ItemPopover, { TaskDates } from "./ItemPopover";

const when = new Intl.DateTimeFormat("en-US", {
  weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});

export default function CalendarBlockDetails({ block, area, task, close, edit, anchor, prayer = false }) {
  return (
    <ItemPopover {...{ area, close, edit, anchor }} title={block.title} compact={prayer}>
      <dl>
        <dt>{prayer ? "Prayer time" : "Scheduled time"}</dt>
        <dd>{prayer ? <time dateTime={block.starts_at}>{when.format(new Date(block.starts_at))}</time> :
          when.formatRange(new Date(block.starts_at), new Date(block.ends_at))}</dd>
        {task && <TaskDates task={task} />}
        {block.notes && <><dt>{task ? "Block notes" : "Notes"}</dt><dd>{block.notes}</dd></>}
        {task?.notes && <><dt>Task notes</dt><dd>{task.notes}</dd></>}
      </dl>
    </ItemPopover>
  );
}
