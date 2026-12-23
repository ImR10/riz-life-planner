import { shift } from "./dates";

export const prayerNames = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

export function readPrayerLocation() {
  try { return JSON.parse(localStorage.getItem("prayerLocation")); }
  catch { return null; }
}

export async function fetchPrayerSchedule(place, day, signal, includeInstants = false) {
  const response = await fetch("/api/prayer-times/" + day + (includeInstants ? "?include_instants=true" : ""), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(place), signal,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail :
    "Check the city and country and confirm the planner backend is running.");
  return data;
}

const cache = new Map();

export function cachedPrayerSchedule(place, day) {
  const key = JSON.stringify([place.city, place.state, place.country, day]);
  const saved = cache.get(key);
  if (saved && saved.expires > Date.now()) return saved.request;
  if (cache.size >= 80) cache.delete(cache.keys().next().value);
  const record = {
    expires: Date.now() + 6 * 60 * 60 * 1000,
    request: fetchPrayerSchedule(place, day, AbortSignal.timeout(18000), true),
  };
  cache.set(key, record);
  record.request.catch(() => { if (cache.get(key) === record) cache.delete(key); });
  return record.request;
}

export function dateInZone(instant, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(instant);
  const value = type => parts.find(part => part.type === type).value;
  return value("year") + "-" + value("month") + "-" + value("day");
}

export async function prayerWeek(place, week) {
  const days = Array.from({ length: 7 }, (_, index) => shift(week, index));
  const results = await Promise.allSettled(days.map(day => cachedPrayerSchedule(place, day)));
  const timezone = results.find(result => result.status === "fulfilled")?.value.timezone;
  if (timezone) {
    const start = new Date(week + "T00:00");
    // Include the previous five minutes for a marker spanning the week boundary.
    const firstSourceDay = dateInZone(new Date(start.getTime() - 5 * 60000), timezone);
    const lastSourceDay = dateInZone(new Date(new Date(shift(week, 7) + "T00:00").getTime() - 1), timezone);
    const extra = [-2, -1, 7, 8].map(offset => shift(week, offset))
      .filter(day => day >= firstSourceDay && day <= lastSourceDay);
    results.push(...await Promise.allSettled(extra.map(day => cachedPrayerSchedule(place, day))));
  }
  return {
    partial: results.some(result => result.status === "rejected"),
    markers: results.flatMap(result => result.status === "fulfilled"
      ? result.value.instants.map((starts_at, i) => ({
        id: starts_at + prayerNames[i],
        title: prayerNames[i],
        starts_at,
        ends_at: new Date(Date.parse(starts_at) + 5 * 60000).toISOString(),
      })) : []),
  };
}
