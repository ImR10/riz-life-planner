ALTER TABLE tasks ADD CONSTRAINT tasks_id_area_key UNIQUE (id, area_id);

ALTER TABLE calendar_events ADD COLUMN task_id integer;
ALTER TABLE calendar_events ADD CONSTRAINT calendar_events_task_area_fk
    FOREIGN KEY (task_id, area_id) REFERENCES tasks (id, area_id) ON UPDATE CASCADE;

CREATE INDEX calendar_events_task_id ON calendar_events (task_id) WHERE task_id IS NOT NULL;
