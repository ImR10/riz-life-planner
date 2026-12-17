import React, { useEffect, useState } from "react";
import { Check, Flame, Dumbbell, MapPin, Salad, Plus, Trash2 } from "lucide-react";
import { Mosque } from "./AreaIcons";
import PrayerCountdown from "./PrayerCountdown";
import { label, weekday } from "./dates";
import { fetchPrayerSchedule, prayerNames as prayers, readPrayerLocation as readLocation } from "./prayerSchedule";

const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const macros = ["protein", "carbs", "fat"];

async function request(path, method = "GET", body) {
  const response = await fetch("/api/daily/" + path, {
    method, signal: AbortSignal.timeout(10000),
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = (await response.json().catch(() => ({}))).detail;
    throw new Error(typeof detail === "string" ? detail : "Check the entered values and the planner connection.");
  }
  if (response.status !== 204) return response.json();
}

// If the user changes tabs mid-save, the next view must read after the write.
let pendingWrite;

export function useDaily(today, onHistory) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function update(path, method = "PUT", body) {
    setBusy(true);
    setError("");
    try {
      if (path) {
        pendingWrite = request(path, method, body).finally(() => { pendingWrite = null; });
      }
      if (pendingWrite) await pendingWrite;
      const next = await request(today);
      setData(next);
      onHistory?.(next.history);
      return true;
    } catch (e) {
      setError(e.message);
      setData(null);
      onHistory?.(null);
      return false;
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { update(); }, [today]);
  return { data, update, busy, error };
}

export default function Daily({ today, fitness, onHistory }) {
  const { data, update, busy, error } = useDaily(today, onHistory);
  if (error) return <section role="alert">Daily log unavailable. {error} <button onClick={() => update()}>Reload</button></section>;
  if (!data) return <section role="status">Loading daily log…</section>;
  const props = { today, data, update, busy };
  return (
    <div className={fitness ? "split-page" : "daily"} aria-label="Daily log">
      {!fitness && <Prayer {...props} />}
      <Workout {...props} />
      <Nutrition {...props} />
    </div>
  );
}

export function Ring({ value, max, description, children }) {
  const fraction = max ? Math.min(1, value / max) : 0;
  return (
    <div className="prayer-ring" role="img" aria-label={description}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="50" />
        <circle cx="60" cy="60" r="50" pathLength="100" strokeDasharray="100"
          strokeDashoffset={100 * (1 - fraction)} style={{ opacity: fraction ? 1 : 0 }} />
      </svg>
      <div>{children}</div>
    </div>
  );
}

export function PrayerChecklist({ day, checks, update, busy, times }) {
  return <div className="prayer-checklist">{prayers.map((name, i) => {
    const checked = checks.includes(name);
    return <label key={name} className="prayer-line">
      <input type="checkbox" checked={checked} disabled={busy}
        onChange={() => update(day + "/prayers/" + name + "?done=" + !checked)} />
      {name}{times && <span>{times[i] || "—"}</span>}
    </label>;
  })}</div>;
}

function Streak({ count, workout = false, title }) {
  const unit = workout ? "workout" : "day";
  return (
    <span className="streak" role="img" aria-label={count + " " + unit + (count === 1 ? "" : "s") + " in a row"} title={title}>
      <Flame aria-hidden="true" />{count}
    </span>
  );
}

async function lookup(place, today, signal) {
  const data = await fetchPrayerSchedule(place, today, signal, true);
  return {
    day: today,
    timezone: data.timezone,
    instants: data.instants,
    times: data.times.map(time => {
      const [h, m] = time.split(":");
      return (Number(h) % 12 || 12) + ":" + m + (Number(h) >= 12 ? " PM" : " AM");
    }),
  };
}

const defaultCity = { city: "Acworth", state: "GA", country: "US" };

export function Prayer({ today, data, update, busy, title = "Prayer" }) {
  const [place, setPlace] = useState(readLocation);
  const [schedule, setSchedule] = useState(null);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);

  async function load(location, save, signal) {
    setPending(true);
    setMessage("");
    try {
      const result = await lookup(location, today, signal);
      if (signal.aborted) return;
      setSchedule(result);
      if (save) {
        setPlace(location);
        setEditing(false);
        try { localStorage.setItem("prayerLocation", JSON.stringify(location)); }
        catch { setMessage("Times loaded. Enable browser storage to remember this location."); }
      }
    } catch (e) {
      if (signal.reason?.name === "AbortError") return;
      setMessage(e.name === "TypeError" || signal.aborted ? "Planner connection failed. Check the server and retry." : e.message);
      setEditing(true);
    } finally {
      if (signal.reason?.name !== "AbortError") setPending(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    const saved = readLocation();
    const timer = setTimeout(() => controller.abort(new DOMException("Timed out", "TimeoutError")), 18000);
    if (saved) load(saved, false, controller.signal);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [today]);

  function locate(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const location = { city: form.get("city").trim(), country: form.get("country").trim() };
    if (form.get("state").trim()) location.state = form.get("state").trim();
    load(location, true, AbortSignal.timeout(18000));
  }

  const count = data.prayers.length;
  return (
    <section>
      <h2><Mosque />{title}<small>{label(today, false)}</small><Streak count={data.prayer_streak} title="Consecutive days with all five prayers checked." /></h2>
      <div className="prayer-body">
        {place && schedule?.instants?.length > 0 &&
          <PrayerCountdown key={JSON.stringify(place)} {...{ place, schedule }} />}
        <Ring value={count} max={5} description={count + " of 5 prayers checked"}><b>{count}</b> / 5</Ring>
        <PrayerChecklist day={today} checks={data.prayers} update={update} busy={busy} times={schedule?.times ?? []} />
      </div>
      <button className="location" disabled={pending} onClick={() => setEditing(!editing)} aria-expanded={editing}>
        <MapPin />{editing ? "Cancel" : place ? [place.city, place.state].filter(Boolean).join(", ") : "Set city for prayer times"}
      </button>
      {pending && <p role="status">Checking times with AlAdhan…</p>}
      {message && <p role="alert">{message}</p>}
      {editing && <form onSubmit={locate}>
        <p>Send this city to AlAdhan for today's times in that city's time zone. Saved in this browser.</p>
        {["city", "state", "country"].map(field =>
          <label key={field}>{field === "state" ? "State / region (optional)" : field}
            <input name={field} required={field !== "state"} pattern=".*\S.*" maxLength={80} defaultValue={(place ?? defaultCity)[field]} />
          </label>)}
        <button className="primary" disabled={pending}>Save location</button>
      </form>}
    </section>
  );
}

function Workout({ today, data, update, busy }) {
  const [editing, setEditing] = useState(false);
  const [plan, setPlan] = useState(data.split || Array(7).fill(""));
  const [error, setError] = useState("");
  const scheduled = data.split?.[weekday(today)];
  async function upload(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 4096) throw new Error();
      const lines = (await file.text()).replace(/\r/g, "").split("\n");
      if (lines.length === 8 && !lines[7]) lines.pop();
      if (lines.length !== 7 || lines.some(line => line.length > 120 || line.includes("\0"))) throw new Error();
      setPlan(lines.map(line => /^rest( day)?$/i.test(line.trim()) ? "" : line.trim()));
      setError("");
    } catch {
      setError("Choose a plain text file with seven lines, Sunday through Saturday, up to 120 characters each.");
    }
  }
  return (
    <section className="workout">
      <h2><Dumbbell />Workout<small>{label(today, false)}</small><Streak count={data.workout_streak} workout title="Consecutive workouts on your current split. Rest days are skipped." /></h2>
      <div className="target">
        <span>{data.workout ? "Completed today" : "Today’s focus"}</span>
        <b>{data.workout || scheduled || (data.split ? "Rest day" : "No split yet")}</b>
        <div className="split-strip">{days.map((day, i) =>
          <span key={day} aria-current={i === weekday(today) ? "date" : undefined}
            title={data.split?.[i] || (data.split ? "Rest" : "Unscheduled")}>
            {day.slice(0, 2)}<i className={data.split?.[i] ? "training" : ""} />
          </span>)}</div>
      </div>
      {(scheduled || data.workout) && <button className={data.workout ? "" : "primary"} disabled={busy}
        onClick={() => update(today + "/workout?done=" + !data.workout)}>
        <Check />{data.workout ? "Undo completion" : "Complete workout"}
      </button>}
      <button onClick={() => {setPlan(data.split || Array(7).fill("")); setError(""); setEditing(!editing);}}
        aria-expanded={editing}>{editing ? "Cancel" : data.split ? "Edit split" : "Set up weekly split"}</button>
      {editing && <form onSubmit={async e => {
        e.preventDefault();
        if (await update("settings/split", "PUT", { days: plan })) setEditing(false);
      }}>
        <label>Import split (.txt)
          <input type="file" accept=".txt,text/plain" onChange={upload} />
        </label>
        <p>Enter workouts or import seven lines from Sunday to Saturday. Use “Rest” in the file or leave fields blank for rest days.</p>
        {error && <p role="alert">{error}</p>}
        {days.map((day, i) => <label key={day}>{day}
          <input maxLength={120} placeholder="Rest" value={plan[i]}
            onChange={e => setPlan(plan.map((v, index) => index === i ? e.target.value : v))} />
        </label>)}
        <button className="primary" disabled={busy}>Save split</button>
      </form>}
    </section>
  );
}

function Nutrition({ today, data, update, busy }) {
  const [mode, setMode] = useState("");
  const sum = key => data.food.reduce((total, item) => total + Number(item[key]), 0);
  const calories = sum("calories");
  const target = data.calorie_target;
  const left = target - calories;
  const unit = !target ? "kcal logged" : left < 0 ? "kcal over" : "kcal left";
  const shown = target ? Math.abs(left) : calories;
  const grams = macros.map(name => ({ name, value: Number(sum(name).toFixed(1)) }));
  const macroScale = Math.max(100, Math.ceil(Math.max(...grams.map(({ value }) => value)) / 100) * 100);

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const saved = mode === "goal"
      ? await update("settings/calories?target=" + fields.target)
      : await update(today + "/food", "POST", fields);
    if (saved) setMode("");
  }

  return (
    <section className="nutrition">
      <h2><Salad />Nutrition<small>{label(today, false)}</small><Streak count={data.nutrition_streak} title="Consecutive days with food logged." /></h2>
      <div className="nutrition-body">
        <Ring value={calories} max={target} description={shown + " " + unit}>
          <b>{shown}</b>{unit}
        </Ring>
        <div className="macros">
          {grams.map(({ name, value }) => (
            <div className="macro-row" data-macro={name} key={name}>
              <span>{name}</span><b>{value} g</b>
              <span className="macro-track" aria-hidden="true">
                <span style={{ width: (100 * value / macroScale) + "%" }} />
              </span>
            </div>
          ))}
          <p className="macro-scale">0–{macroScale.toLocaleString("en-US")} g scale</p>
        </div>
      </div>
      {target && <p className="target-summary">{calories} of {target} kcal logged</p>}
      {!mode && <div className="food-actions">
        <button className="primary" onClick={() => setMode("food")}><Plus />Log food</button>
        <button onClick={() => setMode("goal")}>{target ? "Edit target" : "Set target"}</button>
      </div>}
      {mode && <form onSubmit={submit}>
        {mode === "goal" ? <label>Daily target (kcal)
          <input required name="target" type="number" min="1" max="1000000" defaultValue={target} />
        </label> : <>
          <label>Food or meal<input name="name" required pattern=".*\S.*" maxLength="120" /></label>
          <label>Calories (kcal)<input required name="calories" type="number" min="0" max="1000000" /></label>
          <div className="macro-inputs">{macros.map(key => <label key={key}>{key} (g)
            <input name={key} type="number" required step="0.1" min="0" max="100000" />
          </label>)}</div>
        </>}
        <div className="food-actions">
          <button className="primary" disabled={busy}>{mode === "goal" ? "Save target" : "Save food"}</button>
          <button type="button" onClick={() => setMode("")}>Cancel</button>
        </div>
      </form>}
      {data.food.length > 0 && <details>
        <summary>Food log ({data.food.length})</summary>
        {data.food.map(entry => <div className="food-entry" key={entry.id}>
          <span>{entry.name} · {entry.calories} kcal</span>
          <button aria-label={"Remove " + entry.name} disabled={busy} onClick={() => {
            if (window.confirm("Remove " + entry.name + " from today's log?")) update(today + "/food/" + entry.id, "DELETE");
          }}><Trash2 /></button>
        </div>)}
      </details>}
    </section>
  );
}
