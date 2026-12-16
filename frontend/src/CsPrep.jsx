import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ChartPie, CheckCircle2, Circle, ExternalLink, Grid3X3, Network, X,
} from "lucide-react";
import Summary from "./Summary";
import { label, weekLabel } from "./dates";
import { completedCount, practiceWeeks, topicRows } from "./csPrepData";
import "./csPrep.css";

const outcomes = {
  independent: "Solved independently",
  hint: "Needed a hint",
  solution: "Needed the full solution",
  unsolved: "Couldn’t solve",
};

async function request(path, method = "GET", body) {
  const response = await fetch("/api/cs" + path, {
    method, headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(typeof data?.detail === "string" ? data.detail :
      "Check the entered values and the planner connection.");
  }
  return data;
}

function Connectors({ row, previous }) {
  return (
    <svg className="cs-edges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {row.map(({ parents }, i) => parents.map(parent => {
        const x = (parent + 0.5) * 100 / previous.length;
        const target = (i + 0.5) * 100 / row.length;
        return <path key={i + "-" + parent} vectorEffect="non-scaling-stroke"
          d={`M ${x} 0 C ${x} 50 ${target} 50 ${target} 100`} />;
      }))}
    </svg>
  );
}

function Roadmap({ problems, select }) {
  const rows = topicRows(problems);
  return (
    <section className="cs-roadmap">
      <h2><Network />Practice roadmap<small>{new Set(problems.map(p => p.topic)).size} topics</small></h2>
      <div className="cs-tree">
        {rows.map((row, index) => (
          <div className="cs-branch" key={index}>
            {index > 0 && <Connectors row={row} previous={rows[index - 1]} />}
            {row.map(({name, items}) => {
              const done = completedCount(items);
              return items.length > 0 && (
                <button key={name} className="cs-node" onClick={() => select(name)}
                  aria-haspopup="dialog" data-done={done === items.length}>
                  <b>{name.replace("D Dynamic", "D\u00a0Dynamic")}</b>
                  <span>
                    <progress aria-hidden="true" max={items.length} value={done} />
                    {done} / {items.length}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

function Progress({ problems }) {
  const completed = completedCount(problems);
  return (
    <section className="cs-progress">
      <h2><ChartPie />Completion</h2>
      <div>
        <div className="cs-ring">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="45" />
            <circle cx="50" cy="50" r="45" pathLength="100" strokeDasharray="100"
              strokeDashoffset={100 - completed / problems.length * 100} />
          </svg>
          <b>{completed}</b><span>of {problems.length}</span>
        </div>
        <div className="cs-breakdown">
          {["Easy", "Medium", "Hard"].map(level => {
            const items = problems.filter(problem => problem.difficulty === level);
            return <div key={level}><b data-level={level}>{level}</b>{completedCount(items)} / {items.length}</div>;
          })}
        </div>
      </div>
    </section>
  );
}

function Practice({ practice, today }) {
  const weeks = practiceWeeks(today, practice);
  const days = weeks.flat().filter(d => d.count > 0 && d.day <= today);
  const total = days.reduce((sum, d) => sum + d.count, 0);
  return (
    <section className="cs-practice">
      <h2><Grid3X3 />Practice history</h2>
      <p><b>{total} {total === 1 ? "attempt" : "attempts"}</b> over {days.length} {days.length === 1 ? "day" : "days"}</p>
      <div className="heatmap" role="img" aria-label={days.length
        ? days.map(({day, count}) => label(day) + " – " + count).join(", ") : "No attempts logged in this range"}>
        <div className="week-column" aria-hidden="true"><span />
          {["Sun", "", "Tue", "", "Thu", "", "Sat"].map((d,i) => <span key={i}>{d}</span>)}
        </div>
        {weeks.map(week => {
          const start = week[0].day;
          return <div className="week-column" key={start} aria-hidden="true">
            <span>{Number(start.slice(-2)) <= 7 &&
              new Date(start + "T12:00").toLocaleDateString("en-US", {month: "short"})}</span>
            {week.map(({day, count}) => day > today ? <span key={day} /> :
              <i key={day} data-count={Math.min(count, 3)}
                title={label(day) + " · " + (count ? count + (count === 1 ? " attempt" : " attempts") : "No attempt logged")} />
            )}
          </div>;
        })}
      </div>
      <div className="activity-key">
        <span><i />No attempt logged</span>
        <span>{[1, 2, 3].map(n => <i key={n} data-count={n} />)} 1–3+</span>
      </div>
      <p>{weekLabel(weeks[0][0].day, today)}</p>
    </section>
  );
}

function ProblemList({ items, open }) {
  return (
    <>
      <div className="cs-problem-row cs-labels">
        <span>Problem</span><span>Difficulty</span><span>Last attempted</span>
      </div>
      {items.map(item => {
        const Status = item.completed ? CheckCircle2 : Circle;
        return <button className="cs-problem-row" key={item.number} onClick={() => open(item.number)}>
          <span><Status aria-label={item.completed ? "Completed" : "Incomplete"} />{item.title}</span>
          <span data-level={item.difficulty}>{item.difficulty}</span>
          <span>{item.last_attempted ? label(item.last_attempted) : "—"}</span>
        </button>;
      })}
    </>
  );
}

function ProblemDetail({ problem, today, update, onAttempt, busy, setBusy }) {
  const endpoint = "/problems/" + problem.number;
  const [history, setHistory] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function load() {
    setError("");
    request(endpoint + "/attempts").then(setHistory).catch(e => setError(e.message));
  }
  useEffect(load, [endpoint]);

  async function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const attempt = await request(endpoint + "/attempts", "POST", {
        ...fields, confidence: Number(fields.confidence), minutes: Number(fields.minutes) || null,
      });
      setHistory(old => [attempt, ...old].sort((a, b) => b.day.localeCompare(a.day)));
      onAttempt(attempt);
      form.reset();
      setNotice("Attempt logged.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggle() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      update(await request(endpoint + "/completion", "PUT", {completed: !problem.completed}));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="cs-problem-meta">
        #{problem.number} <b data-level={problem.difficulty}>{problem.difficulty}</b>
        {problem.url ? <a href={problem.url} target="_blank" rel="noreferrer">
          Open {problem.url.includes("neetcode.io") ? "NeetCode" : "LeetCode"} <ExternalLink />
        </a> : <span>Link needed</span>}
      </div>
      <label className="cs-check">
        <input type="checkbox" checked={problem.completed} disabled={busy || !history} onChange={toggle} />
        Mark complete
      </label>
      {history && <form className="task-form cs-attempt" onSubmit={save}>
        <h3>Log an attempt</h3>
        <label>Date<input type="date" name="day" required min="1900-01-01" max={today} defaultValue={today} /></label>
        <label>Outcome
          <select required name="outcome" defaultValue="">
            <option value="" disabled>Choose outcome</option>
            {Object.entries(outcomes).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select>
        </label>
        <label>Confidence
          <select required name="confidence" defaultValue="">
            <option value="" disabled>Choose level</option>
            <option value="1">1 · Low</option>
            <option value="2">2 · Moderate</option>
            <option value="3">3 · High</option>
          </select>
        </label>
        <label>Minutes (optional)<input type="number" name="minutes" min="1" max="1440" /></label>
        <label>Notes (optional)<textarea name="notes" rows={2} maxLength={4000} /></label>
        <button className="primary" type="submit" disabled={busy}>Log attempt</button>
        <span role="status">{notice}</span>
      </form>}
      {error && <p role="alert">{error} {!history && <button onClick={load}>Retry</button>}</p>}
      <h3>Attempt history</h3>
      {!history && !error && <p role="status">Loading attempts…</p>}
      {history?.length === 0 && <p className="quiet">No attempts logged.</p>}
      {history?.map(attempt => (
        <div className="cs-entry" key={attempt.id}>
          <b>{outcomes[attempt.outcome]}</b>
          <div>{label(attempt.day)} · Confidence {attempt.confidence} / 3
            {attempt.minutes && " · " + attempt.minutes + " min"}</div>
          {attempt.notes && <p>{attempt.notes}</p>}
        </div>
      ))}
    </>
  );
}

function TopicPanel({ topic, today, items, close, update, onAttempt }) {
  const dialog = useRef(null);
  const heading = useRef(null);
  const [selected, select] = useState(null);
  const [busy, setBusy] = useState(false);
  const problem = items.find(p => p.number === selected);
  useEffect(() => { dialog.current.showModal(); }, []);
  useEffect(() => {
    heading.current.focus();
    dialog.current.scrollTop = 0;
  }, [selected]);
  return (
    <dialog className="cs-drawer" ref={dialog} aria-labelledby="cs-heading"
      onClose={close} onCancel={e => { if (busy) e.preventDefault(); }}>
      <div className="cs-drawer-actions">
        {problem ? <button onClick={() => select(null)} disabled={busy}><ArrowLeft /> {topic}</button>
          : <span>{completedCount(items)} of {items.length} completed</span>}
        <button aria-label="Close topic" onClick={() => dialog.current.close()} disabled={busy}><X /></button>
      </div>
      <h2 id="cs-heading" tabIndex={-1} ref={heading}>{problem?.title ?? topic}</h2>
      {problem ? <ProblemDetail {...{problem, today, update, onAttempt, busy, setBusy}} />
        : <ProblemList items={items} open={select} />}
    </dialog>
  );
}

export default function CsPrep({ area, today, children }) {
  const [data, setData] = useState(null);
  const [topic, select] = useState(null);
  const [error, setError] = useState("");
  const Icon = area.icon;
  function load() {
    setError("");
    request("").then(setData).catch(e => setError(e.message));
  }
  useEffect(load, []);

  function update(change) {
    setData(old => ({...old, problems: old.problems.map(p =>
      p.number === change.number ? {...p, ...change} : p)}));
  }

  function onAttempt({problem_number, day}) {
    const problem = data.problems.find(p => p.number === problem_number);
    if (!problem.last_attempted || problem.last_attempted < day) {
      update({number: problem_number, last_attempted: day});
    }
    setData(old => {
      const practice = old.practice.some(entry => entry.day === day)
        ? old.practice.map(entry => entry.day === day ? {day, count: entry.count + 1} : entry)
        : [...old.practice, {day, count: 1}];
      return {...old, practice};
    });
  }

  return (
    <>
      <div className="cs-title" style={{"--accent": area.color}}>
        <h1><Icon aria-hidden="true" />{area.name}</h1>
        {children}
      </div>
      <Summary today={today} cs revision={data} />
      {error ? <section role="alert">{error} <button onClick={load}>Retry</button></section>
        : !data ? <section role="status">Loading problems…</section>
        : !data.problems.length ? <section><p>No problems in the catalog yet.</p></section>
        : <div className="cs-layout" style={{"--accent": area.color}}>
          <Roadmap problems={data.problems} select={select} />
          <aside>
            <Progress problems={data.problems} />
            <Practice today={today} practice={data.practice} />
          </aside>
          {topic && <TopicPanel {...{ topic, today, update, onAttempt }}
            items={data.problems.filter(problem => problem.topic === topic)} close={() => select(null)} />}
        </div>}
    </>
  );
}
