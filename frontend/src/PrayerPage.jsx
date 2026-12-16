import React, { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, ExternalLink, Grid3X3 } from "lucide-react";
import { Prayer, useDaily } from "./Daily";
import { heading, label, shift, weekLabel } from "./dates";
import { prayerNames } from "./prayerSchedule";
import { countCheckIns, prayerPeriod } from "./prayerHistory";
import "./prayerPage.css";

// Short Qur'an excerpts and Marmaduke Pickthall's public-domain 1930 translation.
// Each verse has links to its Arabic text and translation, and works offline.
const verses = [
  {
    surah: "Al-Ahzab", chapter: 33, verse: 41,
    arabic: "يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُواْ ٱذۡكُرُواْ ٱللَّهَ ذِكۡرٗا كَثِيرٗا",
    english: "O ye who believe! Remember Allah with much remembrance.",
  },
  {
    surah: "Al-Kawthar", chapter: 108, verse: 2,
    arabic: "فَصَلِّ لِرَبِّكَ وَٱنۡحَرۡ",
    english: "So pray unto thy Lord, and sacrifice.",
  },
  {
    surah: "Al-Fatihah", chapter: 1, verse: 1,
    arabic: "بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ",
    english: "In the name of Allah, the Beneficent, the Merciful.",
  },
];

function Reminder({ today }) {
  const { surah, chapter, verse, arabic, english } = verses[Date.parse(today) / 86400000 % verses.length];
  return (
    <section className="prayer-reminder">
      <h2><BookOpen aria-hidden="true" />Daily reminder</h2>
      <blockquote>
        <p dir="rtl" lang="ar">{arabic}</p>
        <p>{english}</p>
      </blockquote>
      <div>
        <a href={"https://quran.com/" + chapter + "/" + verse} target="_blank" rel="noreferrer">
          {surah} {chapter}:{verse} <ExternalLink aria-hidden="true" />
        </a>
        <a href={"https://corpus.quran.com/translation.jsp?chapter=" + chapter + "&verse=" + verse}
          target="_blank" rel="noreferrer">Translation by Marmaduke Pickthall</a>
      </div>
    </section>
  );
}

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const month = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const gridDate = new Intl.DateTimeFormat("en-US", {
  weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});
const earliest = "1900-01-01";

function CheckInGrid({ period, year, today, selected, select, records }) {
  const { days, offset } = period;
  const scroll = useRef(null);
  useEffect(() => {
    if (!year) return;
    const container = scroll.current;
    const target = container.querySelector('[aria-pressed="true"]');
    if (!target) return;
    const left = target.offsetLeft - container.scrollLeft;
    if (left < 34 || left + target.offsetWidth > container.clientWidth) {
      container.scrollLeft = target.offsetLeft - container.clientWidth / 2;
    }
  }, [selected, year]);

  function navigate(event, index) {
    const steps = year
      ? { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }
      : { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    const target = index + step;
    const button = scroll.current.querySelectorAll("button")[target];
    if (!button || button.disabled) return;
    select(days[target]);
    button.focus();
  }

  return (
    <div className="prayer-scroll" ref={scroll}>
      <div className={year ? "prayer-grid prayer-year" : "prayer-grid"} role="group"
        aria-label="Prayer check-ins by date" style={{ "--weeks": Math.ceil((offset + days.length) / 7) }}>
        {weekdays.map((name, i) => <span key={name} aria-hidden="true"
          style={year ? { gridRow: i + 2, gridColumn: 1 } : undefined}>{name}</span>)}
        {days.map((date, i) => {
          const column = Math.floor((i + offset) / 7) + 2;
          const row = (i + offset) % 7 + 2;
          const count = records[date]?.length ?? 0;
          const description = gridDate.format(new Date(date)) + " · " + (date > today ? "Upcoming" :
            count ? count + " of 5 checked" : "No check-ins logged");
          return <React.Fragment key={date}>
            {year && date.endsWith("-01") &&
              <span aria-hidden="true" style={{ gridRow: 1, gridColumn: column }}>{month.format(new Date(date))}</span>}
            <button aria-pressed={date === selected} disabled={date > today || date < earliest}
              tabIndex={date === selected ? 0 : -1} aria-label={description} title={description}
              data-prayers={count} onClick={() => select(date)} onKeyDown={event => navigate(event, i)}
              style={year ? { gridColumn: column, gridRow: row } : i === 0 ? { gridColumn: offset + 1 } : undefined}>
              {!year && <>{Number(date.slice(-2))}{count > 0 && <span>{count}/5</span>}</>}
            </button>
          </React.Fragment>;
        })}
      </div>
    </div>
  );
}

function History({ today, data, update, busy }) {
  const [scope, setScope] = useState("Year");
  const [selected, select] = useState(today);
  const [response, setResponse] = useState(null);
  const [retry, setRetry] = useState(0);
  const period = useMemo(() => prayerPeriod(scope, selected), [scope, selected]);
  const { start, end, days } = period;
  const range = "/api/prayer-history?start=" + start + "&end=" + end;

  useEffect(() => {
    if (!data) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]);
    async function load() {
      try {
        const result = await fetch(range, { signal });
        if (!result.ok) throw new Error();
        const records = await result.json();
        if (!controller.signal.aborted) setResponse({ range, data, records });
      } catch {
        if (!controller.signal.aborted) setResponse({ range, data, failed: true });
      }
    }
    load();
    return () => controller.abort();
  }, [range, data, retry]);

  const current = response?.range === range && data ? response : null;
  const records = current?.records;
  const saving = busy || current?.data !== data;
  const checks = records?.[selected] ?? [];
  const next = shift(end, 1);
  return (
    <section className="prayer-history">
      <div className="prayer-history-heading">
        <h2><Grid3X3 aria-hidden="true" />Check-in history</h2>
        <div className="filters" role="group" aria-label="History period">
          {["Week", "Month", "Year"].map(value => <button key={value}
            aria-pressed={scope === value} onClick={() => setScope(value)}>{value}</button>)}
        </div>
      </div>
      <div className="prayer-range">
        <div>
          <button aria-label={"Previous " + scope.toLowerCase()} disabled={start <= earliest}
            onClick={() => select(shift(start, -1))}><ChevronLeft /></button>
          <b aria-live="polite">{weekLabel(start, end)}</b>
          <button aria-label={"Next " + scope.toLowerCase()} disabled={next > today}
            onClick={() => select(next)}><ChevronRight /></button>
        </div>
        {records && <span role="status"><b>{countCheckIns(days, records)}</b> of {days.length * 5} prayers checked</span>}
      </div>
      {current?.failed ? <p role="alert">Check-in history is unavailable. <button onClick={() => {
        setResponse(null);
        setRetry(retry + 1);
      }}>Retry</button></p> : !records ? <p role="status">{data ? "Loading check-ins…" : "Waiting for the daily log…"}</p> : <>
        <CheckInGrid {...{ period, selected, select, records, today }} year={scope === "Year"} />
        <div className="prayer-legend">
          <span><i data-prayers="0" />No check-ins logged</span>
          <span>1 {[1, 2, 3, 4, 5].map(n => <i key={n} data-prayers={n} />)} 5 checked</span>
        </div>
        <div className="prayer-editor">
          <label>View date
            <input type="date" value={selected} min={earliest} max={today}
              onChange={event => {
                const field = event.target;
                if (field.value && field.validity.valid) select(field.value);
              }} />
          </label>
          {selected === today ? <p>Select a past day to edit its check-ins.</p> : <>
            <div role="group" aria-label={"Check-ins for " + label(selected)}>
              {prayerNames.map(name => <label key={name} className="prayer-line">
                <input type="checkbox" disabled={saving} checked={checks.includes(name)}
                  onChange={event => update(selected + "/prayers/" + name + "?done=" + event.target.checked)} />
                {name}
              </label>)}
            </div>
            <button onClick={() => select(today)}>Today</button>
          </>}
        </div>
      </>}
    </section>
  );
}

export default function PrayerPage({ area, today }) {
  const { data, update, busy, error } = useDaily(today);
  const Icon = area.icon;
  return (
    <div className="prayer-page" style={{ "--accent": area.color }}>
      <div className="prayer-title">
        <h1><Icon />{area.name}</h1>
        <time dateTime={today}>{heading(today)}</time>
      </div>
      <div className="prayer-top">
        <div className="daily">
          {error ? <section role="alert">Daily log unavailable. {error} <button onClick={() => update()}>Reload</button></section>
          : !data ? <section role="status">Loading prayers…</section>
          : <Prayer key={today} title="Today" {...{ data, update, today, busy }} />}
        </div>
        <Reminder today={today} />
      </div>
      <History {...{ today, data, update, busy }} />
    </div>
  );
}
