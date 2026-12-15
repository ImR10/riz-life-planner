from datetime import timedelta

from fastapi import APIRouter, HTTPException
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator

from .db import connect
from .tasks import require_area

router = APIRouter(prefix="/api/calendar/events", tags=["calendar"])


class CalendarEvent(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=200)
    area_id: int = Field(gt=0, le=2147483647, strict=True)
    starts_at: AwareDatetime
    ends_at: AwareDatetime
    notes: str = Field(default="", max_length=5000)

    @model_validator(mode="after")
    def validate_times(self):
        if self.ends_at <= self.starts_at:
            raise ValueError("End must be after start.")
        return self


@router.get("")
def list_events(start: AwareDatetime, end: AwareDatetime):
    if not timedelta(0) < end - start <= timedelta(days=32):
        raise HTTPException(422, "Choose a calendar range of up to 32 days.")
    with connect() as db:
        return db.execute(
            """SELECT e.* FROM calendar_events e JOIN areas a ON a.id=e.area_id
               WHERE NOT a.archived AND e.starts_at < %s AND e.ends_at > %s
               ORDER BY e.starts_at, e.id""",
            (end, start),
        ).fetchall()


@router.post("", status_code=201)
def create_event(event: CalendarEvent):
    with connect() as db:
        require_area(db, event.area_id)
        return db.execute(
            """INSERT INTO calendar_events (area_id, title, starts_at, ends_at, notes)
               VALUES (%(area_id)s, %(title)s, %(starts_at)s, %(ends_at)s, %(notes)s) RETURNING *""",
            event.model_dump(),
        ).fetchone()


def require_active_event(db, event_id):
    if not db.execute(
        """SELECT e.id FROM calendar_events e JOIN areas a ON a.id=e.area_id
           WHERE e.id=%s AND NOT a.archived FOR UPDATE OF e FOR SHARE OF a""",
        (event_id,),
    ).fetchone():
        raise HTTPException(404, "Event missing or its area is archived.")


@router.put("/{event_id}")
def edit_event(event_id: int, event: CalendarEvent):
    with connect() as db:
        require_active_event(db, event_id)
        require_area(db, event.area_id)
        return db.execute(
            """UPDATE calendar_events SET area_id=%(area_id)s, title=%(title)s,
               starts_at=%(starts_at)s, ends_at=%(ends_at)s, notes=%(notes)s
               WHERE id=%(id)s RETURNING *""",
            dict(event.model_dump(), id=event_id),
        ).fetchone()


@router.delete("/{event_id}", status_code=204)
def delete_event(event_id: int):
    with connect() as db:
        require_active_event(db, event_id)
        db.execute("DELETE FROM calendar_events WHERE id=%s", (event_id,))
