export async function taskRequest(method, id, body, suffix = "") {
  const response = await fetch("/api/tasks" + (id ? "/" + id : "") + suffix, {
    method, headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
  });
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const detail = data?.detail;
    const message = Array.isArray(detail) ? detail[0]?.msg :
      typeof detail === "string" ? detail : detail?.message;
    const error = new Error(message || "Tasks unavailable. Check FastAPI and the database migration.");
    if (response.status === 409 && Number.isInteger(detail?.linked_blocks)) {
      error.linkedBlocks = detail.linked_blocks;
    }
    throw error;
  }
  return data;
}
