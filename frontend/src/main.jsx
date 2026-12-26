import React, { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Contrast, Snowflake, Sun, Layers, Settings2, ListChecks, Route, MessageSquare } from "lucide-react";
import { localDate } from "./dates";
import { areas } from "./areas";
import { SSRL } from "./AreaIcons";
import AreaNav from "./AreaNav";
import profile from "./assets/profile.png";
import Manager, { request } from "./Manager";
import Home from "./Home";
import AreaBanner from "./AreaBanner";
import HomeViews, { homeViews } from "./HomeViews";
import "@fontsource-variable/inter";
import "./style.css";
import "./overview.css";
import "./daily.css";
import "./calendar.css";
import CsPrep from "./CsPrep";
import PrayerPage from "./PrayerPage";

const AreaNotes = lazy(() => import("./AreaNotes"));

const studyViews = [
  ["cs", "Tasks", ListChecks],
  ["cs/neetcode", "NeetCode 150", Route],
  ["cs/interview", "Interview Prep", MessageSquare],
];

function StudyViews({ current }) {
  return (
    <nav className="home-views study-views" aria-label="CS Stuff views">
      {studyViews.map(([id, name, Icon]) => (
        <a key={id} href={"#" + id} aria-current={current === id ? "page" : undefined}>
          <Icon aria-hidden="true" />{name}
        </a>
      ))}
    </nav>
  );
}

function currentPage() {
  return location.hash.slice(1) || "home";
}

const snowflakes = Array.from({ length: 42 }, (_, i) => {
  const soft = i >= 36;
  const clusterOffset = i % 12 - 3;
  const clustered = !soft && clusterOffset >= 0 && clusterOffset < 3;
  // Nearby flakes share a path so each loose group stays together as it falls.
  const path = clustered ? i - clusterOffset : i;
  const far = !soft && path % 2 === 0;
  const fallTime = (soft ? 40 : far ? 26 : 17) + (path * 7 % 6);
  const swayTime = (soft ? 8 : far ? 5.5 : 4.5) + (path * 3 % 7) / 2;
  const left = (path * 37 % 101) + "%";
  const style = {
    left: clustered ? "calc(" + left + " + " + [0, 9, 17][clusterOffset] + "px)" : left,
    "--flake-offset-y": clustered ? [0, -12, -4][clusterOffset] + "px" : undefined,
    "--flake-size": (soft ? 14 + i * 3 % 13 : (far ? 1.5 : 2.5) + (i * 3 % 5) / 3) + "px",
    "--flake-drift": (soft ? 12 : far ? 10 : 18) + "px",
    "--flake-sway": (soft ? 6 : far ? 5 : 8) + "px",
    "--flake-fall-time": fallTime + "s",
    "--flake-fall-delay": -(path * 23 % 89 / 89) * fallTime + "s",
    "--flake-sway-time": swayTime + "s",
    "--flake-sway-delay": -(path * 13 % 67 / 67) * swayTime * 2 + "s",
  };
  return { soft, style };
});

function Snowfall() {
  return <div className="winter-snowfall" aria-hidden="true">
    {snowflakes.map(({ soft, style }, i) => <span key={i} className={soft ? "snowfall-soft" : undefined} style={style} />)}
  </div>;
}

function Connection() {
  const [status, setStatus] = useState("Checking");
  useEffect(() => {
    async function check() {
      try {
        const response = await fetch("/api/health", {
          signal: AbortSignal.timeout(4000),
        });
        const ok = response.ok && (await response.json()).status === "ok";
        setStatus(ok ? "Connected" : "Offline");
      } catch {
        setStatus("Offline");
      }
    }
    check();
    const timer = setInterval(check, 15000);
    return () => clearInterval(timer);
  }, []);
  return status === "Offline" && <small role="status" className="Offline">Offline</small>;
}

function App() {
  const [route, setPage] = useState(currentPage);
  const [today, setToday] = useState(() => localDate(new Date()));
  useEffect(() => {
    let timer;
    function syncDay() {
      clearTimeout(timer);
      const now = new Date();
      setToday(localDate(now));
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      timer = setTimeout(syncDay, midnight.getTime() - now.getTime());
    }
    syncDay();
    window.addEventListener("focus", syncDay);
    window.addEventListener("pageshow", syncDay);
    document.addEventListener("visibilitychange", syncDay);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", syncDay);
      window.removeEventListener("pageshow", syncDay);
      document.removeEventListener("visibilitychange", syncDay);
    };
  }, []);
  const [dark, setDark] = useState(
    () => localStorage.getItem("theme") === "dark",
  );
  const [winter, setWinter] = useState(() => localStorage.getItem("appearance") === "winter");
  useEffect(() => {
    function navigate() {
      setPage(currentPage());
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("theme", document.documentElement.dataset.theme);
  }, [dark]);
  useEffect(() => {
    const appearance = winter ? "winter" : "regular";
    document.documentElement.dataset.appearance = appearance;
    localStorage.setItem("appearance", appearance);
  }, [winter]);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  function load() {
    setError("");
    request("?include_archived=true").then(setRows).catch(e => setError(e.message));
  }
  useEffect(load, []);
  function saved(row) {
    setRows(old => old.some(a => a.id === row.id)
      ? old.map(a => a.id === row.id ? row : a) : [...old, row]);
  }
  const all = (rows ?? []).map(a => ({
    ...a, slug: a.starter_key ?? "area-" + a.id,
    icon: a.name.toUpperCase() === "SSRL" ? SSRL : areas[a.starter_key]?.icon ?? Layers,
  }));
  const active = all.filter(a => !a.archived);
  const studyView = route === "cs/tasks" ? "cs" : studyViews.find(([id]) => id === route)?.[0];
  const rivetView = route === "rivet/notes";
  const area = active.find(a => a.slug === (rivetView ? "rivet" : studyView ? "cs" : route));
  const page = area?.slug ?? "home";
  const homeView = Object.hasOwn(homeViews, route) ? route : "home";
  const View = area ? Home : homeViews[homeView].View;

  useEffect(() => {
    document.querySelector("header nav [aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [page, rows, route]);
  return (
    <>
      {winter && <Snowfall />}
      <header>
        <div className="bar">
          <strong>
            <img className="profile" src={profile} alt="" />
            Riz Planner
          </strong>
          <Connection />
          <a className="manage-link" href={route === "manage" ? "#home" : "#manage"}
            aria-label={route === "manage" ? "Back to Home" : "Manage areas"}>
            <Settings2 /><span>{route === "manage" ? "Back to Home" : "Manage areas"}</span>
          </a>
          <button
            aria-label="Dark mode"
            aria-pressed={dark}
            title={dark ? "Switch to light mode" : "Switch to dark mode"}
            onClick={() => setDark(!dark)}
          >
            <Contrast aria-hidden="true" />
          </button>
          <button
            aria-label="Winter theme"
            aria-pressed={winter}
            title={winter ? "Switch to Regular" : "Switch to Winter"}
            onClick={() => setWinter(!winter)}
          >
            {winter ? <Snowflake aria-hidden="true" /> : <Sun aria-hidden="true" />}
          </button>
          <AreaNav areas={all} current={route === "manage" ? null : page} />
        </div>
      </header>
      <main>
        {error ? <section role="alert">{error} <button onClick={load}>Retry</button></section>
        : !rows ? <section role="status">Loading areas…</section>
        : route === "manage" ? <Manager areas={all} onSave={saved} />
        : area?.starter_key === "prayer" ? <PrayerPage key={today} area={area} today={today} winter={winter} />
        : area?.starter_key === "rivet" ? <>
          <nav className="home-views" aria-label="Rivet views">
            <a href="#rivet" aria-current={!rivetView ? "page" : undefined}>Dashboard</a>
            <a href="#rivet/notes" aria-current={rivetView ? "page" : undefined}>Notes</a>
          </nav>
          {rivetView ? <Suspense fallback={<section role="status">Opening notes…</section>}><AreaNotes {...{ area, today, winter }} /></Suspense> : <Home {...{ active, area, winter, today }} />}
        </>
        : area?.starter_key === "cs" ? (
          <>
            <StudyViews current={studyView} />
            {(studyView === "cs/neetcode" || studyView === "cs/interview") && <AreaBanner {...{ area, today, winter }} />}
            {studyView === "cs/neetcode" ? <CsPrep area={area} today={today} />
              : studyView === "cs/interview" ? <section className="cs-interview">
                <h1>Interview Prep</h1>
                <p>Interview practice isn’t set up yet.</p>
              </section>
              : <Home active={active} area={area} winter={winter} today={today} />}
          </>
        )
        : <>
          {!area && <HomeViews current={homeView} />}
          <View active={active} area={area} winter={winter} today={today} />
        </>}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
