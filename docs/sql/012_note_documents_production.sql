-- Review the Production read-only inspection and Preview test results first.
-- Run the entire file as the Production database owner in one SQL Editor execution.
BEGIN;
SET LOCAL search_path = public;
SELECT pg_advisory_xact_lock(724310);

DO $$
BEGIN
    IF current_database() <> 'riz_planner_prod' THEN
        RAISE EXCEPTION 'Wrong database. Expected riz_planner_prod.';
    END IF;
    IF to_regclass('public.areas') IS NULL
       OR to_regclass('public.area_notes') IS NULL
       OR to_regclass('public.schema_migrations') IS NULL THEN
        RAISE EXCEPTION 'Required existing planner tables are missing. Stop and inspect.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.schema_migrations WHERE version='011_area_notes.sql') THEN
        RAISE EXCEPTION 'Migration 011 is not recorded. Stop and inspect.';
    END IF;
    IF to_regclass('public.note_documents') IS NOT NULL
       OR EXISTS (SELECT 1 FROM public.schema_migrations WHERE version='012_note_documents.sql') THEN
        RAISE EXCEPTION 'Migration 012 is already present or partially recorded. Stop and inspect.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='riz_planner_runtime') THEN
        RAISE EXCEPTION 'Expected runtime role is missing.';
    END IF;
END $$;

CREATE TABLE note_documents (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    area_id integer NOT NULL REFERENCES areas(id),
    title varchar(200) NOT NULL CHECK (btrim(title) <> ''),
    body jsonb NOT NULL DEFAULT '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb,
    revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
    legacy_area_id integer UNIQUE REFERENCES areas(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX note_documents_area_updated ON note_documents (area_id, updated_at DESC);

-- Preserve every original character, including line endings, as literal text.
INSERT INTO note_documents (area_id,title,body,legacy_area_id,created_at,updated_at)
SELECT n.area_id, a.name || ' notes',
       jsonb_build_object('type','doc','content',jsonb_build_array(
           jsonb_build_object('type','paragraph','content',jsonb_build_array(
               jsonb_build_object('type','text','text',n.content))))),
       n.area_id,n.updated_at,n.updated_at
FROM area_notes n JOIN areas a ON a.id=n.area_id
WHERE n.content <> ''
ON CONFLICT (legacy_area_id) DO NOTHING;

GRANT SELECT, INSERT, UPDATE ON public.note_documents TO riz_planner_runtime;
GRANT USAGE, SELECT ON SEQUENCE public.note_documents_id_seq TO riz_planner_runtime;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.area_notes n
        LEFT JOIN public.note_documents d ON d.legacy_area_id=n.area_id
        WHERE n.content <> ''
          AND (d.id IS NULL OR (d.body #>> '{content,0,content,0,text}') IS DISTINCT FROM n.content)
    ) THEN
        RAISE EXCEPTION 'Legacy note verification failed. Roll back and inspect.';
    END IF;
    IF NOT has_table_privilege('riz_planner_runtime','public.note_documents','SELECT')
       OR NOT has_table_privilege('riz_planner_runtime','public.note_documents','INSERT')
       OR NOT has_table_privilege('riz_planner_runtime','public.note_documents','UPDATE')
       OR NOT has_sequence_privilege('riz_planner_runtime','public.note_documents_id_seq','USAGE') THEN
        RAISE EXCEPTION 'Runtime permission verification failed.';
    END IF;
END $$;

INSERT INTO public.schema_migrations(version) VALUES ('012_note_documents.sql');
COMMIT;

-- Metadata and counts only. No note contents are returned.
SELECT to_regclass('public.note_documents') IS NOT NULL AS table_exists,
       EXISTS (SELECT 1 FROM public.schema_migrations
               WHERE version='012_note_documents.sql') AS migration_recorded,
       has_table_privilege('riz_planner_runtime','public.note_documents','SELECT') AS can_read,
       has_table_privilege('riz_planner_runtime','public.note_documents','INSERT') AS can_create,
       has_table_privilege('riz_planner_runtime','public.note_documents','UPDATE') AS can_edit;

SELECT count(*) AS original_nonempty_notes,
       count(d.id) AS imported_notes,
       count(*) FILTER (WHERE d.body #>> '{content,0,content,0,text}' = n.content) AS exact_matches
FROM public.area_notes n
LEFT JOIN public.note_documents d ON d.legacy_area_id=n.area_id
WHERE n.content <> '';
