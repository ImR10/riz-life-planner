from datetime import date

from fastapi import APIRouter, HTTPException

from .db import connect

router = APIRouter(tags=["daily"])


@router.get("/api/prayer-history")
def prayer_history(start: date, end: date) -> dict[date, list[str]]:
    """Only include days with check-ins. An absent date has no recorded status."""
    if not 0 <= (end - start).days < 366:
        raise HTTPException(422, "Choose a range of 1 to 366 days.")
    with connect() as db:
        rows = db.execute(
            """SELECT day, prayer FROM prayer_checks
               WHERE day BETWEEN %s AND %s ORDER BY day, prayer""",
            (start, end),
        )
        history = {}
        for row in rows:
            history.setdefault(row["day"], []).append(row["prayer"])
        return history
