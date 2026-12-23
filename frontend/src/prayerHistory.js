import { localDate, shift, sunday, weekday } from "./dates.js";

export function prayerPeriod(scope, day) {
  let start, end;
  if (scope === "Week") {
    start = sunday(day);
    end = shift(start, 6);
  } else if (scope === "Month") {
    start = day.slice(0, 8) + "01";
    const last = new Date(start + "T12:00:00");
    last.setMonth(last.getMonth() + 1, 0);
    end = localDate(last);
  } else {
    start = day.slice(0, 4) + "-01-01";
    end = day.slice(0, 4) + "-12-31";
  }

  const days = [];
  for (let date = start; date <= end; date = shift(date, 1)) days.push(date);
  return { start, end, days, offset: weekday(start) };
}

export function countCheckIns(days, history) {
  return days.reduce((sum, day) => sum + (history[day]?.length ?? 0), 0);
}
