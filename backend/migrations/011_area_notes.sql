CREATE TABLE area_notes (
    area_id integer PRIMARY KEY REFERENCES areas(id),
    content text NOT NULL DEFAULT '' CHECK (length(content) <= 100000),
    updated_at timestamptz NOT NULL DEFAULT now()
);
