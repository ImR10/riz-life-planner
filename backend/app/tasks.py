from datetime import date
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator

from .db import connect

router = APIRouter(prefix="/api/tasks", tags=["tasks"])


class Task(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=200)
    area_id: int = Field(gt=0, le=2147483647, strict=True)
    week_start: date
    planned_day: date | None = None
    due_date: date | None = None
    notes: str = Field(default="", max_length=5000)
    completed: bool = False

    @model_validator(mode="after")
    def check_week(self):
        if self.week_start.weekday() != 6:
            raise ValueError("Week must start on Sunday.")
        if self.planned_day and not 0 <= (self.planned_day - self.week_start).days < 7:
            raise ValueError("Planned day must fall in the selected week.")
        return self


def require_area(db, area_id):
    if not db.execute(
        "SELECT id FROM areas WHERE id=%s AND NOT archived FOR SHARE", (area_id,)
    ).fetchone():
        raise HTTPException(422, "Choose an active area.")


def require_task(db, task_id):
    row = db.execute(
        """SELECT t.id, t.area_id, t.completed FROM tasks t JOIN areas a ON a.id=t.area_id
           WHERE t.id=%s AND NOT a.archived FOR UPDATE OF t FOR SHARE OF a""",
        (task_id,),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Task missing or area archived. Refresh the page.")
    return row


def linked_block_count(db, task_id):
    return db.execute(
        "SELECT count(*) AS count FROM calendar_events WHERE task_id=%s", (task_id,),
    ).fetchone()["count"]


@router.get("")
def list_tasks(include_scheduling: bool = False):
    with connect() as db:
        if include_scheduling:
            return db.execute(
                """SELECT t.*, EXISTS (
                       SELECT 1 FROM calendar_events e WHERE e.task_id=t.id
                   ) AS has_calendar_block
                   FROM tasks t JOIN areas a ON a.id=t.area_id
                   WHERE NOT a.archived ORDER BY t.id"""
            ).fetchall()
        return db.execute(
            """SELECT t.* FROM tasks t JOIN areas a ON a.id=t.area_id
               WHERE NOT a.archived ORDER BY t.id"""
        ).fetchall()


@router.post("", status_code=201)
def create(task: Task):
    with connect() as db:
        require_area(db, task.area_id)
        return db.execute(
            """INSERT INTO tasks
               (title, area_id, week_start, planned_day, due_date, notes, completed)
               VALUES (%(title)s, %(area_id)s, %(week_start)s, %(planned_day)s,
                       %(due_date)s, %(notes)s, %(completed)s) RETURNING *""",
            task.model_dump(),
        ).fetchone()


@router.put("/{task_id}")
def edit(task_id: int, task: Task):
    with connect() as db:
        require_task(db, task_id)
        require_area(db, task.area_id)
        return db.execute(
            """UPDATE tasks SET title=%(title)s, area_id=%(area_id)s,
               week_start=%(week_start)s, planned_day=%(planned_day)s,
               due_date=%(due_date)s, notes=%(notes)s, completed=%(completed)s
               WHERE id=%(id)s RETURNING *""",
            dict(task.model_dump(), id=task_id),
        ).fetchone()


@router.get("/{task_id}/linked-blocks")
def task_linked_blocks(task_id: int):
    with connect() as db:
        require_task(db, task_id)
        return {"count": linked_block_count(db, task_id)}


@router.delete("/{task_id}", status_code=204)
def delete(task_id: int, blocks: Literal["keep", "delete"] | None = None):
    with connect() as db:
        # Scheduling takes this same task lock, so it can't add a block
        # between the count or block handling and the task deletion.
        require_task(db, task_id)
        if blocks == "keep":
            db.execute("UPDATE calendar_events SET task_id=NULL WHERE task_id=%s", (task_id,))
        elif blocks == "delete":
            db.execute("DELETE FROM calendar_events WHERE task_id=%s", (task_id,))
        else:
            count = linked_block_count(db, task_id)
            if count:
                raise HTTPException(409, {
                    "message": "Choose what to do with the linked calendar blocks.",
                    "linked_blocks": count,
                })
        db.execute("DELETE FROM tasks WHERE id=%s", (task_id,))
