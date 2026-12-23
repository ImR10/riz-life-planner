import assert from "node:assert/strict";
import test from "node:test";
import { completedCount, formatAttemptDate, formatDuration, parseDuration, practiceTrend, practiceWeeks, suggestedProblem, topicRows } from "../src/csPrepData.js";

test("topic and overall completion use the saved status", () => {
  const problems = [
    {topic: "Arrays and Hashing", completed: false, last_attempted: "2026-12-10"},
    {topic: "Arrays and Hashing", completed: true, last_attempted: null},
    {topic: "Stack", completed: true},
  ];
  const [first] = topicRows(problems).flat();
  assert.equal(first.items.length, 2);
  assert.equal(completedCount(first.items), 1);
  assert.equal(completedCount(problems), 2);
});

test("the Sunday-start practice grid keeps distinct problem counts separate from total attempts", () => {
  const weeks = practiceWeeks("2026-12-15", [
    {day: "2026-12-12", count: 1, problem_count: 1},
    {day: "2026-12-13", count: 3, problem_count: 1},
  ]);
  assert.deepEqual(weeks.at(-2)[6], {day: "2026-12-12", count: 1, problem_count: 1});
  assert.deepEqual(weeks.at(-1)[0], {day: "2026-12-13", count: 3, problem_count: 1});
  assert.deepEqual(weeks.at(-1)[1], {day: "2026-12-14", count: 0, problem_count: 0});
});

test("practice trends group attempts by Sunday or calendar month across a year boundary", () => {
  const today = "2027-01-03";
  const practice = [
    {day: "2026-12-27", count: 2},
    {day: "2026-12-31", count: 1},
    {day: "2027-01-02", count: 4},
    {day: today, count: 3},
    {day: "2027-01-04", count: 10},
  ];
  const weekly = practiceTrend(today, practice, "week");
  const monthly = practiceTrend(today, practice, "month");
  assert.equal(weekly.length, 20);
  assert.equal(monthly.length, 12);
  assert.deepEqual(weekly.slice(-3), [
    {start: "2026-12-20", count: 0}, {start: "2026-12-27", count: 7}, {start: today, count: 3},
  ]);
  assert.deepEqual(monthly.slice(-3), [
    {start: "2026-11-01", count: 0}, {start: "2026-12-01", count: 3}, {start: "2027-01-01", count: 7},
  ]);
});

test("attempt durations retain seconds and support sessions over an hour", () => {
  assert.equal(parseDuration("1m 29s"), 89);
  assert.equal(parseDuration("1h 12m 04s"), 4324);
  assert.equal(parseDuration(""), null);
  assert.equal(parseDuration("75"), 4500);
  assert.equal(parseDuration("1:29"), 89);
  assert.equal(parseDuration("1:12:04"), 4324);
  assert.ok(Number.isNaN(parseDuration("12:60")));
  assert.ok(Number.isNaN(parseDuration("25h")));
  assert.equal(formatDuration({duration_seconds: 4324}), "1h 12m 4s");
  assert.equal(formatDuration({minutes: 9}), "9 min");
  assert.equal(formatDuration({}), null);
});

test("daily suggestions rotate and prefer unfinished problems", () => {
  const done = { number: 1, completed: true };
  const first = { number: 2, completed: false };
  const second = { number: 3, completed: false };
  const catalog = [done, first, second];
  const today = suggestedProblem(catalog, "2026-12-16");
  assert.ok(today === first || today === second);
  assert.equal(suggestedProblem(catalog, "2026-12-16"), today);
  assert.notEqual(suggestedProblem(catalog, "2026-12-17"), today);
  assert.equal(suggestedProblem([done], "2026-12-16"), done);
  assert.equal(suggestedProblem([], "2026-12-16"), null);
});

test("attempt dates use short dates and Sunday-based relative weeks", () => {
  const today = "2026-12-16";
  const examples = {
    "2026-12-16": "today",
    "2026-12-15": "yesterday",
    "2026-12-14": "Monday",
    "2026-12-12": "last Saturday",
    "2026-12-07": "last Monday",
    "2026-12-04": "2 weeks ago",
    "2026-11-27": "3 weeks ago",
    "2026-11-20": "4 weeks ago",
    "2026-11-16": "1 month ago",
    "2026-10-16": "2 months ago",
    "2026-09-16": "3 months ago",
    "2026-09-15": "over 3 months ago",
  };
  for (const [day, relative] of Object.entries(examples)) {
    assert.equal(formatAttemptDate(day, today).relative, relative);
  }
  assert.equal(formatAttemptDate("2026-10-16", today).date, "10/16/26");
  assert.equal(formatAttemptDate("2026-02-03", today).date, "02/03/26");
  assert.equal(formatAttemptDate("2026-12-12", "2026-12-13").relative, "yesterday");
  assert.equal(formatAttemptDate("2026-02-28", "2026-03-31").relative, "1 month ago");
});
