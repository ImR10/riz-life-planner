import React, { useState } from "react";
import { CalendarRange, ChartNoAxesColumn, ChevronRight, Grid3X3, Layers, Plus, CalendarDays } from "lucide-react";
import { label, sunday, shift, weekLabel } from "./dates";
import { areas } from "./areas";

export function PeriodPreview({ today }) {
  const start = "2026-12-13";
  const end = "2027-01-14";
  const remaining = (Date.parse(end) - Date.parse(today)) / 86400000 + 1;
  return (
    <aside className="period" aria-label="Sample period">
      <div><CalendarRange /><b>Winter Break</b></div>
      <span>Dec 13, 2026 – Jan 14, 2027 · <b>{today < start ? "Upcoming" : remaining <= 0 ? "Ended" :
        remaining === 1 ? "Last day" : remaining + " days left"}</b></span>
    </aside>
  );
}

// Illustrative days of activity per week, Sunday (1) through Saturday (7).
// The final sample week ends Dec 19, 2026.
const sampleWeeks = {
  Projects: ["124", "2356", "15", "234", "13456", "15", "23", "125", "145", "1245", "235", "16",
    "235", "1246", "24", "1235", "15", "234", "12356", "346", "245", "13", "1245", "135"],
  CS: ["24", "125", "234", "36", "26", "14", "123", "23456", "245", "26", "124", "1345",
    "12", "145", "235", "146", "1245", "13", "2345", "134", "1245", "235", "1346", "12456"],
  Fitness: ["136", "25", "135", "26", "146", "25", "136", "145", "36", "14", "235", "1357",
    "36", "135", "246", "15", "25", "136", "146", "35", "1357", "246", "1356", "1246"],
  Prayer: ["12357", "124567", "23457", "1245", "13567", "12457", "134567", "14567", "12367", "123457", "12356", "13457",
    "13456", "124567", "234567", "123457", "13467", "23456", "1234567", "14567", "12357", "123467", "1234567", "123567"],
};

const metrics = {
  rivet: ["milestones", "1100"],
  dorm: ["milestones", "11100"],
  cs: ["practice days", sampleWeeks.CS.at(-1)],
  fitness: ["workouts", sampleWeeks.Fitness.at(-1)],
  prayer: ["check-ins", sampleWeeks.Prayer.at(-1)],
};

function SampleMetric({ area }) {
  const key = area.starter_key;
  if (!key || areas[key]?.name !== area.name || !metrics[key]) return <small>No project data</small>;
  const [unit, pattern] = metrics[key];
  const project = unit === "milestones";
  const marks = project ? [...pattern].map(v => v === "1")
    : Array.from({ length: 7 }, (_, i) => pattern.includes(i + 1));
  return (
    <div className="metric">
      <div className={project ? "marks milestones" : "marks"} aria-hidden="true">
        {marks.map((filled, i) => <i className={filled ? "filled" : ""} key={i} />)}
      </div>
      <span>{marks.filter(Boolean).length}{project && " of " + marks.length} {unit}{!project && " / wk"}</span>
      <span className="sample-tag">Sample</span>
    </div>
  );
}

export function WeekStrip({ today, week, visible, byId, edit, add, busy }) {
  return (
    <section className="glance">
      <h2><CalendarDays />Week at a glance<small>{weekLabel(week)}</small></h2>
      <div className="day-grid">
        {days.map((name, i) => {
          const date = shift(week, i);
          const items = visible.filter(t => t.planned_day === date || t.due_date === date);
          return (
            <div key={date} className="day-cell" aria-current={today === date ? "date" : undefined}>
              <button className="day-add" disabled={busy} onClick={() => add(date)}
                aria-label={"Add task on " + label(date)} title={"Add task on " + label(date)}>
                {name}<b>{Number(date.slice(-2))}</b><Plus />
              </button>
              <div>
                {items.map(t => {
                  const owner = byId.get(t.area_id);
                  const due = t.due_date === date;
                  const planned = t.planned_day === date;
                  return (
                    <button key={t.id} disabled={busy} onClick={() => edit(t)}
                      className="day-task" style={{ "--accent": owner.color }}
                      title={owner.name + " · " + t.title}>
                      <span>{due ? (planned ? "Plan + due" : "Due") : "Planned"}</span>
                      {t.completed ? <s>{t.title}</s> : t.title}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function AreaOverview({ active, visible, weekly, today, week }) {
  const [range, setRange] = useState("Week");
  const anchor = sunday(today) === week ? today : shift(week, 3);
  const inMonth = visible.filter(t => t.planned_day?.slice(0, 7) === anchor.slice(0, 7));
  const scoped = range === "Day" ? visible.filter(t => t.planned_day === today)
    : range === "Month" ? inMonth : weekly;
  const captions = {
    Day: "Planned today · " + label(today, false),
    Week: "Weekly tasks · " + weekLabel(week),
    Month: "Planned in " + new Date(anchor + "T12:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    Project: "Illustrative milestones and tracking",
  };
  return (
    <section className="focus">
      <h2><Layers />Progress</h2>
      <div className="filters" role="group" aria-label="Progress view">
        {Object.keys(captions).map(name =>
          <button key={name} aria-pressed={range === name} onClick={() => setRange(name)}>{name}</button>)}
      </div>
      <p className="scope" aria-live="polite">{captions[range]}</p>
      {active.map(area => {
        const items = scoped.filter(t => t.area_id === area.id);
        const done = items.filter(t => t.completed).length;
        const Icon = area.icon;
        return (
          <a className="focus-row" key={area.id} href={"#" + area.slug} style={{ "--accent": area.color }}>
            <Icon /><b>{area.name}</b>
            {range !== "Project" && <small>{items.length ? done + " / " + items.length + " done" : "No tasks"}</small>}
            <ChevronRight />
            {range === "Project" ? <SampleMetric area={area} /> :
              <span className="meter" aria-hidden="true"><i style={{ width: (items.length ? done / items.length * 100 : 0) + "%" }} /></span>}
          </a>
        );
      })}
    </section>
  );
}

const categories = ["All", ...Object.keys(sampleWeeks)];
const weeks = sampleWeeks.Fitness.map((days, index) => ({
  start: shift("2026-07-05", index * 7), workouts: days.length,
}));
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const month = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

export function ActivityPreview() {
  const [filter, setFilter] = useState("All");
  const sources = filter === "All" ? Object.values(sampleWeeks) : [sampleWeeks[filter]];
  const counts = weeks.map((_, w) => days.map((_, d) =>
    sources.filter(series => series[w].includes(d + 1)).length));
  const logged = counts.flat().filter(Boolean).length;
  return (
    <div className="history">
      <section>
        <h2><Grid3X3 />Activity<span className="sample-tag">Sample data</span></h2>
        <div className="filters" role="group" aria-label="Filter sample activity">
          {categories.map(name => (
            <button key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>
          ))}
        </div>
        <div className="heatmap" role="img" aria-label={filter + " sample activity, " + logged + " days logged from July 5 to December 19, 2026"}>
          <div className="week-column" aria-hidden="true"><span />
            {days.map((name, i) => <span key={name}>{i % 2 ? "" : name}</span>)}
          </div>
          {weeks.map(({ start }, w) => (
            <div className="week-column" key={start} aria-hidden="true">
              <span>{Number(start.slice(-2)) <= 7 && month.format(new Date(start))}</span>
              {counts[w].map((value, d) =>
                <i key={d} data-level={value}
                  title={label(shift(start, d)) + " · " + (value ? value + " logged" : "No activity logged")} />)}
            </div>
          ))}
        </div>
        <div className="activity-key">
          <span aria-live="polite">{logged} days logged · Jul 5 – Dec 19, 2026</span>
          <span><i />No activity logged</span>
          {filter === "All" && <span>Categories per day
            {[1, 2, 3, 4].map(n => <i key={n} data-level={n} />)}1–4
          </span>}
        </div>
      </section>
      <details className="workouts">
        <summary><ChartNoAxesColumn /> Weekly workouts · Sample</summary>
        <p className="trend-caption">Sessions per week · Oct 25 – Dec 19, 2026</p>
        <div className="trend" aria-label="Weekly workout counts">
          {weeks.slice(-8).map(({ start, workouts }) => (
            <div key={start}>
              <b>{workouts}</b>
              <i style={{ height: workouts * 21 }} />
              <time dateTime={start} title={label(start)}>{Number(start.slice(5, 7))}/{Number(start.slice(-2))}</time>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
