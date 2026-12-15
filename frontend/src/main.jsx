import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Contrast, House, Snowflake, Sun, Layers, Settings2 } from "lucide-react";
import { areas } from "./areas";
import { SSRL } from "./AreaIcons";
import profile from "./assets/profile.png";
import Manager, { request } from "./Manager";
import Home from "./Home";
import "@fontsource-variable/inter";
import "./style.css";
import "./overview.css";
import "./daily.css";

function currentPage() {
  return location.hash.slice(1) || "home";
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
  const pages = { home: { name: "Home", icon: House },
    ...Object.fromEntries(active.map(a => [a.slug, a])) };
  const page = Object.hasOwn(pages, route) ? route : "home";

  useEffect(() => {
    document.querySelector("nav [aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [page, rows, route]);
  return (
    <>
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
          <nav aria-label="Planner areas">
            {Object.entries(pages).map(([id, { name, icon: TabIcon, color }]) => (
              <a
                key={id}
                style={{ "--accent": color }}
                href={"#" + id}
                aria-current={route !== "manage" && page === id ? "page" : undefined}
              >
                <TabIcon />
                <span>{name}</span>
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main>
        {error ? <section role="alert">{error} <button onClick={load}>Retry</button></section>
        : !rows ? <section role="status">Loading areas…</section>
        : route === "manage" ? <Manager areas={all} onSave={saved} />
        : <Home active={active} area={page === "home" ? null : pages[page]} winter={winter} />}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
