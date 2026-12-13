import unittest
from uuid import uuid4

from fastapi.testclient import TestClient

from app import db, main
from test_areas import setUpModule  # Same guarded test database and migrations.


class TaskTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(main.app)
        self.addCleanup(self.client.close)
        area = self.client.post("/api/areas", json={
            "name": uuid4().hex, "color": "#123456",
        })
        self.assertEqual(area.status_code, 201)
        self.area_id = area.json()["id"]
        self.task = dict(title="Plan sprint", area_id=self.area_id,
                         week_start="2026-12-07", due_date="2026-12-25", notes="Draft")

    def create(self):
        response = self.client.post("/api/tasks", json=self.task)
        self.assertEqual(response.status_code, 201, response.text)
        row = response.json()
        self.assertEqual(row["area_id"], self.area_id)
        self.assertIsNone(row["planned_day"])
        return row["id"]

    def fetch(self, task_id):
        response = self.client.get("/api/tasks")
        self.assertEqual(response.status_code, 200)
        return next((t for t in response.json() if t["id"] == task_id), None)

    def test_move_complete_reopen_and_delete(self):
        task_id = self.create()
        path = f"/api/tasks/{task_id}"
        change = dict(self.task, title="Finish sprint", week_start="2026-12-14",
                      planned_day="2026-12-20", completed=True)
        self.assertEqual(self.client.put(path, json=change).status_code, 200)
        self.assertEqual(self.fetch(task_id), dict(change, id=task_id))
        with db.connect() as conn:
            row = conn.execute("SELECT * FROM tasks WHERE id=%s", (task_id,)).fetchone()
            self.assertTrue(row["completed"])
            self.assertEqual(row["area_id"], self.area_id)
        self.assertEqual(self.client.put(path, json=self.task).status_code, 200)
        self.assertFalse(self.fetch(task_id)["completed"])
        self.assertIsNone(self.fetch(task_id)["planned_day"])
        self.assertEqual(self.client.delete(path).status_code, 204)
        self.assertIsNone(self.fetch(task_id))

    def test_validation(self):
        for change in (dict(title="  "), dict(area_id=None), dict(area_id=2147483647),
                       dict(week_start="2026-12-08"), dict(planned_day="2026-12-14")):
            with self.subTest(change=change):
                response = self.client.post("/api/tasks", json=self.task | change)
                self.assertEqual(response.status_code, 422)

    def test_archived_area_hides_and_protects_tasks(self):
        task_id = self.create()
        path = f"/api/areas/{self.area_id}"
        self.client.patch(path, json={"archived": True})
        self.assertIsNone(self.fetch(task_id))
        self.assertEqual(self.client.post("/api/tasks", json=self.task).status_code, 422)
        self.assertEqual(self.client.delete(f"/api/tasks/{task_id}").status_code, 404)
        self.client.patch(path, json={"archived": False})
        self.assertEqual(self.fetch(task_id)["area_id"], self.area_id)
