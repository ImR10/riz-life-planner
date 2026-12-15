import unittest
from datetime import datetime
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app
from test_support import setup_test_database

setUpModule = setup_test_database


class CalendarEventTests(unittest.TestCase):
    path = "/api/calendar/events"
    monday = {"start": "2026-12-14T05:00:00Z", "end": "2026-12-15T05:00:00Z"}

    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.area_id = self.client.post("/api/areas", json={
            "name": uuid4().hex, "color": "#123456",
        }).json()["id"]
        self.event = {
            "title": "Overnight focus", "area_id": self.area_id,
            "starts_at": "2026-12-13T23:30:00-05:00",
            "ends_at": "2026-12-14T00:30:00-05:00", "notes": "Private",
        }

    def create(self):
        response = self.client.post(self.path, json=self.event)
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()["id"]

    def list_monday(self, client):
        response = client.get(self.path, params=self.monday)
        self.assertEqual(response.status_code, 200, response.text)
        return {row["id"]: row for row in response.json()}

    def test_overnight_persistence_edit_and_delete(self):
        event_id = self.create()
        with TestClient(app) as fresh:
            rows = self.list_monday(fresh)
            self.assertEqual(rows[event_id]["notes"], "Private")
            self.assertEqual(rows[event_id]["title"], "Overnight focus")
            self.assertEqual(datetime.fromisoformat(rows[event_id]["starts_at"]),
                             datetime.fromisoformat(self.event["starts_at"]))
            path = f"{self.path}/{event_id}"
            self.assertEqual(fresh.put(path, json=self.event | {"title": "Edited"}).status_code, 200)
            self.assertEqual(self.list_monday(fresh)[event_id]["title"], "Edited")
            self.assertEqual(fresh.delete(path).status_code, 204)
            self.assertNotIn(event_id, self.list_monday(fresh))

    def test_validation(self):
        invalid_changes = [
            {"title": " "},
            {"ends_at": self.event["starts_at"]},
            {"starts_at": "2026-12-13T23:30"},
            {"area_id": 2147483647},
        ]
        for changes in invalid_changes:
            with self.subTest(changes=changes):
                self.assertEqual(self.client.post(self.path, json=self.event | changes).status_code, 422)
        self.assertEqual(self.client.get(self.path, params={
            "start": self.monday["end"], "end": self.monday["start"],
        }).status_code, 422)

    def test_area_rename_archive_and_restore(self):
        event_id = self.create()
        area = f"/api/areas/{self.area_id}"
        changes = {"name": uuid4().hex, "color": "#45321a"}
        self.assertEqual(self.client.patch(area, json=changes).status_code, 200)
        listing = self.client.get("/api/areas").json()
        owner = next(row for row in listing if row["id"] == self.area_id)
        self.assertEqual((owner["name"], owner["color"]), (changes["name"], changes["color"]))
        self.assertEqual(self.list_monday(self.client)[event_id]["area_id"], owner["id"])
        self.assertEqual(self.client.patch(area, json={"archived": True}).status_code, 200)
        self.assertNotIn(event_id, self.list_monday(self.client))
        self.assertEqual(self.client.delete(f"{self.path}/{event_id}").status_code, 404)
        self.assertEqual(self.client.post(self.path, json=self.event).status_code, 422)
        self.assertEqual(self.client.patch(area, json={"archived": False}).status_code, 200)
        self.assertIn(event_id, self.list_monday(self.client))
