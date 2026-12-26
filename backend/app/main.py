import psycopg
from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from typing import Annotated

from .db import connect
from .notes import router as notes_router
from .documents import router as documents_router
from .calendar_events import router as calendar_router
from .cs_prep import router as cs_router
from .daily import router as daily_router
from .prayer_history import router as prayer_history_router
from .prayer_times import router as prayer_router
from .summary import router as summary_router
from .tasks import router as task_router

router = APIRouter()


@router.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def duplicate(request, exc):
    return JSONResponse({"detail": "Name already used. Check archived areas too."}, 409)


def unavailable(request, exc):
    return JSONResponse({"detail": "Check PostgreSQL, DATABASE_URL and migrations."}, 503)


Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Color = Annotated[str, Field(pattern=r"^#[0-9a-fA-F]{6}$")]


class Area(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Name
    color: Color


class Archive(BaseModel):
    model_config = ConfigDict(extra="forbid")
    archived: bool


@router.get("/api/areas")
def areas(include_archived: bool = False):
    with connect() as db:
        return db.execute(
            "SELECT * FROM areas WHERE %s OR NOT archived ORDER BY id",
            (include_archived,),
        ).fetchall()


@router.post("/api/areas", status_code=201)
def create(area: Area):
    with connect() as db:
        return db.execute(
            "INSERT INTO areas (name,color) VALUES (%s,%s) RETURNING *",
            (area.name, area.color),
        ).fetchone()


@router.patch("/api/areas/{area_id}")
def update(area_id: int, change: Area | Archive):
    with connect() as db:
        if isinstance(change, Archive):
            row = db.execute(
                "UPDATE areas SET archived=%s WHERE id=%s RETURNING *",
                (change.archived, area_id),
            ).fetchone()
        else:
            row = db.execute(
                "UPDATE areas SET name=%s,color=%s WHERE id=%s RETURNING *",
                (change.name, change.color, area_id),
            ).fetchone()
        if not row:
            raise HTTPException(404, "Area no longer exists. Refresh the page.")
        return row


def create_app(*, docs: bool = True) -> FastAPI:
    app = FastAPI(title="Riz Planner", openapi_url="/openapi.json" if docs else None)
    app.add_exception_handler(psycopg.errors.UniqueViolation, duplicate)
    app.add_exception_handler(psycopg.Error, unavailable)
    for api in (router, task_router, daily_router, prayer_router, summary_router,
                calendar_router, cs_router, prayer_history_router, notes_router, documents_router):
        app.include_router(api)
    return app


app = create_app()
