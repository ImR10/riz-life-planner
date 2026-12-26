import test from "node:test";
import assert from "node:assert/strict";
import { weeklyTaskDay } from "../src/dates.js";

test("a planned task has one weekly position even with a separate stored deadline", () => {
  const task = { planned_day: "2026-12-23", due_date: "2026-12-23" };
  const moved = { ...task, planned_day: "2026-12-25" };
  const days = ["2026-12-23", "2026-12-24", "2026-12-25"];
  assert.equal(weeklyTaskDay(task), "2026-12-23");
  assert.deepEqual(days.filter(day => weeklyTaskDay(moved) === day), ["2026-12-25"]);
  assert.equal(moved.due_date, task.due_date);
});

test("backlog deadlines appear until a planned day is assigned, including across weeks", () => {
  assert.equal(weeklyTaskDay({ planned_day: null, due_date: "2026-12-26" }), "2026-12-26");
  assert.equal(weeklyTaskDay({ planned_day: "2026-12-28", due_date: "2026-12-26" }), "2026-12-28");
  assert.equal(weeklyTaskDay({ planned_day: null, due_date: null }), null);
});
