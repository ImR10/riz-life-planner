CREATE TABLE tasks (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    area_id integer NOT NULL REFERENCES areas(id),
    title varchar(200) NOT NULL CHECK (btrim(title) <> ''),
    week_start date NOT NULL CHECK (extract(isodow FROM week_start) = 1),
    planned_day date CHECK (planned_day BETWEEN week_start AND week_start + 6),
    due_date date,
    notes text NOT NULL DEFAULT '',
    completed boolean NOT NULL DEFAULT false
);
CREATE INDEX tasks_area_week ON tasks (area_id, week_start);
