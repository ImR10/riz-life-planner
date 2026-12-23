CREATE TABLE calendar_events (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    area_id integer NOT NULL REFERENCES areas(id),
    title varchar(200) NOT NULL CHECK (btrim(title) <> ''),
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
    notes text NOT NULL DEFAULT ''
);
CREATE INDEX calendar_events_starts_at ON calendar_events (starts_at);
