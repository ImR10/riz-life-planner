import assert from "node:assert/strict";
import test from "node:test";
import { calendarDateLabel, calendarWeekLabel } from "../src/dates.js";

test("calendar details use relative dates and add the year across calendar years", () => {
  const today = "2026-12-23";
  assert.equal(calendarDateLabel(today, today), "today (12/23)");
  assert.equal(calendarDateLabel("2026-12-24", today), "tmr (12/24)");
  assert.equal(calendarDateLabel("2026-12-25", today), "in 2 days (12/25)");
  assert.equal(calendarDateLabel("2027-01-07", today), "in 2 weeks (01/07/27)");
  assert.equal(calendarWeekLabel("2026-12-20", today), "this week (12/20–12/26)");
  assert.equal(calendarWeekLabel("2026-12-27", today), "next week (12/27–01/02/27)");
});
