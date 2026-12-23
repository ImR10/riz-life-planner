import unittest
import json
from io import BytesIO
from unittest.mock import patch
from datetime import date, datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.main import app
from app.daily import streak
from app.prayer_times import PRAYERS
from test_support import setup_test_database

setUpModule = setup_test_database


class DailyTests(unittest.TestCase):
    day = "/api/daily/2026-12-14"

    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def read(self):
        return self.client.get(self.day).json()

    def test_streaks(self):
        today = date(2026, 12, 14)
        yesterday = today - timedelta(days=1)
        saturday = yesterday - timedelta(days=1)
        self.assertEqual(streak(today, {yesterday, saturday}), 2)
        self.assertEqual(streak(today, {today, saturday}), 1)
        self.assertEqual(streak(today, {saturday}), 0)
        split = ["", "Push", "", "", "", "", "Pull"]
        self.assertEqual(streak(today, {today, saturday}, split), 2)
        self.assertEqual(streak(today + timedelta(days=1), {saturday}, split), 0)

    @patch("app.prayer_times.urlopen")
    def test_city_fallback(self, fetch):
        payload = {"data": {
            "date": {"gregorian": {"date": "14-12-2026"}},
            "timings": {name: "05:30" for name in PRAYERS},
            "meta": {"timezone": "Europe/London"},
        }}
        fetch.side_effect = [TimeoutError(), BytesIO(json.dumps(payload).encode())]
        response = self.client.post("/api/prayer-times/2026-12-14",
                                    json={"city": "London", "country": "UK"})
        self.assertEqual(response.json()["times"], ["05:30"] * 5)
        self.assertIn("timingsByAddress", fetch.call_args.args[0])

    @patch("app.prayer_times.urlopen")
    def test_calendar_prayer_instants_use_location_timezone(self, fetch):
        payload = {"data": {
            "date": {"gregorian": {"date": "14-12-2026"}},
            "timings": dict(zip(PRAYERS, ("06:22", "12:33", "15:13", "17:31", "18:45"))),
            "meta": {"timezone": "America/New_York"},
        }}
        fetch.return_value = BytesIO(json.dumps(payload).encode())
        result = self.client.post("/api/prayer-times/2026-12-14?include_instants=true",
                                  json={"city": "Acworth", "state": "GA", "country": "US"})
        self.assertEqual(result.status_code, 200)
        self.assertEqual([datetime.fromisoformat(value) for value in result.json()["instants"]], [
            datetime(2026, 12, 14, hour, minute, tzinfo=timezone.utc)
            for hour, minute in ((11, 22), (17, 33), (20, 13), (22, 31), (23, 45))
        ])
        self.assertIn("method=2", fetch.call_args.args[0])

    def test_history_groups_checkins_by_day(self):
        base = "/api/daily/2026-12-13/prayers/"
        for name in ("Fajr", "Asr"):
            self.client.put(base + name + "?done=true")
            self.addCleanup(self.client.put, base + name + "?done=false")
        entry = {"category": "Prayer", "day": "2026-12-13"}
        self.assertEqual(self.read()["history"].count(entry), 1)
        self.assertNotIn(entry, self.client.get("/api/daily/2026-12-12").json()["history"])

    def test_prayer_toggle(self):
        url = self.day + "/prayers/Fajr"
        for _ in range(2):
            self.assertEqual(self.client.put(url + "?done=true").status_code, 204)
        self.assertEqual(self.read()["prayers"].count("Fajr"), 1)
        self.assertEqual(self.client.put(url + "?done=false").status_code, 204)
        self.assertNotIn("Fajr", self.read()["prayers"])

    def test_workout_snapshot_and_rest(self):
        url = self.day + "/workout"
        split = "/api/daily/settings/split"
        self.client.put(url + "?done=false")
        self.assertEqual(self.client.put(split, json={"days": ["Push"]}).status_code, 422)
        self.client.put(split, json={"days": ["", "Push"] + [""] * 5})
        self.assertEqual(self.client.put(url + "?done=true").status_code, 204)
        self.client.put(split, json={"days": [""] * 7})
        self.assertEqual(self.read()["workout"], "Push")
        self.client.put(url + "?done=false")
        self.assertEqual(self.client.put(url + "?done=true").status_code, 422)

    def test_food_and_target(self):
        url = self.day + "/food"
        food = dict(name="Lunch", calories=400, protein=30.5, carbs=40, fat=12)
        self.assertEqual(self.client.post(url, json=food | {"fat": -1}).status_code, 422)
        self.client.put("/api/daily/settings/calories?target=2000")
        entry = self.client.post(url, json=food).json()["id"]
        data = self.read()
        self.assertEqual(data["nutrition_streak"], 1)
        self.assertEqual(data["calorie_target"], 2000)
        self.assertEqual(data["food"][-1]["protein"], 30.5)
        self.assertEqual(self.client.delete(f"{url}/{entry}").status_code, 204)
        self.assertNotIn(entry, [row["id"] for row in self.read()["food"]])
