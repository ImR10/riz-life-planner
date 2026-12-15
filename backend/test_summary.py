import os
import unittest
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app
from app.summary import SummaryText
from test_support import setup_test_database

setUpModule = setup_test_database


class SummaryTests(unittest.TestCase):
    today = "2026-12-14"

    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.area = self.create_area()

    def create_area(self):
        response = self.client.post("/api/areas", json={"name": uuid4().hex, "color": "#123456"})
        self.assertEqual(response.status_code, 201)
        return response.json()["id"]

    def task(self, title, **fields):
        response = self.client.post("/api/tasks", json={
            "title": title, "area_id": self.area, "week_start": "2026-12-13",
            "notes": "Private notes", **fields,
        })
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()["id"]

    @patch("app.summary.generate", return_value=SummaryText(summary="Mock reply", suggestion="Pick a backlog task."))
    def test_area_snapshot_contains_only_matching_task_fields(self, generate):
        task_id = self.task("Backlog")
        self.task("Due this month", week_start="2026-11-22", due_date=self.today, completed=True)
        self.task("Different month", week_start="2027-01-10")
        self.task("Different area", area_id=self.create_area())

        response = self.client.post("/api/summary", json={
            "scope": "area", "today": self.today, "area_id": self.area,
        })
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()
        self.assertEqual((result["start"], result["end"]), ("2026-12-01", "2026-12-31"))
        self.assertEqual((result["total"], result["open"], result["completed"]), (2, 1, 1))
        self.assertEqual(result["suggestion"], "Pick a backlog task.")
        self.assertIsNotNone(result["generated_at"])
        rows = generate.call_args.args[0]["tasks"]
        self.assertEqual([row["title"] for row in rows], ["Backlog", "Due this month"])
        self.assertEqual(set(rows[0]), {"title", "area", "planned_day", "due_date", "week_start", "completed"})
        self.assertEqual(next(t for t in self.client.get("/api/tasks").json()
                              if t["id"] == task_id)["notes"], "Private notes")

    @patch("app.summary.generate")
    def test_empty_area_skips_gemini(self, generate):
        response = self.client.post("/api/summary", json={
            "scope": "area", "today": self.today, "area_id": self.area,
        })
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.json()["summary"])
        generate.assert_not_called()

    @patch("app.summary.generate", return_value=SummaryText(summary="Mock reply"))
    def test_calendar_scopes_and_archived_area(self, generate):
        self.task("Planned today", planned_day=self.today)
        archived = self.create_area()
        self.task("Archived only", area_id=archived, planned_day=self.today)
        self.client.patch(f"/api/areas/{archived}", json={"archived": True})
        for scope, start, end in [
            ("today", self.today, self.today),
            ("week", "2026-12-13", "2026-12-19"),
            ("month", "2026-12-01", "2026-12-31"),
        ]:
            with self.subTest(scope=scope):
                response = self.client.post("/api/summary", json={"scope": scope, "today": self.today})
                self.assertEqual(response.status_code, 200)
                self.assertEqual((response.json()["start"], response.json()["end"]), (start, end))
                titles = {row["title"] for row in generate.call_args.args[0]["tasks"]}
                self.assertIn("Planned today", titles)
                self.assertNotIn("Archived only", titles)
                if scope == "today":
                    self.assertNotIn("Backlog", titles)
        response = self.client.post("/api/summary", json={
            "scope": "area", "today": self.today, "area_id": archived,
        })
        self.assertEqual(response.status_code, 404)

    @patch("app.summary.HTTPSConnection")
    def test_configuration_and_quota_errors(self, connection):
        self.task("Mock quota")
        selection = {"scope": "area", "today": self.today, "area_id": self.area}
        with patch.dict(os.environ, GEMINI_API_KEY="", GEMINI_MODEL=""):
            self.assertEqual(self.client.post("/api/summary", json=selection).status_code, 503)
        connection.assert_not_called()
        connection.return_value.getresponse.return_value.status = 429
        with patch.dict(os.environ, GEMINI_API_KEY="placeholder", GEMINI_MODEL="gemini-test"):
            response = self.client.post("/api/summary", json=selection)
        self.assertEqual(response.status_code, 429)
        self.assertIn("quota", response.json()["detail"])
