import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { House, Moon, Sun, Layers } from "lucide-react";
import { areas } from "./areas";
import Manager, { request } from "./Manager";
import Home from "./Home";
import "@fontsource-variable/inter";
import "./style.css";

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
  return (
    <small role="status" className={status} title="Backend connection">
      {status}
    </small>
  );
}

function App() {
  const [route, setPage] = useState(currentPage);
  const [dark, setDark] = useState(
    () => localStorage.getItem("theme") === "dark",
  );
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
    icon: areas[a.starter_key]?.icon ?? Layers,
  }));
  const active = all.filter(a => !a.archived);
  const pages = { home: { name: "Home", icon: House },
    ...Object.fromEntries(active.map(a => [a.slug, a])) };
  const page = Object.hasOwn(pages, route) ? route : "home";
  const { name, icon: Icon, color } = pages[page];
  useEffect(() => {
    document.querySelector("nav [aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [page, rows, route]);
  return (
    <>
      <header>
        <div className="bar">
          <strong>
            <svg width="31" height="31" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="9" fill="#138469" />
              <path fill="white" d="M5 23 13 8h5l-8 15zm8 0 8-15h5l-8 15z" />
              <circle cx="24" cy="21" r="2.6" fill="#abefc4" />
            </svg>
            Riz Planner
          </strong>
          <nav>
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
          <Connection />
          <button
            aria-label={"Use " + (dark ? "light" : "dark") + " theme"}
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        </div>
      </header>
      <main>
        <div className="tools">
          <a href={route === "manage" ? "#home" : "#manage"}>
            {route === "manage" ? "Back to Home" : "Manage areas"}
          </a>
        </div>
        {error ? <section role="alert">{error} <button onClick={load}>Retry</button></section>
        : !rows ? <section role="status">Loading areas…</section>
        : route === "manage" ? <Manager areas={all} onSave={saved} />
        : page === "home" ? (
          <Home active={active} />
        ) : (
          <section className="placeholder" style={{ "--accent": color }}>
            <Icon />
            <h1>{name}</h1>
            <p>This area is planned for a future phase.</p>
            <a href="#home">Back to Home</a>
          </section>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
