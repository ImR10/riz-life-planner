from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from .db import connect

router = APIRouter(prefix="/api/areas", tags=["notes"])


class Notes(BaseModel):
    model_config = ConfigDict(extra="forbid")
    content: str = Field(max_length=100000)


def active_area(db, area_id):
    if not db.execute("SELECT id FROM areas WHERE id=%s AND NOT archived FOR SHARE",
                      (area_id,)).fetchone():
        raise HTTPException(404, "Area unavailable. Restore it before editing notes.")


@router.get("/{area_id}/notes")
def read_notes(area_id: int):
    with connect() as db:
        active_area(db, area_id)
        return db.execute("SELECT content, updated_at FROM area_notes WHERE area_id=%s",
                          (area_id,)).fetchone() or {"content": "", "updated_at": None}


@router.put("/{area_id}/notes")
def save_notes(area_id: int, notes: Notes):
    with connect() as db:
        active_area(db, area_id)
        return db.execute(
            """INSERT INTO area_notes (area_id,content) VALUES (%s,%s)
               ON CONFLICT (area_id) DO UPDATE SET content=EXCLUDED.content, updated_at=now()
               RETURNING content, updated_at""", (area_id, notes.content)
        ).fetchone()
