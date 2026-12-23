import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import useScrollFade from "./useScrollFade";
import {
  ArrowLeft, ChartPie, CheckCircle2, ChevronRight, Circle, ExternalLink, Grid3X3, Minus, Network, Pencil, Plus, Scan, Target, X,
} from "lucide-react";
import { label, weekLabel } from "./dates";
import { completedCount, formatAttemptDate, formatDuration, parseDuration, practiceTrend, practiceWeeks, shortAttemptDate, suggestedProblem, topicRows } from "./csPrepData";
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

const mapMinZoom = 70;
const mapMaxZoom = 160;

function centerRoadmap(element) {
  element.scrollTo({ left: (element.scrollWidth - element.clientWidth) / 2, top: 0, behavior: "instant" });
}

function RoadmapViewport({ height, children }) {
  const viewport = useRef(null);
  const viewportRef = useScrollFade(viewport);
  const tree = useRef(null);
  const drag = useRef(null);
  const zoomAnchor = useRef(null);
  const [zoom, setZoom] = useState(100);

  const changeZoom = useCallback((next, point) => {
    next = Math.max(mapMinZoom, Math.min(mapMaxZoom, next));
    if (next === zoom) return;
    const frame = viewport.current.getBoundingClientRect();
    const map = tree.current.getBoundingClientRect();
    const x = point?.clientX ?? frame.left + viewport.current.clientWidth / 2;
    const y = point?.clientY ?? frame.top + viewport.current.clientHeight / 2;
    zoomAnchor.current = { x, y, mapX: (x - map.left) / zoom, mapY: (y - map.top) / zoom };
    setZoom(next);
  }, [zoom]);

  useLayoutEffect(() => {
    const anchor = zoomAnchor.current;
    const element = viewport.current;
    if (anchor) {
      const map = tree.current.getBoundingClientRect();
      element.scrollLeft += map.left + anchor.mapX * zoom - anchor.x;
      element.scrollTop += map.top + anchor.mapY * zoom - anchor.y;
    } else {
      centerRoadmap(element);
    }
    zoomAnchor.current = null;
  }, [zoom]);

  useLayoutEffect(() => {
    const element = viewport.current;
    let width = element.clientWidth;
    const resize = new ResizeObserver(() => {
      if (element.clientWidth === width) return;
      width = element.clientWidth;
      centerRoadmap(element);
    });
    resize.observe(element);
    return () => resize.disconnect();
  }, []);

  useEffect(() => {
    const element = viewport.current;
    const onWheel = event => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      changeZoom(zoom - Math.sign(event.deltaY) * 10, event);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [zoom, changeZoom]);

  function startPan(event) {
    drag.current = null;
    if (event.pointerType !== "mouse" || (event.button !== 0 && event.button !== 1)) return;
    const middleButton = event.button === 1;
    if (middleButton) event.preventDefault();
    const element = event.currentTarget;
    drag.current = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      left: element.scrollLeft, top: element.scrollTop, moved: false,
      buttonMask: middleButton ? 4 : 1,
    };
  }

  function pan(event) {
    const start = drag.current;
    if (start?.id !== event.pointerId || !(event.buttons & start.buttonMask)) return;
    const element = event.currentTarget;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.moved && Math.hypot(dx, dy) < 5) return;
    if (!start.moved) {
      start.moved = true;
      element.setPointerCapture(event.pointerId);
      element.dataset.panning = "true";
    }
    element.scrollLeft = start.left - dx;
    element.scrollTop = start.top - dy;
  }

  function endPan(event) {
    delete event.currentTarget.dataset.panning;
  }

  function suppressDragClick(event) {
    if (drag.current?.moved && event.detail > 0) {
      event.preventDefault();
      event.stopPropagation();
    }
    drag.current = null;
  }

  function resetView() {
    zoomAnchor.current = null;
    setZoom(100);
    centerRoadmap(viewport.current);
  }

  return <>
    <div className="cs-map-controls" role="group" aria-label="Roadmap zoom">
      <button type="button" aria-label="Zoom out" disabled={zoom === mapMinZoom} onClick={() => changeZoom(zoom - 10)}><Minus aria-hidden="true" /></button>
      <output className="cs-map-zoom" aria-label="Current zoom">{zoom}%</output>
      <button type="button" aria-label="Zoom in" disabled={zoom === mapMaxZoom} onClick={() => changeZoom(zoom + 10)}><Plus aria-hidden="true" /></button>
      <button className="cs-map-recenter" type="button" onClick={resetView}><Scan aria-hidden="true" />Recenter</button>
    </div>
    <div className="cs-map-viewport" ref={viewportRef} tabIndex={0} role="region" aria-label="NeetCode roadmap map"
      style={{ "--map-zoom": zoom / 100 }} onPointerDown={startPan} onPointerMove={pan}
      onAuxClick={event => { if (event.button === 1) event.preventDefault(); }}
      onPointerUp={endPan} onPointerCancel={endPan} onLostPointerCapture={endPan} onClickCapture={suppressDragClick}>
      <div className="cs-map-track">
        <div ref={tree} className="cs-tree" style={{ "--tree-height": height + "px" }}>{children}</div>
      </div>
    </div>
  </>;
}

function Roadmap({ problems, select, quickLog }) {
  const rows = topicRows(problems);
  const position = (r, c) => roadmapPositions[r]?.[c] ?? [500, 989 + (r - 7) * 100];
  const height = position(rows.length - 1, 0)[1] + 85;
  return (
    <section className="cs-roadmap">
      <div className="cs-roadmap-header">
        <h2><Network aria-hidden="true" />NeetCode 150</h2>
        <button type="button" className="primary" onClick={quickLog} aria-haspopup="dialog">
          <Plus aria-hidden="true" />Quick log attempt
        </button>
      </div>
      <RoadmapViewport height={height}>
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
      </RoadmapViewport>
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

const trendMonthLabel = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

function PracticeTrend({ practice, today }) {
  const [period, setPeriod] = useState("week");
  const series = practiceTrend(today, practice, period);
  const last = series.length - 1;
  const max = Math.max(2, ...series.map(({count}) => count));
  const scale = Math.ceil(max / 2) * 2;
  const points = series.map(({count}, i) => [30 + i * (280 / last), 84 - count / scale * 72]);
  const periodLabel = start => period === "month" ? trendMonthLabel.format(new Date(start)) : weekLabel(start);
  return (
    <div className="cs-trend">
      <div className="cs-trend-heading">
        <h3>Attempts per {period}</h3>
        <div className="filters" role="group" aria-label="Attempt chart period">
          <button type="button" aria-pressed={period === "week"} onClick={() => setPeriod("week")}>Week</button>
          <button type="button" aria-pressed={period === "month"} onClick={() => setPeriod("month")}>Month</button>
        </div>
      </div>
      <svg viewBox="0 0 320 108" role="img" aria-label={`Attempts per ${period}, last ${series.length} ${period}s`}>
        {[0, scale / 2, scale].map(n => {
          const y = 84 - n / scale * 72;
          return <g key={n}><text x="24" y={y + 3} textAnchor="end">{n}</text>
            <line x1="30" x2="310" y1={y} y2={y} /></g>;
        })}
        <polyline points={points.map(point => point.join(",")).join(" ")} />
        {series.map(({start, count}, i) => <circle key={start} cx={points[i][0]} cy={points[i][1]} r={count ? 3 : 1.8}>
          <title>{periodLabel(start)} · {count} {count === 1 ? "attempt" : "attempts"}</title>
        </circle>)}
        {[0, Math.floor(last / 2), last].map(i => <text key={i} x={points[i][0]} y="103"
          textAnchor={i === last ? "end" : i === 0 ? "start" : "middle"}>
          {period === "month" ? periodLabel(series[i].start) : label(series[i].start, false).replace(/^.*, /, "")}
        </text>)}
      </svg>
      <details><summary>{period === "month" ? "Monthly" : "Weekly"} counts</summary><ul>
        {series.map(({start, count}) => <li key={start}>{periodLabel(start)} · {count}</li>)}
      </ul></details>
    </div>
  );
}

function Practice({ practice, today }) {
  const weeks = practiceWeeks(today, practice);
  const days = weeks.flat().filter(d => d.count > 0 && d.day <= today);
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const problemLabel = count => count === 1 ? "1 problem practiced" : `${count} problems practiced`;
  return (
    <section className="cs-practice">
      <h2><Grid3X3 />Practice history</h2>
      <p><b>{total} {total === 1 ? "attempt" : "attempts"}</b> over {days.length} {days.length === 1 ? "day" : "days"}</p>
      <div className="heatmap" role="img" aria-label={days.length
        ? days.map(({day, problem_count}) => label(day) + " – " + problemLabel(problem_count)).join(", ") : "No attempts logged in this range"}>
        <div className="week-column" aria-hidden="true"><span />
          {["Sun", "", "Tue", "", "Thu", "", "Sat"].map((d,i) => <span key={i}>{d}</span>)}
        </div>
        {weeks.map(week => {
          const start = week[0].day;
          return <div className="week-column" key={start} aria-hidden="true">
            <span>{Number(start.slice(-2)) <= 7 &&
              new Date(start + "T12:00").toLocaleDateString("en-US", {month: "short"})}</span>
            {week.map(({day, problem_count}) => day > today ? <span key={day} /> :
              <i key={day} data-count={Math.min(problem_count, 3)}
                title={label(day) + " · " + (problem_count ? problemLabel(problem_count) : "No attempt logged")} />
            )}
          </div>;
        })}
      </div>
      <div className="activity-key">
        <span><i />No attempt logged</span>
        <span>{[1, 2, 3].map(n => <i key={n} data-count={n} />)} 1–3+ problems</span>
      </div>
      <p>{weekLabel(weeks[0][0].day, today)}</p>
      <PracticeTrend practice={practice} today={today} />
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

function editableDuration(attempt) {
  if (attempt?.duration_seconds != null) return formatDuration(attempt);
  return attempt?.minutes?.toString() ?? "";
}

function AttemptForm({ today, attempt, save, cancel, busy, error }) {
  return <form className="cs-attempt" onSubmit={save}>
    <h3>{attempt ? "Edit attempt" : "Log an attempt"}</h3>
    <fieldset className="cs-attempt-fields" disabled={busy}>
      <Choices legend="Outcome" name="outcome" values={Object.entries(outcomes)} initial={attempt?.outcome} />
      <div className="cs-attempt-pair">
        <Choices legend="Confidence" name="confidence" values={[["1", "1"], ["2", "2"], ["3", "3"]]} initial={attempt?.confidence.toString()} />
        <Choices legend="Language" name="language" values={attempt
          ? [["Python", "Python"], ["Java", "Java"], ["unset", "Unspecified"]] : [["Python", "Python"], ["Java", "Java"]]}
          initial={attempt ? attempt.language ?? "unset" : "Python"} />
      </div>
      <label className="cs-field">Duration <span>(optional)</span>
        <input name="duration" type="text" defaultValue={editableDuration(attempt)} maxLength={32} placeholder="12 or 12:30" aria-describedby="cs-duration-hint" />
        <span id="cs-duration-hint" className="cs-field-hint">Minutes, M:SS, or H:MM:SS</span>
      </label>
      <label className="cs-field">Date
        <input name="day" type="date" required min="1900-01-01" max={attempt?.day > today ? attempt.day : today} defaultValue={attempt?.day ?? today} />
      </label>
      <label className="cs-field">Notes <span>(optional)</span>
        <textarea name="notes" rows={3} maxLength={4000} defaultValue={attempt?.notes ?? ""} />
      </label>
    </fieldset>
    {error && <p role="alert" className="cs-save-error">{error}</p>}
    <div className="cs-save-actions">
      <button type="button" onClick={cancel} disabled={busy}>Cancel</button>
      <button className="primary" type="submit" disabled={busy}>{busy ? "Saving…" : attempt ? "Save changes" : "Save attempt"}</button>
    </div>
  </form>;
}

function AttemptHistory({ attempts, savedId, today, locked, draft, editor, begin }) {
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
                  <div className="cs-entry-actions">
                    <span className="cs-entry-duration">{formatDuration(attempt) ?? "—"}</span>
                    <button type="button" aria-label={`Edit attempt from ${date}`} title="Edit attempt"
                      disabled={locked} onClick={event => begin(attempt, event.currentTarget)}>
                      <Pencil aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {attempt.notes && <details className="cs-entry-notes"><summary>Notes</summary><p>{attempt.notes}</p></details>}
                {draft?.attempt?.id === attempt.id && editor}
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
  const [draft, setDraft] = useState(null);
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
    if (draft) (composer.current?.querySelector("input:checked") ?? composer.current?.querySelector("input"))?.focus();
  }, [draft]);

  function begin(attempt, trigger) {
    setSaveError("");
    setSavedId(null);
    setDraft({ attempt, trigger });
  }

  function finish() {
    setDraft(null);
    requestAnimationFrame(() => (draft.trigger ?? openButton.current)?.focus());
  }

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const { duration, confidence, language, ...fields } = Object.fromEntries(new FormData(event.currentTarget));
    const seconds = parseDuration(duration);
    if (Number.isNaN(seconds)) {
      setSaveError("Enter a duration up to 24 hours, like 12, 12:30, or 1:12:30.");
      event.currentTarget.elements.duration.focus();
      return;
    }
    setBusy(true);
    setSaveError("");
    try {
      const original = draft.attempt;
      const keepMinutes = original?.minutes != null && seconds === original.minutes * 60;
      const payload = { ...fields, confidence: Number(confidence), language: language === "unset" ? null : language,
        minutes: keepMinutes ? original.minutes : null, duration_seconds: keepMinutes ? null : seconds };
      let attempt;
      if (original) {
        const edited = await request(endpoint + "/attempts/" + original.id, "PUT", payload);
        attempt = edited.attempt;
        onAttempt(attempt, edited.practice, edited);
      } else {
        const { practice, ...created } = await request(endpoint + "/attempts", "POST", payload);
        attempt = created;
        onAttempt(attempt, [practice]);
      }
      setHistory(old => [attempt, ...old.filter(entry => entry.id !== attempt.id)]
        .sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id));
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
  const editor = draft && <div className="cs-compose" ref={composer}>
    <AttemptForm {...{today, save, busy}} attempt={draft.attempt} cancel={finish} error={saveError} />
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
      {history && <button ref={openButton} className="primary" onClick={() => begin(null)} disabled={busy || !!draft}>Log attempt</button>}
    </div>
    {!draft?.attempt && editor}
    {!history && !error && <p role="status">Loading attempts…</p>}
    {history && <AttemptHistory attempts={history} locked={busy || !!draft} {...{savedId, today, draft, editor, begin}} />}
  </>;
}

function isBackdrop(event) {
  if (event.target !== event.currentTarget) return false;
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
  const { clientX: x, clientY: y } = event;
  return x < left || x >= right || y < top || y >= bottom;
}

function TopicPanel({ topic, initialProblem, today, problems, close, update, onAttempt }) {
  const dialog = useRef(null);
  const scrollRef = useScrollFade(dialog);
  const heading = useRef(null);
  const startedOnBackdrop = useRef(false);
  const [selected, select] = useState(initialProblem);
  const [activeTopic, selectTopic] = useState(topic);
  const [busy, setBusy] = useState(false);
  const items = problems.filter(problem => problem.topic === activeTopic);
  const problem = items.find(p => p.number === selected);
  useEffect(() => { dialog.current.showModal(); }, []);
  useEffect(() => {
    heading.current.focus();
    dialog.current.scrollTop = 0;
  }, [selected, activeTopic]);
  return (
    <dialog className="cs-drawer" ref={scrollRef} aria-labelledby="cs-heading"
      onClose={close} onCancel={e => { if (busy) e.preventDefault(); }}
      onPointerDown={e => { startedOnBackdrop.current = isBackdrop(e); }}
      onClick={e => {
        if (!busy && startedOnBackdrop.current && isBackdrop(e)) dialog.current.close();
        startedOnBackdrop.current = false;
      }}>
      <div className="cs-drawer-actions">
        {problem ? <button onClick={() => select(null)} disabled={busy}><ArrowLeft /> {activeTopic}</button>
          : !topic && activeTopic ? <button onClick={() => selectTopic(null)}><ArrowLeft /> Topics</button>
          : activeTopic && <span>{completedCount(items)} of {items.length} completed</span>}
        <button aria-label="Close topic" onClick={() => dialog.current.close()} disabled={busy}><X /></button>
      </div>
      <h2 id="cs-heading" tabIndex={-1} ref={heading}>{problem?.url ? <a className="cs-heading-link" href={problem.url} target="_blank" rel="noreferrer"
        aria-label={problem.title + (problem.url.includes("neetcode.io") ? " on NeetCode" : " on LeetCode")}>
        {problem.title}<ExternalLink aria-hidden="true" />
      </a> : problem?.title ?? activeTopic ?? "Choose a topic"}</h2>
      {problem ? <ProblemDetail {...{problem, today, update, onAttempt, busy, setBusy}} />
        : activeTopic ? <ProblemList items={items} open={select} />
        : <div className="cs-topic-picker">
          {[...new Set(problems.map(problem => problem.topic))].map(name => (
            <button key={name} type="button" onClick={() => selectTopic(name)}>
              {name}<ChevronRight aria-hidden="true" />
            </button>
          ))}
        </div>}
    </dialog>
  );
}

export default function CsPrep({ area, today }) {
  const [data, setData] = useState(null);
  const [selection, select] = useState(null);
  const [error, setError] = useState("");
  const suggested = data && suggestedProblem(data.problems);
  function load() {
    setError("");
    request("").then(setData).catch(e => setError(e.message));
  }
  useEffect(load, []);

  function update(change) {
    setData(old => ({...old, problems: old.problems.map(p =>
      p.number === change.number ? {...p, ...change} : p)}));
  }

  function onAttempt({problem_number, day}, dayPractice, edit) {
    setData(old => {
      const problems = old.problems.map(problem => problem.number === problem_number ? {
        ...problem, completed: edit ? problem.completed : true,
        last_attempted: edit ? edit.last_attempted : (problem.last_attempted > day ? problem.last_attempted : day),
      } : problem);
      const practice = [...old.practice.filter(entry => entry.day !== day && entry.day !== edit?.previous_day), ...dayPractice];
      return {...old, problems, practice};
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
              <h2><Target aria-hidden="true" />Next NeetCode problem</h2>
              {suggested ? <p><strong>{suggested.title}</strong><span>{suggested.topic} · {suggested.difficulty}</span></p>
                : <p>All {data.problems.length} problems are complete.</p>}
            </div>
            {suggested && <button onClick={() => select({ topic: suggested.topic, initialProblem: suggested.number })}
              aria-haspopup="dialog">Open problem</button>}
          </section>
          <div className="cs-layout" style={{"--accent": area.color}}>
            <Roadmap problems={data.problems} select={topic => select({ topic })} quickLog={() => select({})} />
            <aside>
              <Progress problems={data.problems} />
              <Practice today={today} practice={data.practice} />
            </aside>
            {selection && <TopicPanel {...selection} {...{ today, update, onAttempt }}
              problems={data.problems} close={() => select(null)} />}
          </div>
        </>}
    </>
  );
}
