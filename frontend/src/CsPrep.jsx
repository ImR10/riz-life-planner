import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ChartPie, CheckCircle2, Circle, ExternalLink, Grid3X3, Network, Target, X,
} from "lucide-react";
import { label, weekLabel } from "./dates";
import { completedCount, formatAttemptDate, formatDuration, parseDuration, practiceWeeks, shortAttemptDate, suggestedProblem, topicRows } from "./csPrepData";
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

// Coordinates use a 1000-unit canvas. Vertical gaps leave room for branches to diverge.
const roadmapPositions = [
  [[490, 25]], [[358, 134], [633, 107]],
  [[170, 251], [394, 278], [672, 245]], [[414, 386]],
  [[344, 604], [143, 490], [652, 478]],
  [[103, 740], [312, 771], [578, 596], [844, 625]],
  [[507, 757], [700, 864], [895, 787]], [[740, 989]],
];

function Roadmap({ problems, select }) {
  const rows = topicRows(problems);
  const position = (r, c) => roadmapPositions[r]?.[c] ?? [500, 989 + (r - 7) * 100];
  const height = position(rows.length - 1, 0)[1] + 85;
  return (
    <section className="cs-roadmap">
      <h2><Network />NeetCode 150<small>{new Set(problems.map(p => p.topic)).size} topics</small></h2>
      <div className="cs-tree" style={{ "--tree-height": height + "px" }}>
        <svg className="cs-edges" viewBox={"0 0 1000 " + height} preserveAspectRatio="none" aria-hidden="true">
          {rows.flatMap((row, r) => row.flatMap(({ parents }, c) => parents.map(p => {
            const [x, y] = position(r - 1, p);
            const [endX, endY] = position(r, c);
            const mid = (y + 60 + endY) / 2;
            return <path key={[r, c, p].join("-")} vectorEffect="non-scaling-stroke"
              d={`M ${x} ${y + 60} C ${x} ${mid} ${endX} ${mid} ${endX} ${endY}`} />;
          })))}
        </svg>
        {rows.map((row, r) => (
          <div className="cs-branch" key={r}>
            {row.map(({name, items}, c) => {
              const done = completedCount(items);
              const complete = done === items.length;
              const [x, y] = position(r, c);
              return items.length > 0 && (
                <button key={name} className="cs-node" onClick={() => select(name)}
                  style={{ "--node-x": x / 10 + "%", "--node-y": y + "px" }}
                  aria-haspopup="dialog" data-done={complete}
                  aria-label={complete ? name + ", all " + done + " problems complete" : undefined}>
                  <b>{name.replace("D Dynamic", "D\u00a0Dynamic")}</b>
                  <span>
                    <progress aria-hidden="true" max={items.length} value={done} />
                    {done} / {items.length}
                    {complete && <CheckCircle2 className="cs-node-check" aria-hidden="true" />}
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
      <p className="cs-progress-total"><b>{completed}</b> of {problems.length} problems complete</p>
      <div className="cs-breakdown">
        {["Easy", "Medium", "Hard"].map(level => {
          const items = problems.filter(problem => problem.difficulty === level);
          const done = completedCount(items);
          return <div key={level} data-level={level}>
            <b>{level}</b>
            <progress value={done} max={items.length || 1} aria-label={level + " problems complete"} />
            <span>{done} / {items.length}</span>
          </div>;
        })}
      </div>
    </section>
  );
}

function PracticeTrend({ weeks }) {
  const counts = weeks.map(week => week.reduce((total, day) => total + day.count, 0));
  const max = Math.max(2, ...counts);
  const scale = Math.ceil(max / 2) * 2;
  const points = counts.map((n, i) => [30 + i * (280 / (counts.length - 1)), 84 - n / scale * 72]);
  return (
    <div className="cs-trend">
      <h3>Attempts per week</h3>
      <svg viewBox="0 0 320 108" role="img" aria-label="Attempts per week, most recent 20 weeks">
        {[0, scale / 2, scale].map(n => {
          const y = 84 - n / scale * 72;
          return <g key={n}><text x="24" y={y + 3} textAnchor="end">{n}</text>
            <line x1="30" x2="310" y1={y} y2={y} /></g>;
        })}
        <polyline points={points.map(point => point.join(",")).join(" ")} />
        {points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={counts[i] ? 3 : 1.8}>
          <title>{label(weeks[i][0].day)} · {counts[i]} {counts[i] === 1 ? "attempt" : "attempts"}</title>
        </circle>)}
        {[0, 9, 19].map(i => <text key={i} x={points[i][0]} y="103"
          textAnchor={i === 19 ? "end" : i === 0 ? "start" : "middle"}>
          {label(weeks[i][0].day, false).replace(/^.*, /, "")}
        </text>)}
      </svg>
      <details><summary>Weekly counts</summary><ul>
        {weeks.map((week, i) => <li key={week[0].day}>{label(week[0].day)} · {counts[i]}</li>)}
      </ul></details>
    </div>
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
      <PracticeTrend weeks={weeks.map(week => week.filter(day => day.day <= today))} />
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
          <span>{item.last_attempted ? <time dateTime={item.last_attempted}>{shortAttemptDate(item.last_attempted)}</time> : "—"}</span>
        </button>;
      })}
    </>
  );
}

function Choices({ legend, name, values, initial }) {
  return <fieldset className={"cs-choices cs-" + name}>
    <legend>{legend}</legend>
    <div>{values.map(([value, label]) => (
      <label key={value}><input type="radio" name={name} value={value}
        required defaultChecked={value === initial} /><span>{label}</span></label>
    ))}</div>
  </fieldset>;
}

function AttemptForm({ today, save, cancel, busy, error }) {
  return <form className="cs-attempt" onSubmit={save}>
    <h3>Log an attempt</h3>
    <fieldset className="cs-attempt-fields" disabled={busy}>
      <Choices legend="Outcome" name="outcome" values={Object.entries(outcomes)} />
      <div className="cs-attempt-pair">
        <Choices legend="Confidence" name="confidence" values={[["1", "1"], ["2", "2"], ["3", "3"]]} />
        <Choices legend="Language" name="language" values={[["Java", "Java"], ["Python", "Python"]]} initial="Java" />
      </div>
      <label className="cs-field">Duration <span>(optional)</span>
        <input name="duration" type="text" maxLength={32} placeholder="1h 12m 04s" />
      </label>
      <label className="cs-field">Date
        <input name="day" type="date" required min="1900-01-01" max={today} defaultValue={today} />
      </label>
      <label className="cs-field">Notes <span>(optional)</span>
        <textarea name="notes" rows={3} maxLength={4000} />
      </label>
    </fieldset>
    {error && <p role="alert" className="cs-save-error">{error}</p>}
    <div className="cs-save-actions">
      <button type="button" onClick={cancel} disabled={busy}>Cancel</button>
      <button className="primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save attempt"}</button>
    </div>
  </form>;
}

function AttemptHistory({ attempts, savedId, today }) {
  return <div className="cs-history">
    <div role="status" className="cs-saved">{savedId && <><CheckCircle2 />Attempt saved</>}</div>
    {attempts.length === 0 ? <p className="quiet">No attempts logged yet.</p> :
      <>
        <div className="cs-entry-row cs-entry-labels" aria-hidden="true">
          <span>Attempt</span><span>Language</span><span>Confidence</span><span>Time</span>
        </div>
        <ul className="cs-attempt-list">
          {attempts.map(attempt => {
            const { date, relative } = formatAttemptDate(attempt.day, today);
            return (
              <li key={attempt.id} data-saved={savedId === attempt.id || undefined} className="cs-entry">
                <div className="cs-entry-row">
                  <div className="cs-entry-status">
                    <time dateTime={attempt.day}>{date} {relative && <span>({relative})</span>}</time>
                    <span data-outcome={attempt.outcome}>{outcomes[attempt.outcome]}</span>
                  </div>
                  <span>{attempt.language ? <span className="cs-language-tag">{attempt.language}</span> : "—"}</span>
                  <span className="cs-confidence" data-confidence={attempt.confidence}
                    role="img" aria-label={"Confidence " + attempt.confidence + " of 3"}>
                    <span className="cs-confidence-track" aria-hidden="true">
                      {[1, 2, 3].map(level => <i key={level} data-filled={level <= attempt.confidence || undefined} />)}
                    </span>
                    <span aria-hidden="true">{attempt.confidence}/3</span>
                  </span>
                  <span className="cs-entry-duration">{formatDuration(attempt) ?? "—"}</span>
                </div>
                {attempt.notes && <details className="cs-entry-notes"><summary>Notes</summary><p>{attempt.notes}</p></details>}
              </li>
            );
          })}
        </ul>
      </>}
  </div>;
}

function ProblemDetail({ problem, today, update, onAttempt, busy, setBusy }) {
  const endpoint = "/problems/" + problem.number;
  const [history, setHistory] = useState(null);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [composing, setComposing] = useState(false);
  const [savedId, setSavedId] = useState(null);
  const openButton = useRef(null);
  const composer = useRef(null);

  function load() {
    setError("");
    request(endpoint + "/attempts").then(setHistory).catch(e => setError(e.message));
  }
  useEffect(load, [endpoint]);
  useEffect(() => {
    if (!savedId) return;
    const timer = setTimeout(() => setSavedId(null), 4000);
    return () => clearTimeout(timer);
  }, [savedId]);
  useEffect(() => {
    if (composing) composer.current?.querySelector("input")?.focus();
  }, [composing]);

  function begin() {
    setSaveError("");
    setSavedId(null);
    setComposing(true);
  }

  function finish() {
    setComposing(false);
    requestAnimationFrame(() => openButton.current?.focus());
  }

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const { duration, confidence, ...fields } = Object.fromEntries(new FormData(event.currentTarget));
    const seconds = parseDuration(duration);
    if (Number.isNaN(seconds)) {
      setSaveError("Enter a duration between 1 second and 24 hours using h, m or s, like 1m 29s.");
      event.currentTarget.elements.duration.focus();
      return;
    }
    setBusy(true);
    setSaveError("");
    try {
      const attempt = await request(endpoint + "/attempts", "POST", {
        ...fields, confidence: Number(confidence), duration_seconds: seconds,
      });
      setHistory(old => [attempt, ...old].sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id));
      onAttempt(attempt);
      finish();
      setSavedId(attempt.id);
    } catch (e) {
      setSaveError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggle() {
    setBusy(true);
    setError("");
    try {
      update(await request(endpoint + "/completion", "PUT", {completed: !problem.completed}));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const form = <div className="cs-compose" ref={composer}>
    <AttemptForm {...{today, save, busy}} cancel={finish} error={saveError} />
  </div>;

  return <>
    <div className="cs-problem-meta">
      <span>#{problem.number}</span><b data-level={problem.difficulty}>{problem.difficulty}</b>
      <label className="cs-check">
        <input type="checkbox" checked={problem.completed} disabled={busy} onChange={toggle} />
        {problem.completed ? "Completed" : "Mark complete"}
      </label>
    </div>
    {error && <p role="alert">{error} {!history && <button onClick={load}>Retry</button>}</p>}
    <div className="cs-history-heading">
      <h3>Attempt history</h3>
      {history && !composing && <button ref={openButton} className="primary" onClick={begin}>Log attempt</button>}
    </div>
    {composing && form}
    {!history && !error && <p role="status">Loading attempts…</p>}
    {history && <AttemptHistory attempts={history} savedId={savedId} today={today} />}
  </>;
}

function isBackdrop(event) {
  if (event.target !== event.currentTarget) return false;
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
  const { clientX: x, clientY: y } = event;
  return x < left || x >= right || y < top || y >= bottom;
}

function TopicPanel({ topic, initialProblem, today, items, close, update, onAttempt }) {
  const dialog = useRef(null);
  const heading = useRef(null);
  const startedOnBackdrop = useRef(false);
  const [selected, select] = useState(initialProblem);
  const [busy, setBusy] = useState(false);
  const problem = items.find(p => p.number === selected);
  useEffect(() => { dialog.current.showModal(); }, []);
  useEffect(() => {
    heading.current.focus();
    dialog.current.scrollTop = 0;
  }, [selected]);
  return (
    <dialog className="cs-drawer" ref={dialog} aria-labelledby="cs-heading"
      onClose={close} onCancel={e => { if (busy) e.preventDefault(); }}
      onPointerDown={e => { startedOnBackdrop.current = isBackdrop(e); }}
      onClick={e => {
        if (!busy && startedOnBackdrop.current && isBackdrop(e)) dialog.current.close();
        startedOnBackdrop.current = false;
      }}>
      <div className="cs-drawer-actions">
        {problem ? <button onClick={() => select(null)} disabled={busy}><ArrowLeft /> {topic}</button>
          : <span>{completedCount(items)} of {items.length} completed</span>}
        <button aria-label="Close topic" onClick={() => dialog.current.close()} disabled={busy}><X /></button>
      </div>
      <h2 id="cs-heading" tabIndex={-1} ref={heading}>{problem?.url ? <a className="cs-heading-link" href={problem.url} target="_blank" rel="noreferrer"
        aria-label={problem.title + (problem.url.includes("neetcode.io") ? " on NeetCode" : " on LeetCode")}>
        {problem.title}<ExternalLink aria-hidden="true" />
      </a> : problem?.title ?? topic}</h2>
      {problem ? <ProblemDetail {...{problem, today, update, onAttempt, busy, setBusy}} />
        : <ProblemList items={items} open={select} />}
    </dialog>
  );
}

export default function CsPrep({ area, today }) {
  const [data, setData] = useState(null);
  const [selection, select] = useState(null);
  const [error, setError] = useState("");
  const suggested = data && suggestedProblem(data.problems, today);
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
      {error ? <section role="alert">{error} <button onClick={load}>Retry</button></section>
        : !data ? <section role="status">Loading problems…</section>
        : !data.problems.length ? <section><p>No problems in the catalog yet.</p></section>
        : <>
          <section className="cs-today">
            <div>
              <h2><Target aria-hidden="true" />Today's suggested problem</h2>
              <p><strong>{suggested.title}</strong><span>{suggested.topic} · {suggested.difficulty}</span></p>
            </div>
            <button onClick={() => select({ topic: suggested.topic, initialProblem: suggested.number })}
              aria-haspopup="dialog">{suggested.completed ? "Review problem" : "Open problem"}</button>
          </section>
          <div className="cs-layout" style={{"--accent": area.color}}>
            <Roadmap problems={data.problems} select={topic => select({ topic })} />
            <aside>
              <Progress problems={data.problems} />
              <Practice today={today} practice={data.practice} />
            </aside>
            {selection && <TopicPanel {...selection} {...{ today, update, onAttempt }}
              items={data.problems.filter(problem => problem.topic === selection.topic)} close={() => select(null)} />}
          </div>
        </>}
    </>
  );
}
