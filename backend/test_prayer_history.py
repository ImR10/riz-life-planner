import unittest

from fastapi.testclient import TestClient

from app.main import app
from test_support import setup_test_database

setUpModule = setup_test_database


class PrayerHistoryTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def history(self, start, end):
        return self.client.get("/api/prayer-history", params={"start": start, "end": end})

    def test_home_check_ins_and_history_use_the_same_records(self):
        first, last = "2024-02-29", "2024-03-02"
        for day, prayer in [(first, "Fajr"), (first, "Isha"), (last, "Dhuhr"), ("2024-03-03", "Asr")]:
            path = f"/api/daily/{day}/prayers/{prayer}"
            self.assertEqual(self.client.put(path + "?done=true").status_code, 204)
            self.addCleanup(self.client.put, path + "?done=false")

        logged = self.history(first, last).json()
        self.assertEqual(logged, {first: ["Fajr", "Isha"], last: ["Dhuhr"]})
        self.assertCountEqual(self.client.get("/api/daily/" + first).json()["prayers"], logged[first])

        for prayer in logged[first]:
            path = f"/api/daily/{first}/prayers/{prayer}"
            self.assertEqual(self.client.put(path + "?done=false").status_code, 204)
        self.assertNotIn(first, self.history(first, last).json())
        daily = self.client.get("/api/daily/" + first).json()
        self.assertEqual(daily["prayers"], [])
        self.assertNotIn({"day": first, "category": "Prayer"}, daily["history"])

    def test_range_is_inclusive_and_accepts_a_leap_year(self):
        self.assertEqual(self.history("2024-02-29", "2024-02-29").status_code, 200)
        self.assertEqual(self.history("2024-01-01", "2024-12-31").status_code, 200)
        self.assertEqual(self.history("2024-01-01", "2025-01-01").status_code, 422)
        self.assertEqual(self.history("2024-02-29", "2024-02-28").status_code, 422)
