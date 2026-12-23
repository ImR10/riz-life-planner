import { useState } from "react";
import { taskRequest } from "./taskApi";

export default function useTaskEditor({ onSave, onRemove }) {
  const [draft, setDraft] = useState(null);
  const [deletion, setDeletion] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function edit(task) {
    setError("");
    setDeletion(null);
    setDraft(task);
  }

  async function save(task) {
    const { id, ...body } = task;
    setBusy(true);
    setError("");
    try {
      const saved = await taskRequest(id ? "PUT" : "POST", id, body);
      onSave(saved, Boolean(draft));
      if (draft) edit(null);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(blocks) {
    setBusy(true);
    setError("");
    try {
      if (!blocks) {
        const { count } = await taskRequest("GET", draft.id, undefined, "/linked-blocks");
        if (count) {
          setDeletion(count);
          return;
        }
        if (!window.confirm('Permanently delete “' + draft.title + '”?')) return;
      }
      await taskRequest("DELETE", draft.id, undefined, blocks ? "?blocks=" + blocks : "");
      onRemove(draft.id);
      edit(null);
    } catch (problem) {
      if (problem.linkedBlocks) setDeletion(problem.linkedBlocks);
      else setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return {
    draft, edit, save, remove, busy, error, setError, deletion,
    cancelDeletion() { setDeletion(null); setError(""); },
  };
}
