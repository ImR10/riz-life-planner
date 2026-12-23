import assert from "node:assert/strict";
import test from "node:test";
import { countCheckIns, prayerPeriod } from "../src/prayerHistory.js";

test("Sunday weeks count individual check-ins across New Year", () => {
  const { days, start, end } = prayerPeriod("Week", "2027-01-01");
  assert.equal(start, "2026-12-27");
  assert.equal(end, "2027-01-02");
  assert.equal(days.length, 7);
  const history = {
    "2026-12-26": ["Asr"],
    "2026-12-27": ["Fajr", "Dhuhr"],
    "2027-01-02": ["Maghrib"],
    "2027-01-03": ["Isha"],
  };
  assert.equal(countCheckIns(days, history), 3);
  assert.equal(countCheckIns(days, {}), 0);
});

test("history covers entire calendar months and years including leap days", () => {
  const feb = prayerPeriod("Month", "2024-02-07");
  assert.equal(feb.offset, 4);
  assert.equal(feb.days.length, 29);
  assert.equal(feb.end, "2024-02-29");
  assert.equal(prayerPeriod("Year", feb.end).days.length, 366);
  assert.equal(prayerPeriod("Year", "2025-03-09").days.length, 365);
});
