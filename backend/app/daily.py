from datetime import date, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field, StringConstraints

from .db import connect

router = APIRouter(prefix="/api/daily", tags=["daily"])
Prayer = Literal["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"]
Workout = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]
Grams = Annotated[float, Field(ge=0, le=100000, allow_inf_nan=False)]


class Split(BaseModel):
    days: list[Workout] = Field(min_length=7, max_length=7)


class Food(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    calories: int = Field(ge=0, le=1000000)
    protein: Grams
    carbs: Grams
    fat: Grams


def streak(day, completed, split=None):
    """Today remains open until midnight. Unscheduled days don't break a run."""
    count = 0
    cursor = day
    if not completed:
        return count
    first = min(completed)
    while cursor >= first:
        if cursor in completed:
            count += 1
        elif cursor != day and (split is None or split[cursor.isoweekday() % 7]):
            break
        cursor -= timedelta(days=1)
    return count


@router.get("/{day}")
def daily(day: date):
    with connect() as db:
        settings = db.execute("SELECT split, calorie_target FROM daily_settings").fetchone()
        prayers = db.execute("SELECT prayer FROM prayer_checks WHERE day=%s", (day,))
        workout = db.execute("SELECT workout FROM workout_log WHERE day=%s", (day,)).fetchone()
        full_days = db.execute(
            "SELECT day FROM prayer_checks WHERE day <= %s GROUP BY day HAVING count(*) = 5",
            (day,),
        )
        training = db.execute("SELECT day FROM workout_log WHERE day <= %s", (day,))
        history = db.execute(
            """SELECT DISTINCT day, 'Prayer' AS category FROM prayer_checks WHERE day <= %s
               UNION ALL SELECT day, 'Workouts' FROM workout_log WHERE day <= %s
               UNION ALL SELECT DISTINCT day, 'Nutrition' FROM food_log WHERE day <= %s""",
            (day, day, day),
        ).fetchall()
        return {
            **settings,
            "history": history,
            "nutrition_streak": streak(day, {row["day"] for row in history if row["category"] == "Nutrition"}),
            "prayer_streak": streak(day, {row["day"] for row in full_days}),
            "workout_streak": streak(day, {row["day"] for row in training}, settings["split"]),
            "prayers": [row["prayer"] for row in prayers],
            "workout": workout and workout["workout"],
            "food": db.execute("SELECT * FROM food_log WHERE day=%s ORDER BY id", (day,)).fetchall(),
        }


@router.put("/settings/split", status_code=204)
def set_split(split: Split):
    with connect() as db:
        db.execute("UPDATE daily_settings SET split=%s", (split.days,))


@router.put("/settings/calories", status_code=204)
def set_target(target: Annotated[int, Query(gt=0, le=1000000)]):
    with connect() as db:
        db.execute("UPDATE daily_settings SET calorie_target=%s", (target,))


@router.put("/{day}/prayers/{prayer}", status_code=204)
def check_prayer(day: date, prayer: Prayer, done: bool):
    with connect() as db:
        db.execute(
            "INSERT INTO prayer_checks VALUES (%s,%s) ON CONFLICT DO NOTHING" if done
            else "DELETE FROM prayer_checks WHERE day=%s AND prayer=%s",
            (day, prayer),
        )


@router.put("/{day}/workout", status_code=204)
def log_workout(day: date, done: bool):
    with connect() as db:
        if not done:
            db.execute("DELETE FROM workout_log WHERE day=%s", (day,))
            return
        # Snapshot the scheduled name so later split edits preserve previous logs.
        workout = db.execute(
            "SELECT split[%s] AS name FROM daily_settings", (day.isoweekday() % 7 + 1,)
        ).fetchone()["name"]
        if not workout:
            raise HTTPException(422, "Schedule a workout for this day first.")
        db.execute("INSERT INTO workout_log VALUES (%s,%s) ON CONFLICT DO NOTHING", (day, workout))


@router.post("/{day}/food", status_code=201)
def add_food(day: date, food: Food):
    with connect() as db:
        return db.execute(
            """INSERT INTO food_log (day,name,calories,protein,carbs,fat)
               VALUES (%(day)s,%(name)s,%(calories)s,%(protein)s,%(carbs)s,%(fat)s)
               RETURNING id""", dict(food.model_dump(), day=day),
        ).fetchone()


@router.delete("/{day}/food/{entry}", status_code=204)
def remove_food(day: date, entry: int):
    with connect() as db:
        db.execute("DELETE FROM food_log WHERE day=%s AND id=%s", (day, entry))
