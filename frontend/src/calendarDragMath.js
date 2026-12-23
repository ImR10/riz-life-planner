import { localDate, shift } from "./dates.js";

export const dayMinutes = 24 * 60;
const quarter = 15;
const minuteMs = 60_000;

export function wallMinute(date) {
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
}

export function pointerMinute(x, left, width) {
  return Math.min(dayMinutes, Math.max(0, (x - left) / width * dayMinutes));
}

export function snapMinute(minute) {
  return Math.round(minute / quarter) * quarter;
}

export function wallOffset(instant, day, minute) {
  const date = new Date(instant);
  const days = (Date.parse(day) - Date.parse(localDate(date))) / 86_400_000;
  return days * dayMinutes + minute - wallMinute(date);
}

function instantAt(day, minute, original) {
  const date = shift(day, Math.floor(minute / dayMinutes));
  const clock = ((minute % dayMinutes) + dayMinutes) % dayMinutes;
  const hour = String(Math.floor(clock / 60)).padStart(2, "0");
  const mins = String(clock % 60).padStart(2, "0");
  const instant = new Date(date + "T" + hour + ":" + mins);
  const matches = value => localDate(value) === date && wallMinute(value) === clock;
  if (!matches(instant)) return null;
  if (original) {
    // In a repeated fall-back hour, prefer the original edge's offset when it fits.
    const other = new Date(instant.getTime() + (original.getTimezoneOffset() - instant.getTimezoneOffset()) * minuteMs);
    if (matches(other)) return other;
  }
  return instant;
}

export function dragRange(operation, item, day, minute, offset = 0) {
  const target = snapMinute(minute - offset);
  if (operation === "task") {
    const start = instantAt(day, Math.min(dayMinutes - quarter, target));
    return start && { start, end: new Date(start.getTime() + 60 * minuteMs) };
  }

  const start = new Date(item.starts_at);
  const end = new Date(item.ends_at);
  if (operation === "move") {
    const next = instantAt(day, target, start);
    return next && { start: next, end: new Date(next.getTime() + (end - start)) };
  }

  const resizeStart = operation === "start";
  const step = resizeStart ? -quarter : quarter;
  // Find the nearest legal snapped edge without moving the opposite edge.
  for (let edge = Math.max(0, Math.min(dayMinutes, target)); edge >= 0 && edge <= dayMinutes; edge += step) {
    const next = instantAt(day, edge, resizeStart ? start : end);
    if (!next) continue;
    const length = resizeStart ? end - next : next - start;
    if (length >= quarter * minuteMs) return resizeStart ? { start: next, end } : { start, end: next };
  }
  return null;
}
