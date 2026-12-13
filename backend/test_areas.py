"""Run with python -m unittest test_areas against local PostgreSQL."""

import unittest
from contextlib import nullcontext
from unittest.mock import patch

from app import db, main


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
