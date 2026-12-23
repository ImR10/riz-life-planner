import unittest
from datetime import datetime
from uuid import uuid4

from fastapi.testclient import TestClient
from psycopg import sql

from app.db import connect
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

    def create(self, **changes):
        response = self.client.post(self.path, json=self.event | changes)
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()["id"]

    def list_monday(self, client):
        response = client.get(self.path, params=self.monday)
        self.assertEqual(response.status_code, 200, response.text)
        return {row["id"]: row for row in response.json()}

    def new_task(self):
        response = self.client.post("/api/tasks", json={
            "title": "Read notes", "area_id": self.area_id,
            "week_start": "2026-12-13", "due_date": "2026-12-18",
            "notes": "Task notes", "completed": False,
        })
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()

    def task(self, task_id):
        return next((task for task in self.client.get("/api/tasks").json() if task["id"] == task_id), None)

    def test_multiple_blocks_and_event_changes_leave_task_intact(self):
        task = self.new_task()
        task_id = task["id"]

        def has_block():
            tasks = self.client.get("/api/tasks", params={"include_scheduling": "true"}).json()
            return next(row["has_calendar_block"] for row in tasks if row["id"] == task_id)

        self.assertFalse(has_block())
        first = self.create(task_id=task_id, title="First session")
        second = self.create(task_id=task_id, title="Second session")
        self.assertTrue(has_block())
        self.assertEqual(self.task(task_id), task)
        path = f"{self.path}/{first}"
        response = self.client.put(path, json=self.event | {"title": "Moved", "ends_at": "2026-12-14T02:00:00-05:00"})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["task_id"], task_id)
        self.assertEqual(self.task(task_id), task)
        self.assertEqual(self.list_monday(self.client)[second]["task_id"], task_id)
        self.assertEqual(self.client.delete(path).status_code, 204)
        self.assertNotIn(first, self.list_monday(self.client))
        self.assertIn(second, self.list_monday(self.client))
        self.assertEqual(self.task(task_id), task)
        self.assertTrue(has_block())
        self.assertEqual(self.client.delete(f"{self.path}/{second}").status_code, 204)
        self.assertFalse(has_block())

    def test_task_deletion_requires_choice_and_keeps_block_details(self):
        task_id = self.new_task()["id"]
        first = self.create(task_id=task_id, title="Custom event title")
        second = self.create(task_id=task_id)
        before = self.list_monday(self.client)
        path = f"/api/tasks/{task_id}"
        self.assertEqual(self.client.get(path + "/linked-blocks").json(), {"count": 2})
        conflict = self.client.delete(path)
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(conflict.json()["detail"]["linked_blocks"], 2)
        self.assertIsNotNone(self.task(task_id))
        self.assertEqual(self.client.delete(path, params={"blocks": "keep"}).status_code, 204)
        self.assertIsNone(self.task(task_id))
        after = self.list_monday(self.client)
        for event_id in (first, second):
            self.assertEqual(after[event_id], before[event_id] | {"task_id": None})

    def test_timeline_move_and_resize_preserve_task_dates_and_other_blocks(self):
        task = self.new_task()
        task_id = task["id"]
        scheduled = {key: value for key, value in task.items() if key != "id"} | {
            "planned_day": "2026-12-15", "completed": True,
        }
        moving = self.create(task_id=task_id, title="Move this block")
        untouched = self.create(task_id=task_id, title="Leave this block")
        result = self.client.put(f"/api/tasks/{task_id}", json=scheduled)
        self.assertEqual(result.status_code, 200, result.text)
        before = result.json()
        other = self.list_monday(self.client)[untouched]
        payload = self.event | {"task_id": task_id, "title": "Move this block",
                                "starts_at": "2026-12-14T11:15:00-05:00", "ends_at": "2026-12-14T12:15:00-05:00"}
        for end in ("2026-12-14T12:15:00-05:00", "2026-12-14T12:45:00-05:00"):
            changed = self.client.put(f"{self.path}/{moving}", json=payload | {"ends_at": end})
            self.assertEqual(changed.status_code, 200, changed.text)
            self.assertEqual(datetime.fromisoformat(changed.json()["ends_at"]), datetime.fromisoformat(end))
            self.assertEqual(self.task(task_id), before)
            self.assertEqual(self.list_monday(self.client)[untouched], other)

    def test_delete_task_with_blocks_removes_only_its_blocks(self):
        task_id = self.new_task()["id"]
        other_task = self.new_task()["id"]
        first = self.create(task_id=task_id)
        second = self.create(task_id=task_id)
        other = self.create(task_id=other_task)
        standalone = self.create()
        result = self.client.delete(f"/api/tasks/{task_id}", params={"blocks": "delete"})
        self.assertEqual(result.status_code, 204)
        self.assertIsNone(self.task(task_id))
        self.assertIsNotNone(self.task(other_task))
        remaining = self.list_monday(self.client)
        self.assertTrue({other, standalone} <= remaining.keys())
        self.assertTrue({first, second}.isdisjoint(remaining))

    def test_task_deletion_rolls_back_block_handling_on_failure(self):
        task = self.new_task()
        first = self.create(task_id=task["id"])
        second = self.create(task_id=task["id"])
        table = sql.Identifier("calendar_rollback_" + uuid4().hex)
        with connect() as db:
            db.execute(sql.SQL("CREATE TABLE {} (task_id integer REFERENCES tasks(id))").format(table))
            db.execute(sql.SQL("INSERT INTO {} VALUES (%s)").format(table), (task["id"],))
        self.addCleanup(self.drop_table, table)
        before = self.list_monday(self.client)
        for choice in ("keep", "delete"):
            with self.subTest(choice=choice):
                result = self.client.delete(f"/api/tasks/{task['id']}", params={"blocks": choice})
                self.assertEqual(result.status_code, 503)
                self.assertEqual(self.task(task["id"]), task)
                after = self.list_monday(self.client)
                self.assertEqual([after[first], after[second]], [before[first], before[second]])

    @staticmethod
    def drop_table(table):
        with connect() as db:
            db.execute(sql.SQL("DROP TABLE {}").format(table))

    def test_link_uses_task_area_and_survives_completion_and_archive(self):
        task = self.new_task()
        other_area = self.client.post("/api/areas", json={
            "name": uuid4().hex, "color": "#336699",
        }).json()["id"]
        mismatched = self.client.post(self.path, json=self.event | {
            "task_id": task["id"], "area_id": other_area,
        })
        self.assertEqual(mismatched.status_code, 422)
        block = self.create(task_id=task["id"])
        task_id = task.pop("id")
        result = self.client.put(f"/api/tasks/{task_id}", json=task | {
            "completed": True, "area_id": other_area,
        })
        self.assertEqual(result.status_code, 200, result.text)
        listing = self.list_monday(self.client)
        self.assertEqual(listing[block]["area_id"], other_area)
        self.assertEqual(listing[block]["task_id"], task_id)
        linked = self.event | {"task_id": task_id, "area_id": other_area}
        self.assertEqual(self.client.post(self.path, json=linked).status_code, 422)
        self.assertEqual(self.client.put(f"{self.path}/{block}", json=linked).status_code, 200)
        area = f"/api/areas/{other_area}"
        self.assertEqual(self.client.patch(area, json={"archived": True}).status_code, 200)
        self.assertNotIn(block, self.list_monday(self.client))
        self.assertEqual(self.client.post(self.path, json=linked).status_code, 404)
        self.assertEqual(self.client.patch(area, json={"archived": False}).status_code, 200)
        self.assertIn(block, self.list_monday(self.client))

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
