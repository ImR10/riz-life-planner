from datetime import timedelta

from fastapi import APIRouter, HTTPException
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator

from .db import connect
from .tasks import require_area, require_task

router = APIRouter(prefix="/api/calendar/events", tags=["calendar"])


class CalendarEvent(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=200)
    area_id: int = Field(gt=0, le=2147483647, strict=True)
    starts_at: AwareDatetime
    ends_at: AwareDatetime
    notes: str = Field(default="", max_length=5000)
    task_id: int | None = Field(default=None, gt=0, le=2147483647, strict=True)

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
        if event.task_id is None:
            require_area(db, event.area_id)
        else:
            task = require_task(db, event.task_id)
            if task["completed"]:
                raise HTTPException(422, "Reopen this task before scheduling another block.")
            if task["area_id"] != event.area_id:
                raise HTTPException(422, "Schedule the block on the task's current area layer.")
        return db.execute(
            """INSERT INTO calendar_events (area_id, title, starts_at, ends_at, notes, task_id)
               VALUES (%(area_id)s, %(title)s, %(starts_at)s, %(ends_at)s, %(notes)s, %(task_id)s)
               RETURNING *""",
            event.model_dump(),
        ).fetchone()


def require_active_event(db, event_id):
    row = db.execute(
        """SELECT e.id, e.area_id, e.task_id FROM calendar_events e JOIN areas a ON a.id=e.area_id
           WHERE e.id=%s AND NOT a.archived FOR UPDATE OF e FOR SHARE OF a""",
        (event_id,),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Event missing or its area is archived.")
    return row


@router.put("/{event_id}")
def edit_event(event_id: int, event: CalendarEvent):
    with connect() as db:
        existing = require_active_event(db, event_id)
        if "task_id" in event.model_fields_set and event.task_id != existing["task_id"]:
            raise HTTPException(422, "An event's task link cannot be changed here.")
        if existing["task_id"] is None:
            require_area(db, event.area_id)
        elif event.area_id != existing["area_id"]:
            raise HTTPException(422, "A linked block uses the task's area layer.")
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
