import React, { useEffect, useMemo, useRef, useState } from "react";
import useScrollFade from "./useScrollFade";
import { BookOpen, ChevronLeft, ChevronRight, ExternalLink, Grid3X3 } from "lucide-react";
import { Prayer, PrayerChecklist, Ring, useDaily } from "./Daily";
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

function CheckInGrid({ period, scope, today, selected, select, editDay, records }) {
  const year = scope === "Year";
  const week = scope === "Week";
  const { days, offset } = period;
  const scroll = useRef(null);
  const scrollRef = useScrollFade(scroll);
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
    <div className="prayer-scroll" ref={scrollRef}>
      <div className={"prayer-grid prayer-" + scope.toLowerCase()} role="group"
        aria-label="Prayer check-ins by date" style={{ "--weeks": Math.ceil((offset + days.length) / 7) }}>
        {week && <div className="prayer-week-labels" aria-hidden="true">
          {prayerNames.map(name => <span key={name}>{name}</span>)}
        </div>}
        {!week && weekdays.map((name, i) => <span key={name} aria-hidden="true"
          style={year ? { gridRow: i + 2, gridColumn: 1 } : undefined}>{name}</span>)}
        {days.map((date, i) => {
          const column = Math.floor((i + offset) / 7) + 2;
          const row = (i + offset) % 7 + 2;
          const checks = records[date] ?? [];
          const count = checks.length;
          const description = gridDate.format(new Date(date)) + " · " + (date > today ? "Upcoming" :
            count ? count + " of 5 logged · " + prayerNames.filter(name => checks.includes(name)).join(", ") : "No check-ins logged");
          return <React.Fragment key={date}>
            {year && date.endsWith("-01") &&
              <span aria-hidden="true" style={{ gridRow: 1, gridColumn: column }}>{month.format(new Date(date))}</span>}
            <button aria-pressed={date === selected} disabled={date > today || date < earliest}
              tabIndex={date === selected ? 0 : -1} aria-label={description} title={description}
              data-prayers={week ? undefined : count} onClick={() => editDay(date)} onKeyDown={event => navigate(event, i)}
              style={year ? { gridColumn: column, gridRow: row }
                : !week && i === 0 ? { gridColumn: offset + 1 } : undefined}>
              {week ? <>
                <span className="prayer-week-day">{weekdays[i]} <b>{Number(date.slice(-2))}</b></span>
                <span className="prayer-segments" aria-hidden="true">
                  {prayerNames.map(name => <i key={name} data-logged={checks.includes(name) || undefined} />)}
                </span>
                <span className="prayer-week-count">{date <= today ? count + "/5" : "—"}</span>
              </> : !year && <>
                <span className="prayer-month-date">{Number(date.slice(-2))}</span>
                {date <= today && <span className="prayer-month-count">{count}/5</span>}
              </>}
            </button>
          </React.Fragment>;
        })}
      </div>
    </div>
  );
}

export default function PrayerPage({ area, today }) {
  const { data, update, busy, error } = useDaily(today);
  const [scope, setScope] = useState("Week");
  const [selected, select] = useState(today);
  const [editing, setEditing] = useState(false);
  const [response, setResponse] = useState(null);
  const [retry, setRetry] = useState(0);
  const tracker = useRef(null);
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
  const total = records ? countCheckIns(days, records) : 0;
  const showPast = editing && selected !== today;
  const Icon = area.icon;

  function editDay(day) {
    select(day);
    setEditing(day !== today);
    tracker.current?.focus();
  }

  function changePeriod(day) {
    setEditing(false);
    select(day);
  }

  return (
    <div className="prayer-page" style={{ "--accent": area.color }}>
      <div className="prayer-title">
        <h1><Icon />{area.name}</h1>
        <time dateTime={today}>{heading(today)}</time>
      </div>
      <div className="prayer-top">
        <div className="daily" ref={tracker} tabIndex={-1} aria-label="Prayer tracker" role="region">
          {error ? <section role="alert">Daily log unavailable. {error} <button onClick={() => update()}>Reload</button></section>
          : !data ? <section role="status">Loading prayers…</section>
          : showPast ? <section className="prayer-past">
            <h2><Icon />{label(selected)}<button onClick={() => editDay(today)}>Back to Today</button></h2>
            {!records ? <p role="status">Check-ins for this date are unavailable.</p> :
              <div className="prayer-body">
                <Ring value={checks.length} max={5} description={checks.length + " of 5 prayers logged"}>
                  <b>{checks.length}</b> / 5
                </Ring>
                <PrayerChecklist day={selected} checks={checks} update={update} busy={saving} />
              </div>}
          </section> : <Prayer key={today} title="Today" {...{ data, update, today, busy }} />}
        </div>
        <Reminder today={today} />
      </div>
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
              onClick={() => changePeriod(shift(start, -1))}><ChevronLeft /></button>
            <b aria-live="polite">{weekLabel(start, end)}</b>
            <button aria-label={"Next " + scope.toLowerCase()} disabled={next > today}
              onClick={() => changePeriod(next)}><ChevronRight /></button>
          </div>
          {scope !== "Week" && records && <span role="status"><b>{total}</b> of {days.length * 5} prayers logged</span>}
        </div>
        {current?.failed ? <p role="alert">Check-in history is unavailable. <button onClick={() => {
          setResponse(null);
          setRetry(retry + 1);
        }}>Retry</button></p> : !records ? <p role="status">{data ? "Loading check-ins…" : "Waiting for the daily log…"}</p> : <>
          <div className={scope === "Week" ? "prayer-week-report" : undefined}>
            <CheckInGrid {...{ period, scope, selected, select, editDay, records, today }} />
            {scope === "Week" && <div className="prayer-week-total">
              <Ring value={total} max={35} description={total + " of 35 prayers logged this week"}>
                <b>{total}</b> / 35
              </Ring>
              <span>Prayers logged this week</span>
            </div>}
          </div>
          {scope !== "Week" && <div className="prayer-legend">
            <span><i data-prayers="0" />No check-ins logged</span>
            <span>1 {[1, 2, 3, 4, 5].map(n => <i key={n} data-prayers={n} />)} 5 checked</span>
          </div>}
        </>}
      </section>
    </div>
  );
}
