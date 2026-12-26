import React, { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { ArrowLeft, Plus, Search, FileText, Bold, Italic, Link, List, ListOrdered, Heading1, Heading2 } from "lucide-react";
import AreaBanner from "./AreaBanner";
import "./notes.css";

const empty = { type: "doc", content: [{ type: "paragraph" }] };
function textOf(node) {
  return (node.text || "") + (node.content || []).map(textOf).join(" ");
}
async function request(area, suffix = "", method = "GET", body) {
  const response = await fetch("/api/areas/" + area + "/documents" + suffix, {
    method, headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(response.status === 409 ? "This note was updated elsewhere."
      : typeof data?.detail === "string" ? data.detail : "Could not save or load notes. Please retry.");
    error.conflict = response.status === 409;
    throw error;
  }
  return data;
}
const commands = [
  { name: "Paragraph", icon: FileText, run: chain => chain.setParagraph() },
  { name: "Heading 1", icon: Heading1, run: chain => chain.toggleHeading({ level: 1 }) },
  { name: "Heading 2", icon: Heading2, run: chain => chain.toggleHeading({ level: 2 }) },
  { name: "Bullet list", icon: List, run: chain => chain.toggleBulletList() },
  { name: "Numbered list", icon: ListOrdered, run: chain => chain.toggleOrderedList() },
];

function DocumentEditor({ document: note, area, back, changed }) {
  const key = "riz-note-draft:" + area.id + ":" + note.id;
  const recovered = useRef(null);
  if (!recovered.current) {
    try { recovered.current = JSON.parse(localStorage.getItem(key)); } catch { /* Storage may be unavailable. */ }
    recovered.current ||= { title: note.title, body: note.body, revision: note.revision };
  }
  const initial = recovered.current;
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [revision, setRevision] = useState(note.revision);
  const [dirty, setDirty] = useState(JSON.stringify(initial.body) !== JSON.stringify(note.body) || initial.title !== note.title);
  const [status, setStatus] = useState(dirty ? "Recovered unsaved draft" : "Saved");
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(dirty && initial.revision !== note.revision);
  const [slash, setSlash] = useState(null);
  const [choice, setChoice] = useState(0);
  const [retry, setRetry] = useState(0);
  const [linkOpen, setLinkOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [storageError, setStorageError] = useState(false);
  const saving = useRef(false);
  const latest = useRef(null);
  const slashRef = useRef(null);
  const saveRef = useRef(null);
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: { openOnClick: false } })],
    content: initial.body,
    editorProps: {
      attributes: { class: "document-prose", role: "textbox", "aria-multiline": "true", "aria-label": "Note content" },
      handleKeyDown(view, event) {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
          event.preventDefault(); saveRef.current?.(); return true;
        }
        const menu = slashRef.current;
        if (!menu) return false;
        if (event.key === "Escape") { setSlash(null); return true; }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          setChoice(i => (i + (event.key === "ArrowDown" ? 1 : -1) + menu.items.length) % menu.items.length);
          return true;
        }
        if (event.key === "Enter") { event.preventDefault(); menu.pick(); return true; }
        return false;
      },
    },
    onUpdate({ editor: instance }) {
      setBody(instance.getJSON()); setDirty(true); setError("");
      const { $from } = instance.state.selection;
      const prefix = $from.parent.textBetween(0, $from.parentOffset, "", "");
      const match = prefix.match(/^\/([a-z0-9 ]*)$/i);
      setSlash(match ? { query: match[1], from: $from.start(), to: $from.pos } : null);
      setChoice(0);
    },
    onSelectionUpdate({ editor: instance }) {
      const { $from } = instance.state.selection;
      if (!/^\/([a-z0-9 ]*)$/i.test($from.parent.textBetween(0, $from.parentOffset, "", ""))) setSlash(null);
    },
  });
  useEditorState({ editor, selector: ({ editor: e }) => e ? e.state.selection.from + ":" + e.state.doc.content.size + ":" + JSON.stringify(e.getAttributes("heading")) + ":" + e.isActive("bold") + ":" + e.isActive("italic") : "" });
  latest.current = { title, body, revision, dirty };
  async function save() {
    const snapshot = latest.current;
    if (saving.current || !snapshot.dirty || conflict) return false;
    if (!snapshot.title.trim()) { setError("Give your note a title."); return false; }
    saving.current = true; setStatus("Saving…"); setError("");
    try {
      const saved = await request(area.id, "/" + note.id, "PUT", {
        title: snapshot.title, body: snapshot.body, revision: snapshot.revision,
      });
      setRevision(saved.revision);
      latest.current.revision = saved.revision;
      changed(saved);
      const unchanged = latest.current.title === snapshot.title && latest.current.body === snapshot.body;
      if (unchanged) {
        setDirty(false); latest.current.dirty = false;
        setStatus("Saved");
        try { localStorage.removeItem(key); } catch { /* The server copy is saved. */ }
      } else { setStatus("Unsaved changes"); setRetry(i => i + 1); }
      return unchanged;
    } catch (e) {
      setConflict(Boolean(e.conflict)); setError(e.message); setStatus("Save failed");
      return false;
    } finally { saving.current = false; }
  }
  saveRef.current = save;
  useEffect(() => {
    const shortcut = event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveRef.current?.();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    setStatus(conflict ? "Draft needs review" : "Unsaved changes");
    try { localStorage.setItem(key, JSON.stringify({ title, body, revision })); setStorageError(false); }
    catch { setStorageError(true); }
    if (conflict) return;
    const timer = setTimeout(save, 1000);
    return () => clearTimeout(timer);
  }, [title, body, dirty, revision, retry, conflict]);
  useEffect(() => {
    if (!dirty) return;
    const warn = e => { e.preventDefault(); e.returnValue = ""; };
    const guard = e => {
      if (e.target.closest("a[href^='#']") && !window.confirm("Leave this note? Unsaved writing will remain in this browser when recovery storage is available.")) {
        e.preventDefault(); e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", guard, true);
    return () => { window.removeEventListener("beforeunload", warn); document.removeEventListener("click", guard, true); };
  }, [dirty]);
  const matches = commands.filter(c => c.name.toLowerCase().includes(slash?.query.toLowerCase() || ""));
  function pick(command) {
    if (!command || !slash) return;
    command.run(editor.chain().focus().deleteRange({ from: slash.from, to: slash.to })).run();
    setSlash(null);
  }
  slashRef.current = slash && matches.length ? { items: matches, pick: () => pick(matches[choice % matches.length]) } : null;
  async function leave() {
    if (!latest.current.dirty || await save() || window.confirm("Leave with unsaved changes? Your local recovery draft will be kept if browser storage is available.")) back();
  }
  async function keepCopy() {
    try {
      const copy = await request(area.id, "", "POST", { title: (title.trim() || "Untitled") + " (recovered)", body });
      localStorage.removeItem(key);
      changed(copy); back();
    } catch (e) { setError(e.message); }
  }
  return <div className="document-workspace">
    <div className="document-topbar">
      <button onClick={leave}><ArrowLeft />Notes</button>
      <span role="status">{status}</span>
      <button onClick={save} disabled={!dirty || conflict}>Save</button>
    </div>
    {error && <div className="document-message" role="alert">{error} {!conflict && <button onClick={save}>Retry</button>}</div>}
    {storageError && <p role="alert">Browser recovery storage is unavailable. Keep this page open until saving succeeds.</p>}
    {conflict && <div className="document-message">
      Your writing is preserved here. <button onClick={keepCopy}>Save draft as a separate note</button>
      <button onClick={async () => {
        if (!window.confirm("Replace the editor with the latest saved version? Save a separate copy first to keep this draft.")) return;
        try {
          const saved = await request(area.id, "/" + note.id);
          setTitle(saved.title); setBody(saved.body); setRevision(saved.revision);
          editor.commands.setContent(saved.body, { emitUpdate: false });
          setDirty(false); setConflict(false); setError(""); setStatus("Saved");
          localStorage.removeItem(key);
        } catch(e) { setError(e.message); }
      }}>Load saved version</button>
    </div>}
    <div className="document-sheet">
      <input className="document-title" aria-label="Note title" autoFocus={note.title === "Untitled"} maxLength={200} value={title}
        onChange={e => { setTitle(e.target.value); setDirty(true); }} placeholder="Untitled" />
      <div className="document-toolbar" role="toolbar" aria-label="Text formatting">
        {commands.map(({ name, icon: Icon, run }) => <button key={name} aria-label={name} title={name}
          onMouseDown={e => e.preventDefault()} onClick={() => run(editor.chain().focus()).run()}><Icon /></button>)}
        <span className="toolbar-divider" />
        <button aria-label="Bold" title="Bold (Ctrl/Cmd+B)" aria-pressed={editor?.isActive("bold")} onMouseDown={e => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleBold().run()}><Bold /></button>
        <button aria-label="Italic" title="Italic (Ctrl/Cmd+I)" aria-pressed={editor?.isActive("italic")} onMouseDown={e => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleItalic().run()}><Italic /></button>
        <button aria-label="Insert or edit link" onMouseDown={e => e.preventDefault()} onClick={() => {
          setUrl(editor.getAttributes("link").href || ""); setLinkOpen(!linkOpen);
        }}><Link /></button>
      </div>
      {linkOpen && <form className="document-link" onSubmit={e => {
        e.preventDefault();
        if (url && !/^(https?:\/\/|mailto:)/i.test(url)) { setError("Use an https://, http://, or mailto: link."); return; }
        const chain = editor.chain().focus().extendMarkRange("link");
        (url ? chain.setLink({ href: url }) : chain.unsetLink()).run();
        setLinkOpen(false); setError("");
      }}><input aria-label="Link URL" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://" />
        <button>Apply</button><button type="button" onClick={() => setLinkOpen(false)}>Cancel</button></form>}
      <EditorContent editor={editor} />
      {slash && <div className="slash-menu" role="listbox" aria-label="Insert block">
        {matches.length ? matches.map((command, i) => <button key={command.name} role="option"
          aria-selected={i === choice % matches.length} onMouseDown={e => e.preventDefault()} onClick={() => pick(command)}>{command.name}</button>) : <p>No matching blocks</p>}
      </div>}
    </div>
  </div>;
}

export default function AreaNotes({ area, today, winter }) {
  const [documents, setDocuments] = useState(null);
  const [opened, setOpened] = useState(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    request(area.id).then(data => { if (active) setDocuments(data); }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [area.id, retry]);
  function changed(saved) {
    setDocuments(old => [saved, ...(old || []).filter(d => d.id !== saved.id)]);
  }
  async function create() {
    setBusy(true); setError("");
    try { const note = await request(area.id, "", "POST", { title: "Untitled", body: empty }); changed(note); setOpened(note); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function open(note) {
    setBusy(true); setError("");
    try { setOpened(await request(area.id, "/" + note.id)); }
    catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }
  if (opened) return <DocumentEditor key={opened.id} document={opened} area={area} changed={changed} back={() => setOpened(null)} />;
  const filtered = documents?.filter(d => (d.title + " " + textOf(d.body)).toLowerCase().includes(query.toLowerCase()));
  return <>
    <AreaBanner {...{ area, today, winter }} />
    <section className="notes-library">
      <div className="notes-library-heading"><div><h1>Notes</h1><p>Meeting notes, ideas, and work in progress.</p></div>
        <button className="primary" disabled={busy || !documents} onClick={create}><Plus />New note</button></div>
      <label className="notes-search"><Search /><input aria-label="Search notes" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search your notes" /></label>
      {error && <p role="alert">{error} <button onClick={() => setRetry(i => i + 1)}>Retry</button></p>}
      {!documents ? <p role="status">{error ? "Notes could not be loaded." : "Loading notes…"}</p>
        : !filtered.length ? <div className="notes-empty"><FileText /><h2>{query ? "No matching notes" : "A place to think things through"}</h2><p>{query ? "Try a different title or phrase." : "Create your first note for a meeting, an idea, or your next project."}</p></div>
        : <div className="notes-list">{filtered.map(note => <button className="note-entry" key={note.id} disabled={busy} onClick={() => open(note)}>
          <FileText /><span><b>{note.title}</b><small>{textOf(note.body).slice(0, 130) || "Empty note"}</small></span>
          <time dateTime={note.updated_at}>{new Date(note.updated_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</time>
        </button>)}</div>}
    </section>
  </>;
}
