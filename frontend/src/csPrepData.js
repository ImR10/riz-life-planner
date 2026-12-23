import { shift, sunday } from "./dates.js";

// The lines show one route through the topics. They never gate access.
const rows = [
  ["Arrays and Hashing"],
  ["Two Pointers", "Stack"],
  ["Binary Search", "Sliding Window", "Linked List"],
  ["Trees"],
  ["Heap / Priority Queue", "Tries", "Backtracking"],
  ["Intervals", "Greedy", "Graphs", "1-D Dynamic Programming"],
  ["Advanced Graphs", "2-D Dynamic Programming", "Bit Manipulation"],
  ["Math & Geometry"],
];

// For each row, indices of connected nodes in the previous row.
const links = [
  [[]], [[0], [0]], [[0], [0], [0]], [[0, 2]], [[0], [0], [0]],
  [[0], [0], [2], [2]], [[2], [2, 3], [3]], [[1, 2]],
];

export const completedCount = items => items.filter(item => item.completed).length;

export function suggestedProblem(problems, today) {
  if (!problems.length) return null;
  const unfinished = problems.filter(problem => !problem.completed);
  const candidates = unfinished.length ? unfinished : problems;
  const day = Math.floor(Date.parse(today) / 86400000);
  return candidates[((day % candidates.length) + candidates.length) % candidates.length];
}

export function topicRows(problems) {
  const topics = new Map();
  for (const problem of problems) {
    if (!topics.has(problem.topic)) topics.set(problem.topic, []);
    topics.get(problem.topic).push(problem);
  }
  const grid = rows.map((row, y) => row.map((name, i) => {
    const items = topics.get(name) || [];
    topics.delete(name);
    return { name, items, parents: links[y][i] };
  }));
  // New catalog topics remain reachable even before they have a map position.
  for (const [name, items] of topics) grid.push([{ name, items, parents: [0] }]);
  return grid;
}

export function practiceWeeks(today, practice) {
  const counts = new Map(practice.map(entry => [entry.day, entry]));
  const start = shift(sunday(today), -19 * 7);
  return Array.from({ length: 20 }, (_, w) => Array.from({ length: 7 }, (_, d) => {
    const day = shift(start, w * 7 + d);
    return counts.get(day) ?? { day, count: 0, problem_count: 0 };
  }));
}

export function practiceTrend(today, practice, period) {
  const monthly = period === "month";
  const monthStart = day => day.slice(0, 7) + "-01";
  const counts = new Map();
  for (const { day, count } of practice) {
    if (day > today) continue;
    const start = monthly ? monthStart(day) : sunday(day);
    counts.set(start, (counts.get(start) ?? 0) + count);
  }

  if (monthly) {
    const currentMonth = new Date(monthStart(today));
    return Array.from({ length: 12 }, (_, i) => {
      const month = new Date(currentMonth);
      month.setUTCMonth(month.getUTCMonth() + i - 11);
      const start = month.toISOString().slice(0, 10);
      return { start, count: counts.get(start) ?? 0 };
    });
  }

  const currentWeek = sunday(today);
  return Array.from({ length: 20 }, (_, i) => {
    const start = shift(currentWeek, (i - 19) * 7);
    return { start, count: counts.get(start) ?? 0 };
  });
}

export function parseDuration(value) {
  const text = value.trim();
  if (!text) return null;
  let seconds;
  if (/^\d+$/.test(text)) {
    seconds = Number(text) * 60;
  } else if (/^\d+(?::[0-5]\d){1,2}$/.test(text)) {
    seconds = text.split(":").reduce((total, part) => total * 60 + Number(part), 0);
  } else {
    const parts = text.match(/^(?:(\d+)\s*h\s*)?(?:(\d+)\s*m\s*)?(?:(\d+)\s*s)?$/i);
    if (!parts || !parts.slice(1).some(Boolean)) return NaN;
    seconds = Number(parts[1] ?? 0) * 3600 + Number(parts[2] ?? 0) * 60 + Number(parts[3] ?? 0);
  }
  return seconds >= 1 && seconds <= 86400 ? seconds : NaN;
}

export function formatDuration({ duration_seconds, minutes }) {
  if (duration_seconds == null) return minutes == null ? null : minutes + " min";
  const units = [[Math.floor(duration_seconds / 3600), "h"],
    [Math.floor(duration_seconds / 60) % 60, "m"], [duration_seconds % 60, "s"]];
  return units.filter(([value]) => value).map(([value, unit]) => value + unit).join(" ");
}

const attemptWeekday = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" });
const attemptDate = new Intl.DateTimeFormat("en-US", {
  month: "2-digit", day: "2-digit", year: "2-digit", timeZone: "UTC",
});
export const shortAttemptDate = day => attemptDate.format(new Date(day));

function monthsBefore(today, count) {
  const date = new Date(today);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - count + 1, 0);
  date.setUTCDate(Math.min(day, date.getUTCDate()));
  return date.toISOString().slice(0, 10);
}

export function formatAttemptDate(day, today) {
  const date = shortAttemptDate(day);
  if (day >= today) return { date, relative: day === today ? "today" : "" };
  if (day === shift(today, -1)) return { date, relative: "yesterday" };

  const start = sunday(today);
  const previous = shift(start, -7);
  if (day >= previous) {
    const name = attemptWeekday.format(new Date(day));
    return { date, relative: day >= start ? name : "last " + name };
  }
  if (day > monthsBefore(today, 1)) {
    const weeks = (Date.parse(start) - Date.parse(sunday(day))) / (7 * 86400000);
    return { date, relative: Math.min(weeks, 4) + " weeks ago" };
  }
  if (day < monthsBefore(today, 3)) return { date, relative: "over 3 months ago" };
  const months = day === monthsBefore(today, 3) ? 3 : day <= monthsBefore(today, 2) ? 2 : 1;
  return { date, relative: months + (months === 1 ? " month ago" : " months ago") };
}
