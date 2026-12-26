import unittest
from uuid import uuid4
from fastapi.testclient import TestClient
from app.main import app
from app.db import connect
from test_support import setup_test_database

setUpModule = setup_test_database


class NotesTests(unittest.TestCase):
    def test_notes_persist_and_survive_archiving(self):
        with TestClient(app) as client:
            area = client.post('/api/areas', json={'name': uuid4().hex, 'color': '#123456'}).json()
            path = f"/api/areas/{area['id']}/notes"
            self.assertEqual(client.get(path).json()['content'], '')
            self.assertEqual(client.put(path, json={'content': 'Meeting notes'}).status_code, 200)
            with connect() as db:
                self.assertEqual(db.execute('SELECT content FROM area_notes WHERE area_id=%s',
                                            (area['id'],)).fetchone()['content'], 'Meeting notes')
            client.patch(f"/api/areas/{area['id']}", json={'archived': True})
            self.assertEqual(client.put(path, json={'content': 'overwrite'}).status_code, 404)
            client.patch(f"/api/areas/{area['id']}", json={'archived': False})
            self.assertEqual(client.get(path).json()['content'], 'Meeting notes')
            self.assertEqual(client.put(path, json={'content': 'x' * 100001}).status_code, 422)
