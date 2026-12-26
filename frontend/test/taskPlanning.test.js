import test from "node:test";
import assert from "node:assert/strict";
import { appearsToday, recentlyMissed, missedPlanLabel, rescheduleTask } from "../src/taskPlanning.js";
import { weeklyTaskDay } from "../src/dates.js";

test("unfinished missed plans appear for seven days across week and year boundaries", () => {
  const today = "2027-01-02";
  const task = { planned_day: "2026-12-26", completed: false };
  assert.equal(appearsToday(task, today), true);
  assert.equal(missedPlanLabel(task, today), "Due 1 week ago");
  assert.equal(appearsToday({ ...task, planned_day: "2026-12-25" }, today), false);
  assert.equal(appearsToday({ ...task, completed: true }, today), false);
  assert.equal(appearsToday({ ...task, planned_day: null }, today), false);
  assert.equal(appearsToday({ ...task, planned_day: "2027-01-03" }, today), false);
  assert.equal(appearsToday({ ...task, planned_day: today, completed: true }, today), true);
  assert.equal(recentlyMissed({ ...task, planned_day: today }, today), false);
  assert.equal(missedPlanLabel({ ...task, planned_day: "2027-01-01" }, today), "Due yesterday");
  assert.equal(missedPlanLabel({ ...task, planned_day: "2026-12-31" }, today), "Due 2 days ago");
});

test("rescheduling clears the deadline, moves once, and preserves other task fields", () => {
  const task = { id: 1, planned_day: "2026-12-25", week_start: "2026-12-20",
    due_date: "2026-12-26", completed: false, notes: "Keep", area_id: 3 };
  const moved = rescheduleTask(task, "2026-12-28");
  assert.equal(moved.due_date, null);
  assert.equal(moved.week_start, "2026-12-27");
  assert.equal(weeklyTaskDay(moved), "2026-12-28");
  assert.equal(moved.id, task.id);
  assert.equal(moved.notes, task.notes);
  assert.equal(moved.area_id, task.area_id);
  assert.equal(moved.completed, task.completed);
  assert.equal(task.due_date, "2026-12-26");
  assert.equal(rescheduleTask(task, task.planned_day), task);
});
