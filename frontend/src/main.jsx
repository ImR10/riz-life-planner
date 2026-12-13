import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { House, Moon, Sun } from "lucide-react";
import { areas } from "./areas";
import Home from "./Home";
import "@fontsource-variable/inter";
import "./style.css";

const pages = { home: { name: "Home", icon: House }, ...areas };
function currentPage() {
  const id = location.hash.slice(1);
  return Object.hasOwn(pages, id) ? id : "home";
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
  const [page, setPage] = useState(currentPage);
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
  const { name, icon: Icon } = pages[page];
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
            {Object.entries(pages).map(([id, { name, icon: TabIcon }]) => (
              <a
                key={id}
                className={id}
                href={"#" + id}
                aria-current={page === id ? "page" : undefined}
              >
                <TabIcon />
                {name}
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
        {page === "home" ? (
          <Home />
        ) : (
          <section className={"placeholder " + page}>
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
