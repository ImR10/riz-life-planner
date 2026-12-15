import unittest
from uuid import uuid4

from fastapi.testclient import TestClient

from app import db, main
from test_support import setup_test_database

setUpModule = setup_test_database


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
                         week_start="2026-12-06", due_date="2026-12-25", notes="Draft")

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
        change = dict(self.task, title="Finish sprint", week_start="2026-12-13",
                      planned_day="2026-12-19", completed=True)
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
                       dict(week_start="2026-12-07"), dict(planned_day="2026-12-13")):
            with self.subTest(change=change):
                response = self.client.post("/api/tasks", json=self.task | change)
                self.assertEqual(response.status_code, 422)

    def test_sunday_migration_preserves_dates_and_backlog(self):
        with db.connect() as conn:
            conn.execute("CREATE TEMP TABLE init_temp_schema (id int)")
            conn.execute("SET LOCAL search_path = pg_temp")
            for name in ("001_areas.sql", "002_tasks.sql"):
                conn.execute((db.ROOT / "migrations" / name).read_text())
            conn.execute("INSERT INTO areas (name, color) VALUES ('Test', '#123456')")
            for day in (None, "2026-12-19", "2026-12-20"):
                conn.execute(
                    """INSERT INTO tasks (area_id, title, week_start, planned_day)
                       VALUES (1, 'Task', '2026-12-14', %s)""", (day,)
                )
            conn.execute((db.ROOT / "migrations/003_sunday_weeks.sql").read_text())
            rows = conn.execute("SELECT * FROM tasks ORDER BY id").fetchall()
            self.assertEqual(
                [(r["week_start"].day, r["planned_day"] and r["planned_day"].day)
                 for r in rows], [(13, None), (13, 19), (20, 20)]
            )
            conn.rollback()

    def test_archived_area_hides_and_protects_tasks(self):
        task_id = self.create()
        path = f"/api/areas/{self.area_id}"
        self.client.patch(path, json={"archived": True})
        self.assertIsNone(self.fetch(task_id))
        self.assertEqual(self.client.post("/api/tasks", json=self.task).status_code, 422)
        self.assertEqual(self.client.delete(f"/api/tasks/{task_id}").status_code, 404)
        self.client.patch(path, json={"archived": False})
        self.assertEqual(self.fetch(task_id)["area_id"], self.area_id)
