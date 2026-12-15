export async function eventRequest(method, suffix = "", body) {
  const response = await fetch("/api/calendar/events" + suffix, {
    method, headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const detail = Array.isArray(data?.detail) ? data.detail[0]?.msg : data?.detail;
    throw new Error(detail || "Calendar events are unavailable. Check FastAPI and the database migration.");
  }
  return data;
}
