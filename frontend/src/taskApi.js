export async function taskRequest(method, id, body) {
  const response = await fetch("/api/tasks" + (id ? "/" + id : ""), {
    method, headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
  });
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const detail = data?.detail;
    throw new Error(Array.isArray(detail) ? detail[0].msg :
      detail || "Tasks unavailable. Check FastAPI and the database migration.");
  }
  return data;
}
