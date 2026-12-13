CREATE TABLE areas (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    starter_key text UNIQUE,
    name varchar(80) NOT NULL CHECK (btrim(name) <> ''),
    color text NOT NULL CHECK (color ~ '^#[0-9a-fA-F]{6}$'),
    archived boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX area_names ON areas (lower(name));
