import React, { useState } from "react";

export async function request(path, body) {
  let response;
  try {
    response = await fetch("/api/areas" + path, {
      method: body ? (path ? "PATCH" : "POST") : "GET",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error("Cannot reach the server. Check your connection and retry.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(typeof data?.detail === "string" ? data.detail :
      "Could not load or save areas. Check FastAPI and PostgreSQL.");
  }
  return data;
}

function Editor({ area, onSave }) {
  const [editing, setEditing] = useState(!area);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(change, form) {
    setBusy(true);
    setError("");
    try {
      const saved = await request(area ? "/" + area.id : "", change);
      form?.reset();
      setEditing(!area);
      onSave(saved);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = form.elements.namedItem("areaName").value.trim();
    if (!name) return setError("Enter an area name. Spaces alone aren't enough.");
    save({ name, color: form.elements.color.value }, form);
  }

  return (
    <div className="editor">
      {editing ? (
        <form onSubmit={submit}>
          <input name="areaName" aria-label="Area name" placeholder="Area name"
            maxLength={80} defaultValue={area?.name} disabled={busy} />
          <input name="color" aria-label="Area color" type="color"
            defaultValue={area?.color ?? "#138469"} disabled={busy} />
          <button disabled={busy} className="primary">{area ? "Save" : "Create area"}</button>
          {area && <button type="button" disabled={busy} onClick={() => {
            setEditing(false);
            setError("");
          }}>Cancel</button>}
        </form>
      ) : (
        <div className="row">
          <i style={{ background: area.color }} />
          {area.archived ? <b>{area.name}</b> : <a href={"#" + area.slug}>{area.name}</a>}
          {!area.archived && <button disabled={busy} onClick={() => setEditing(true)}>Edit</button>}
          <button disabled={busy} onClick={() => save({ archived: !area.archived })}>
            {area.archived ? "Restore" : "Archive"}
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export default function Manager({ areas, onSave }) {
  return (
    <section className="manager">
      <h1>Manage areas</h1>
      <Editor onSave={onSave} />
      {[false, true].map(archived => {
        const rows = areas.filter(area => area.archived === archived);
        return (
          <div key={String(archived)}>
            <h2>{archived ? "Archived" : "Active"} ({rows.length})</h2>
            {!rows.length && <p>{archived ? "No archived areas." : "Create or restore an area to add a tab."}</p>}
            {rows.map(area => <Editor key={area.id} area={area} onSave={onSave} />)}
          </div>
        );
      })}
    </section>
  );
}
