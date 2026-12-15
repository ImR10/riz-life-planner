import React, { useState } from "react";
import { ChevronDown, Sparkles } from "lucide-react";
import { label, localDate, shift, sunday, weekLabel } from "./dates";

function rangeLabel(scope, today) {
  if (scope === "today") return label(today);
  if (scope === "week") return weekLabel(sunday(today));
  const first = today.slice(0, 8) + "01";
  const next = new Date(first + "T12:00:00");
  next.setMonth(next.getMonth() + 1);
  return weekLabel(first, shift(localDate(next), -1));
}

export default function Summary({ today }) {
  const [scope, setScope] = useState("today");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState(null);
  const key = today + "/" + scope;
  const current = reply?.key === key ? reply : null;

  async function generate(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setReply(null);
    try {
      const response = await fetch("/api/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope, today }),
        signal: AbortSignal.timeout(40000),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) {
        throw new Error(typeof data?.detail === "string" ? data.detail : "Summary unavailable. Try again.");
      }
      setReply({ key, data });
    } catch (error) {
      const message = error.name === "TimeoutError" ? "The summary took too long. Try again." :
        error.name === "TypeError" ? "Could not reach the planner backend. Try again." : error.message;
      setReply({ key, error: message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ai-summary" aria-labelledby="summary-title">
      <div className="summary-heading">
        <h2 id="summary-title"><Sparkles aria-hidden="true" />AI Summary</h2>
        <span className="summary-meta">{rangeLabel(scope, today)}</span>
      </div>
      <form onSubmit={generate}>
        <label>Scope
          <span className="summary-select">
            <select disabled={busy} value={scope} onChange={event => {
              setScope(event.target.value);
              setReply(null);
            }}>
              <option value="today">Today</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
            </select>
            <ChevronDown aria-hidden="true" />
          </span>
        </label>
        <button type="submit" className="primary" disabled={busy}>Generate Summary</button>
      </form>
      {current?.error && <p role="alert">{current.error}</p>}
      <div role="status">
        {busy && <p>Generating summary…</p>}
        {current?.data && (current.data.total ? <>
          <p className="summary-meta">
            {current.data.open} open · {current.data.completed} complete · Generated{" "}
            <time dateTime={current.data.generated_at}>{new Date(current.data.generated_at).toLocaleString()}</time>
          </p>
          <p>{current.data.summary}</p>
          {current.data.suggestion && <p><b>Suggestion</b> · {current.data.suggestion}</p>}
        </> : <p>No tasks match this range. Choose another scope or add a task.</p>)}
      </div>
    </section>
  );
}
