import assert from "node:assert/strict";
import test from "node:test";
import { dragRange, pointerMinute, snapMinute, wallOffset } from "../src/calendarDragMath.js";

process.env.TZ = "America/New_York";
const day = "2026-12-15";
const hour = 60;

test("maps a pointer using the timeline origin, including when scrolled", () => {
  assert.equal(pointerMinute(140, -100, 1440), 240);
  assert.equal(pointerMinute(-110, -100, 1440), 0);
  assert.equal(pointerMinute(1345, -100, 1440), 1440);
});

test("snaps either side of a quarter-hour midpoint and keeps a late drop on its day", () => {
  assert.equal(snapMinute(9 * hour + 7.49), 9 * hour);
  assert.equal(snapMinute(9 * hour + 7.5), 9 * hour + 15);
  assert.equal(snapMinute(9 * hour + 15), 9 * hour + 15);
  const { start, end } = dragRange("task", {}, day, 1439);
  assert.equal(start.toISOString(), "2026-12-16T04:45:00.000Z");
  assert.equal(end.toISOString(), "2026-12-16T05:45:00.000Z");
});

test("moving by the overnight continuation preserves the grab offset and actual duration", () => {
  const item = { starts_at: "2026-12-15T23:30:00-05:00", ends_at: "2026-12-16T01:00:00-05:00" };
  const offset = wallOffset(item.starts_at, "2026-12-16", 15);
  assert.equal(offset, 45);
  const { start, end } = dragRange("move", item, "2026-12-17", 12, offset);
  assert.equal(start.toISOString(), "2026-12-17T04:30:00.000Z");
  assert.equal(end - start, 90 * 60_000);
});

test("resizing snaps the adjusted edge while enforcing a 15-minute minimum", () => {
  const item = { starts_at: "2026-12-15T10:02:00-05:00", ends_at: "2026-12-15T11:02:00-05:00" };
  const right = dragRange("end", item, day, 10 * hour + 9);
  assert.equal(right.start.getTime(), Date.parse(item.starts_at));
  assert.equal(right.end.toISOString(), "2026-12-15T15:30:00.000Z");
  const left = dragRange("start", item, day, 11 * hour);
  assert.equal(left.start.toISOString(), "2026-12-15T15:45:00.000Z");
  assert.equal(left.end.getTime(), Date.parse(item.ends_at));
});

test("resizing the end of an overnight event keeps the original start date", () => {
  const item = { starts_at: "2026-12-15T23:30:00-05:00", ends_at: "2026-12-16T01:00:00-05:00" };
  const { start, end } = dragRange("end", item, "2026-12-16", 82);
  assert.equal(start.getTime(), Date.parse(item.starts_at));
  assert.equal(end.toISOString(), "2026-12-16T06:15:00.000Z");
});

test("does not schedule nonexistent times during spring-forward and preserves the repeated-hour offset", () => {
  assert.equal(dragRange("task", {}, "2026-03-08", 2 * hour + 15), null);
  const item = { starts_at: "2026-11-01T01:30:00-05:00", ends_at: "2026-11-01T02:30:00-05:00" };
  const { start, end } = dragRange("move", item, "2026-11-01", hour + 45);
  assert.equal(start.toISOString(), "2026-11-01T06:45:00.000Z");
  assert.equal(end - start, 60 * 60_000);
});
