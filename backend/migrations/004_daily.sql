CREATE TABLE daily_settings (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    split text[] CHECK (cardinality(split) = 7),
    calorie_target integer CHECK (calorie_target > 0)
);
INSERT INTO daily_settings DEFAULT VALUES;

CREATE TABLE prayer_checks (
    day date NOT NULL,
    prayer text NOT NULL CHECK (prayer IN ('Fajr','Dhuhr','Asr','Maghrib','Isha')),
    PRIMARY KEY (day, prayer)
);

CREATE TABLE workout_log (
    day date PRIMARY KEY,
    workout text NOT NULL CHECK (btrim(workout) <> '')
);

CREATE TABLE food_log (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    day date NOT NULL,
    name text NOT NULL CHECK (btrim(name) <> ''),
    calories integer NOT NULL CHECK (calories >= 0),
    protein numeric NOT NULL CHECK (protein >= 0),
    carbs numeric NOT NULL CHECK (carbs >= 0),
    fat numeric NOT NULL CHECK (fat >= 0)
);
CREATE INDEX food_log_day ON food_log(day);
