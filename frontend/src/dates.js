// Use local calendar dates throughout, including across daylight saving changes.
function localDate(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")].join("-");
}
const parse = day => new Date(day + "T12:00:00");
function shift(day, n) {
  const date = parse(day);
  date.setDate(date.getDate() + n);
  return localDate(date);
}
const weekday = day => parse(day).getDay();
const sunday = day => shift(day, -weekday(day));
// The weekly overview gives a task one position, preferring its planned day.
export const weeklyTaskDay = task => task.planned_day || task.due_date;
const label = (day, showYear = true) => parse(day).toLocaleDateString("en-US", {
  weekday: "short", month: "short", day: "numeric", year: showYear ? "numeric" : undefined,
});

const relativeDate = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
const dayDistance = (day, today) => (Date.parse(day) - Date.parse(today)) / 86400000;
function relativeDay(day, today) {
  const days = dayDistance(day, today);
  return Math.abs(days) <= 7
    ? relativeDate.format(days, "day")
    : label(day, day.slice(0, 4) !== today.slice(0, 4));
}

function shortCalendarDate(day, today) {
  const [year, month, date] = day.split("-");
  return `${month}/${date}${year === today.slice(0, 4) ? "" : "/" + year.slice(-2)}`;
}

function calendarDateLabel(day, today) {
  const days = dayDistance(day, today);
  const relative = days === 1 ? "tmr" : Math.abs(days) < 7 ? relativeDate.format(days, "day")
    : relativeDate.format(dayDistance(sunday(day), sunday(today)) / 7, "week");
  return `${relative} (${shortCalendarDate(day, today)})`;
}

function calendarWeekLabel(start, today) {
  const relative = relativeDate.format(dayDistance(start, sunday(today)) / 7, "week");
  return `${relative} (${shortCalendarDate(start, today)}–${shortCalendarDate(shift(start, 6), today)})`;
}

const weekFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric",
});
const weekLabel = (start, end = shift(start, 6)) => weekFormat.formatRange(parse(start), parse(end));
const heading = day => parse(day).toLocaleDateString("en-US", {
  weekday: "long", month: "long", day: "numeric", year: "numeric",
});

export { localDate, shift, weekday, sunday, label, relativeDay, weekLabel, heading, calendarDateLabel, calendarWeekLabel };
