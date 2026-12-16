import assert from "node:assert/strict";
import test from "node:test";
import { completedCount, formatDuration, parseDuration, practiceWeeks, topicRows } from "../src/csPrepData.js";

test("topic and overall completion use manual status independently of attempts", () => {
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

test("the practice grid starts each week on Sunday and keeps repeated attempts on the same day", () => {
  const weeks = practiceWeeks("2026-12-15", [
    {day: "2026-12-12", count: 1},
    {day: "2026-12-13", count: 3},
  ]);
  assert.deepEqual(weeks.at(-2)[6], {day: "2026-12-12", count: 1});
  assert.deepEqual(weeks.at(-1)[0], {day: "2026-12-13", count: 3});
  assert.deepEqual(weeks.at(-1)[1], {day: "2026-12-14", count: 0});
});

test("attempt durations retain seconds and support sessions over an hour", () => {
  assert.equal(parseDuration("1m 29s"), 89);
  assert.equal(parseDuration("1h 12m 04s"), 4324);
  assert.equal(parseDuration(""), null);
  assert.ok(Number.isNaN(parseDuration("75")));
  assert.ok(Number.isNaN(parseDuration("25h")));
  assert.equal(formatDuration({duration_seconds: 4324}), "1h 12m 4s");
  assert.equal(formatDuration({minutes: 9}), "9 min");
  assert.equal(formatDuration({}), null);
});
