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
