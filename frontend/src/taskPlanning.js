import { relativeDay, shift, sunday } from "./dates.js";

export function recentlyMissed(task, today) {
  return !task.completed && Boolean(task.planned_day)
    && task.planned_day < today && task.planned_day >= shift(today, -7);
}

export function appearsToday(task, today) {
  return task.planned_day === today || recentlyMissed(task, today);
}

export function missedPlanLabel(task, today) {
  return "Due " + (task.planned_day === shift(today, -7)
    ? "1 week ago" : relativeDay(task.planned_day, today));
}

export function rescheduleTask(task, day) {
  if (task.planned_day === day) return task;
  return { ...task, planned_day: day, week_start: sunday(day), due_date: null };
}
