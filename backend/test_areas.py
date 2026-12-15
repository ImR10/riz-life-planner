"""PostgreSQL integration tests. Only the disposable test service is eligible."""

import unittest
from contextlib import nullcontext
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient

from app import db, main
from test_support import setup_test_database

setUpModule = setup_test_database


class AreaApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(main.app)
        self.addCleanup(self.client.close)

    def create_area(self):
        name = f"Area {uuid4().hex}"
        response = self.client.post(
            "/api/areas", json={"name": f" {name} ", "color": "#123456"}
        )
        self.assertEqual(response.status_code, 201, response.text)
        area = response.json()
        self.assertEqual(area["name"], name)
        self.assertEqual(area["color"], "#123456")
        self.assertFalse(area["archived"])
        return area

    def list_areas(self, include_archived=False):
        response = self.client.get(
            "/api/areas", params={"include_archived": include_archived}
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def test_create_persists_across_connections(self):
        area = self.create_area()
        with db.connect() as connection:
            saved = connection.execute(
                "SELECT * FROM areas WHERE id = %s", (area["id"],)
            ).fetchone()
        self.assertEqual(saved, area)

    def test_blank_name_rejected(self):
        response = self.client.post(
            "/api/areas", json={"name": "  \t ", "color": "#123456"}
        )
        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()["detail"][0]["loc"], ["body", "name"])

    def test_archive_and_restore(self):
        area = self.create_area()
        path = f"/api/areas/{area['id']}"
        response = self.client.patch(path, json={"archived": True})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertNotIn(area["id"], [row["id"] for row in self.list_areas()])
        self.assertIn({**area, "archived": True}, self.list_areas(True))

        response = self.client.patch(path, json={"archived": False})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn(area, self.list_areas())


class AreaTests(unittest.TestCase):
    def test_lifecycle(self):
        connection = db.connect()
        self.addCleanup(connection.close)  # Roll back the entire temporary schema.
        connection.execute("CREATE TEMP TABLE init_temp_schema (id int)")
        connection.execute("SET LOCAL search_path = pg_temp")
        db.migrate(connection)
        db.migrate(connection)
        with patch.object(main, "connect", lambda: nullcontext(connection)):
            self.assertEqual(main.areas(), [])
            db.seed(connection)
            first = main.areas()[0]
            main.update(first["id"], main.Area(name="New name", color="#012345"))
            main.update(first["id"], main.Archive(archived=True))
            db.seed(connection)
            self.assertEqual(len(main.areas()), 4)
            self.assertEqual(len(main.areas(True)), 5)
            restored = main.update(first["id"], main.Archive(archived=False))
            self.assertEqual(restored["name"], "New name")
            self.assertEqual(restored["color"], "#012345")
            created = main.create(main.Area(name="  ORBIT ", color="#123456"))
            self.assertEqual(created["name"], "ORBIT")
            with self.assertRaises(ValueError):
                main.Area(name="   ", color="#123456")
            with self.assertRaises(ValueError):
                main.Area(name="ORBIT", color="wrong")
