import React, { useState } from "react";
import useScrollFade from "./useScrollFade";
import { calendarDateLabel, label, shift } from "./dates";
import { dayMinutes, wallMinute } from "./calendarDragMath";
import CalendarBlockDetails from "./CalendarBlockDetails";
import { DayAgenda } from "./ItemPopover";

const hours = Array.from({ length: 24 }, (_, hour) => hour);
export const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const percent = minute => minute / dayMinutes * 100 + "%";
const eventTime = item => clock.format(new Date(item.starts_at)) + " – " + clock.format(new Date(item.ends_at));

function daySegments(items, date) {
  const start = new Date(date + "T00:00");
  const end = new Date(shift(date, 1) + "T00:00");
  return items.flatMap(item => {
    const begins = new Date(item.starts_at);
    const finishes = new Date(item.ends_at);
    if (begins >= end || finishes <= start) return [];
    const from = begins < start ? 0 : wallMinute(begins);
    const to = finishes >= end ? dayMinutes : Math.max(from + 1, wallMinute(finishes));
    return [{ item, from, to, hasStart: begins >= start, hasEnd: finishes <= end }];
  }).sort((a, b) => a.from - b.from || a.to - b.to);
}

function packEvents(segments, minEventMinutes) {
  const laneEnds = [];
  const blocks = segments.map(segment => {
    const free = laneEnds.findIndex(end => end <= segment.from);
    const lane = free < 0 ? laneEnds.length : free;
    laneEnds[lane] = Math.max(segment.to, segment.from + minEventMinutes);
    return { ...segment, lane };
  });
  return { blocks, lanes: laneEnds.length };
}

function position(from, to, minimum = 0) {
  return { left: percent(from), width: percent(Math.min(dayMinutes, Math.max(to, from + minimum)) - from) };
}

export default function CalendarTimeline({
  week, today, minute, events, deadlines, prayers, byId, tasksById, inspect, inspectTask, prayerVisible, scroller, startDrag, preview, hourWidth,
}) {
  const [selectedPrayer, selectPrayer] = useState(null);
  const scrollRef = useScrollFade(scroller);
  const [agenda, showAgenda] = useState(null);
  const selected = prayers.find(prayer => prayer.id === selectedPrayer?.id && selectedPrayer?.week === week);
  const ghost = preview?.range && {
    starts_at: preview.range.start, ends_at: preview.range.end,
  };
  const minEventMinutes = 24 * 60 / hourWidth;
  const agendaDay = agenda?.week === week ? agenda.day : null;
  const agendaEvents = agendaDay ? daySegments(events, agendaDay) : [];
  const agendaPrayers = agendaDay ? daySegments(prayers, agendaDay) : [];
  function dueOn(date, segments) {
    const timedTasks = new Set(segments.map(({item}) => item.task_id));
    return deadlines.filter(task => task.due_date === date && !timedTasks.has(task.id));
  }
  const agendaDue = agendaDay ? dueOn(agendaDay, agendaEvents) : [];
  const openDay = (day, anchor) => showAgenda({ day, anchor, week });

  function dueButton(task, origin) {
    return <button key={task.id} type="button" className="calendar-deadline"
      style={{ "--accent": byId.get(task.area_id).color }}
      title={task.title} aria-haspopup="dialog"
      onClick={event => {
        if (origin) showAgenda(null);
        inspectTask(task, origin ?? event.currentTarget);
      }}><b>{task.completed ? <s>{task.title}</s> : task.title}</b></button>;
  }

  return (
    <section className="calendar-timeline" aria-label="Weekly calendar">
      <div className="calendar-scroll" role="region" aria-label="Scrollable weekly timeline"
        tabIndex={0} ref={scrollRef}>
        <div className="calendar-grid">
          <div className="calendar-row calendar-hour-row">
            <span className="calendar-day">Local time</span>
            <div className="calendar-hours" aria-hidden="true">
              {hours.map(hour => <span key={hour}>{hour % 12 || 12} {hour < 12 ? "AM" : "PM"}</span>)}
            </div>
          </div>
          {weekdays.map((weekday, i) => {
            const date = shift(week, i);
            const isToday = today === date;
            const { blocks, lanes } = packEvents(daySegments(events, date), minEventMinutes);
            const markers = daySegments(prayers, date);
            const due = dueOn(date, blocks);
            return (
              <div className="calendar-row" key={date} data-today={isToday || undefined}>
                <button type="button" className="calendar-day" aria-current={isToday ? "date" : undefined}
                  aria-haspopup="dialog" aria-label={"View day agenda for " + label(date)}
                  onClick={event => openDay(date, event.currentTarget)}>
                  <span>{weekday}</span><b>{Number(date.slice(-2))}</b>
                  {isToday && <span className="calendar-today">Today</span>}
                </button>
                <div className="calendar-day-content">
                  {due.length > 0 && <div className="calendar-deadlines">
                    <div className="calendar-deadlines-inner">
                      <span>Due</span>
                      {due.slice(0, 2).map(task => dueButton(task))}
                      {due.length > 2 && <button type="button" className="calendar-deadline-more"
                        aria-haspopup="dialog" onClick={event => openDay(date, event.currentTarget)}>+{due.length - 2} more</button>}
                    </div>
                  </div>}
                  <div className="calendar-lane" data-calendar-lane={date}
                    data-drop-day={preview?.day === date && !!ghost || undefined}
                    style={{ "--event-lanes": lanes, "--prayer-space": prayerVisible ? "22px" : "0px" }}>
                    {isToday && <span className="calendar-now" style={{ left: percent(minute) }}
                      aria-hidden="true" title={"Now, " + clock.format(new Date(date + "T00:00").setMinutes(minute))} />}
                    {blocks.map(({ item, from, to, lane, hasStart, hasEnd }) => {
                      const times = eventTime(item);
                      const width = (to - from) * hourWidth / 60;
                      const dueDate = tasksById.get(item.task_id)?.due_date;
                      const urgency = dueDate === today ? "today" : dueDate > today ? "upcoming" : undefined;
                      const details = item.title + " · " + byId.get(item.area_id).name + " · " + times +
                        (item.task_id ? " · Linked task block" : "") +
                        (dueDate ? " · Due " + calendarDateLabel(dueDate, today) : "") +
                        (!hasStart || !hasEnd ? " · Continues across midnight" : "");
                      return <button type="button" className="calendar-block" key={item.id} title={details}
                        aria-label={"View " + details} aria-haspopup="dialog"
                        onClick={event => inspect(item, event.currentTarget)}
                        data-deadline={urgency}
                        data-size={width < 52 ? "marker" : width < 105 ? "compact" : "full"}
                        data-drag-source={preview && preview.operation !== "task" && preview.item.id === item.id || undefined}
                        onPointerDown={event => startDrag(event, event.target.dataset.resize ?? "move", item)}
                        style={{ ...position(from, to, minEventMinutes), "--lane": lane, "--block-color": byId.get(item.area_id).color }}>
                        <b className="calendar-block-title">{item.title}</b>
                        {width >= 75 && <span className="calendar-block-time">{times}</span>}
                        {hasStart && <span className="calendar-resize" data-resize="start" aria-hidden="true" />}
                        {hasEnd && <span className="calendar-resize" data-resize="end" aria-hidden="true" />}
                      </button>;
                    })}
                    {markers.map(({ item, from, to }) => {
                      const detail = item.title + " · " + clock.format(new Date(item.starts_at));
                      return <button type="button" key={item.id} className="calendar-prayer"
                        style={{ left: percent(from), "--prayer-duration": to - from }}
                        aria-label={detail} title={detail} aria-haspopup="dialog"
                        onClick={event => selectPrayer({ id: item.id, week, anchor: event.currentTarget })} />;
                    })}
                    {ghost && daySegments([ghost], date).map(({ from, to }) => (
                      <div key={date} className="calendar-drag-ghost" aria-hidden="true"
                        style={{ ...position(from, to), "--ghost-color": byId.get(preview.item.area_id)?.color }}>
                        {preview.item.title}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {selected && <CalendarBlockDetails block={selected} anchor={selectedPrayer.anchor} prayer close={() => selectPrayer(null)} />}
      {agendaDay && <DayAgenda day={agendaDay} anchor={agenda.anchor} close={() => showAgenda(null)}>
        {agendaDue.length > 0 && <div><h3>Due</h3>{agendaDue.map(task => dueButton(task, agenda.anchor))}</div>}
        <div>
          <h3>Scheduled</h3>
          {agendaEvents.map(({ item }) => <button key={item.id} type="button"
            className="day-task" style={{ "--accent": byId.get(item.area_id).color }}
            aria-haspopup="dialog" onClick={() => { showAgenda(null); inspect(item, agenda.anchor); }}>
            <b className="day-task-title">{item.title}</b><span>{eventTime(item)}</span>
          </button>)}
          {!agendaEvents.length && <p>No scheduled events.</p>}
        </div>
        {agendaPrayers.length > 0 && <div>
          <h3>Prayer times</h3>
          {agendaPrayers.map(({ item }) => <button key={item.id} type="button"
            className="day-task" style={{ "--accent": "#d52aa6" }} aria-haspopup="dialog"
            onClick={() => { showAgenda(null); selectPrayer({ id: item.id, week, anchor: agenda.anchor }); }}>
            <b className="day-task-title">{item.title}</b>
            <span>{clock.format(new Date(item.starts_at))}</span>
          </button>)}
        </div>}
      </DayAgenda>}
    </section>
  );
}
