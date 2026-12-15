import React, { useEffect, useRef, useState } from "react";
import { Link2 } from "lucide-react";
import { shift } from "./dates";

const hours = Array.from({ length: 24 }, (_, hour) => hour);
export const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayMinutes = 24 * 60;
const minEventMinutes = 19; // About 24px at 76px per hour.
const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const wallMinute = date => (date.getHours() * 60 + date.getMinutes()) + date.getSeconds() / 60;
const percent = minute => minute / dayMinutes * 100 + "%";

function daySegments(items, date) {
  const start = new Date(date + "T00:00");
  const end = new Date(shift(date, 1) + "T00:00");
  return items.flatMap(item => {
    const begins = new Date(item.starts_at);
    const finishes = new Date(item.ends_at);
    if (begins >= end || finishes <= start) return [];
    const from = begins < start ? 0 : wallMinute(begins);
    const to = finishes >= end ? dayMinutes : Math.max(from + 1, wallMinute(finishes));
    return [{ item, from, to, continues: begins < start || finishes > end }];
  }).sort((a, b) => a.from - b.from || a.to - b.to);
}

function packEvents(segments) {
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

export default function CalendarTimeline({ week, today, minute, events, prayers, byId, edit, prayerVisible }) {
  const scroller = useRef(null);
  const [selectedPrayer, selectPrayer] = useState(null);
  useEffect(() => {
    const track = scroller.current.querySelector(".calendar-hours");
    scroller.current.scrollLeft = track.offsetWidth * 7 / hours.length;
  }, []);
  const selected = prayers.find(prayer => prayer.id === selectedPrayer?.id && selectedPrayer?.week === week);

  return (
    <section className="calendar-timeline" aria-label="Weekly calendar">
      <div className="calendar-scroll" role="region" aria-label="Scrollable weekly timeline"
        aria-describedby="calendar-scroll-help" tabIndex={0} ref={scroller}>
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
            const { blocks, lanes } = packEvents(daySegments(events, date));
            const markers = daySegments(prayers, date);
            return (
              <div className="calendar-row" key={date} data-today={isToday || undefined}>
                <time className="calendar-day" dateTime={date} aria-current={isToday ? "date" : undefined}>
                  <span>{weekday}</span><b>{Number(date.slice(-2))}</b>
                  {isToday && <span className="calendar-today">Today</span>}
                </time>
                <div className="calendar-lane" style={{ "--event-lanes": lanes, "--prayer-space": prayerVisible ? "22px" : "0px" }}>
                  {isToday && <span className="calendar-now" style={{ left: percent(minute) }}
                    aria-hidden="true" title={"Now, " + clock.format(new Date(date + "T00:00").setMinutes(minute))} />}
                  {blocks.map(({ item, from, to, lane, continues }) => {
                    const times = clock.format(new Date(item.starts_at)) + " – " + clock.format(new Date(item.ends_at));
                    const details = item.title + " · " + byId.get(item.area_id).name + " · " + times +
                      (item.task_id ? " · Linked task block" : "") +
                      (continues ? " · Continues across midnight" : "");
                    return <button type="button" className="calendar-block" key={item.id} title={details}
                      aria-label={"Edit " + details} onClick={() => edit(item)}
                      style={{ ...position(from, to, minEventMinutes), "--lane": lane, "--block-color": byId.get(item.area_id).color }}>
                      <b>{item.task_id && <Link2 aria-hidden="true" />}{item.title}</b><span>{times}</span>
                    </button>;
                  })}
                  {markers.map(({ item, from, to }) => {
                    const detail = item.title + " · " + clock.format(new Date(item.starts_at));
                    return <button type="button" key={item.id} className="calendar-prayer"
                      style={position(from, to)}
                      aria-label={detail} title={detail}
                      onClick={() => selectPrayer({ id: item.id, week })} />;
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <p className="calendar-footnote" id="calendar-scroll-help">Scroll horizontally to see all 24 hours. Select an event to edit it.</p>
      {selected && <p className="calendar-footnote calendar-prayer-detail" role="status">
        {selected.title} · {new Date(selected.starts_at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
        {" · "}{clock.format(new Date(selected.starts_at))} local time
      </p>}
    </section>
  );
}
