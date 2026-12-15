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
const label = (day, showYear = true) => parse(day).toLocaleDateString("en-US", {
  weekday: "short", month: "short", day: "numeric", year: showYear ? "numeric" : undefined,
});

const weekFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric",
});
const weekLabel = (start, end = shift(start, 6)) => weekFormat.formatRange(parse(start), parse(end));
const heading = day => parse(day).toLocaleDateString("en-US", {
  weekday: "long", month: "long", day: "numeric", year: "numeric",
});

export { localDate, shift, weekday, sunday, label, weekLabel, heading };
