import json
from datetime import date, datetime, time, timezone
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import urlopen
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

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
def prayer_times(day: date, place: Location, include_instants: bool = False):
    stamp = day.strftime("%d-%m-%Y")
    city = place.model_dump(exclude_defaults=True)
    address = ", ".join(filter(None, (place.city, place.state, place.country)))
    # Both text endpoints depend on the same geocoder. Use the city center
    # for Acworth, GA and ISNA (method 2) for North American prayer times.
    lookups = [("timingsByCity", city), ("timingsByAddress", {"address": address})]
    if (
        place.city.casefold() == "acworth"
        and place.state.casefold() in {"ga", "georgia"}
        and place.country.casefold().replace(".", "") in {"us", "usa", "united states", "united states of america"}
    ):
        lookups = [("timings", {"latitude": 34.0659, "longitude": -84.6769, "method": 2})]
    unavailable = False
    for endpoint, params in lookups:
        url = f"https://api.aladhan.com/v1/{endpoint}/{stamp}?{urlencode(params)}"
        try:
            with urlopen(url, timeout=5) as response:
                data = json.load(response)["data"]
            if data["date"]["gregorian"]["date"] != stamp:
                raise ValueError("Mismatched date")
            times = [data["timings"][name][:5] for name in PRAYERS]
            for value in times:
                hour, minute = map(int, value.split(":"))
                if not (0 <= hour <= 23 and 0 <= minute <= 59):
                    raise ValueError("Invalid time")
            zone = data["meta"]["timezone"]
            result = {"times": times, "timezone": zone}
            if include_instants:
                local_zone = ZoneInfo(zone)
                result["instants"] = [
                    datetime.combine(day, time.fromisoformat(value), local_zone).astimezone(timezone.utc)
                    for value in times
                ]
            return result
        except HTTPError as exc:
            if exc.code not in (400, 404, 422):
                unavailable = True
        except (OSError, ValueError, TypeError, KeyError, ZoneInfoNotFoundError):
            unavailable = True
    if unavailable:
        raise HTTPException(503, "Could not reach AlAdhan or verify the prayer times. Try again shortly.")
    raise HTTPException(422, "City not found. Check the spelling and include the state or region.")
