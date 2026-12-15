import json
from datetime import date
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import urlopen

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

router = APIRouter()
PRAYERS = ("Fajr", "Dhuhr", "Asr", "Maghrib", "Isha")


class Location(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    city: str = Field(min_length=1, max_length=80)
    state: str = Field(default="", max_length=80)
    country: str = Field(min_length=1, max_length=80)


@router.post("/api/prayer-times/{day}")
def prayer_times(day: date, place: Location):
    stamp = day.strftime("%d-%m-%Y")
    city = place.model_dump(exclude_defaults=True)
    address = ", ".join(filter(None, (place.city, place.state, place.country)))
    unavailable = False
    for endpoint, params in (("timingsByCity", city), ("timingsByAddress", {"address": address})):
        url = f"https://api.aladhan.com/v1/{endpoint}/{stamp}?{urlencode(params)}"
        try:
            with urlopen(url, timeout=5) as response:
                data = json.load(response)["data"]
            if data["date"]["gregorian"]["date"] != stamp:
                raise ValueError("Mismatched date")
            times = [data["timings"][name][:5] for name in PRAYERS]
            for time in times:
                hour, minute = map(int, time.split(":"))
                if not (0 <= hour <= 23 and 0 <= minute <= 59):
                    raise ValueError("Invalid time")
            return {"times": times, "timezone": data["meta"]["timezone"]}
        except HTTPError as exc:
            if exc.code not in (400, 404, 422):
                unavailable = True
        except (OSError, ValueError, TypeError, KeyError):
            unavailable = True
    if unavailable:
        raise HTTPException(503, "Could not reach AlAdhan or verify today's times. Try again shortly.")
    raise HTTPException(422, "City not found. Check the spelling and include the state or region.")
