ALTER TABLE tasks DROP CONSTRAINT tasks_week_start_check;

-- Keep the actual planned date, including Sundays at the end of old weeks.
-- Backlog tasks stay with the six overlapping days of their old week.
UPDATE tasks
SET week_start = coalesce(planned_day, week_start)
    - extract(dow FROM coalesce(planned_day, week_start))::integer;

ALTER TABLE tasks ADD CONSTRAINT tasks_week_start_check
    CHECK (extract(dow FROM week_start) = 0);
