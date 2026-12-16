ALTER TABLE cs_attempts
    ADD COLUMN duration_seconds integer CHECK (duration_seconds BETWEEN 1 AND 86400),
    ADD COLUMN language text CHECK (language IN ('Java', 'Python')),
    ADD CONSTRAINT cs_attempts_one_duration CHECK (minutes IS NULL OR duration_seconds IS NULL);
