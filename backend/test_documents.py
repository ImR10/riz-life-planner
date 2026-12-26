import unittest
from pathlib import Path
from uuid import uuid4
from fastapi.testclient import TestClient
from app.main import app
from app.db import connect
from test_support import setup_test_database

setUpModule = setup_test_database


class DocumentTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.area = self.client.post('/api/areas', json={'name': uuid4().hex, 'color': '#123456'}).json()
        self.path = f"/api/areas/{self.area['id']}/documents"

    def test_formatting_persistence_and_conflicting_edits(self):
        body = {'type': 'doc', 'content': [
            {'type': 'heading', 'attrs': {'level': 2}, 'content': [{'type': 'text', 'text': 'Meeting'}]},
            {'type': 'bulletList', 'content': [{'type': 'listItem', 'content': [
                {'type': 'paragraph', 'content': [{'type': 'text', 'text': 'Action', 'marks': [{'type': 'bold'}]}]},
                {'type': 'orderedList', 'content': [{'type': 'listItem', 'content': [{'type': 'paragraph'}]}]}
            ]}]}]}
        created = self.client.post(self.path, json={'title': 'Meeting', 'body': body})
        self.assertEqual(created.status_code, 201)
        note = created.json()
        endpoint = self.path + '/' + str(note['id'])
        updated = self.client.put(endpoint, json={'title': 'Updated', 'body': body, 'revision': 1})
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(self.client.put(endpoint, json={'title': 'Stale', 'body': body, 'revision': 1}).status_code, 409)
        with TestClient(app) as fresh:
            reopened = fresh.get(endpoint).json()
            self.assertEqual(reopened['body'], body)
            self.assertEqual(reopened['title'], 'Updated')
            self.assertEqual(reopened['revision'], 2)
        self.assertEqual(self.client.get('/api/areas/2147483647/documents/' + str(note['id'])).status_code, 404)

    def test_validation_and_archived_area(self):
        self.assertEqual(self.client.post(self.path, json={'title': '  '}).status_code, 422)
        malicious = {'type': 'doc', 'content': [{'type': 'paragraph', 'content': [
            {'type': 'text', 'text': 'link', 'marks': [{'type': 'link', 'attrs': {'href': 'javascript:alert(1)'}}]}]}]}
        self.assertEqual(self.client.post(self.path, json={'title': 'Unsafe', 'body': malicious}).status_code, 422)
        self.client.patch(f"/api/areas/{self.area['id']}", json={'archived': True})
        self.assertEqual(self.client.post(self.path, json={'title': 'Archived'}).status_code, 404)

    def test_repeat_safe_legacy_import_preserves_exact_text(self):
        original = 'Meeting <b>literal text</b>\r\n\nNext line\twith spacing'
        self.client.put(f"/api/areas/{self.area['id']}/notes", json={'content': original})
        migration = Path('migrations/012_note_documents.sql').read_text()
        import_sql = migration[migration.index('INSERT INTO note_documents'):]
        with connect() as db:
            db.execute(import_sql)
            db.execute(import_sql)
        notes = self.client.get(self.path).json()
        self.assertEqual(len(notes), 1)
        self.assertEqual(notes[0]['body']['content'][0]['content'][0]['text'], original)
        self.assertEqual(self.client.get(f"/api/areas/{self.area['id']}/notes").json()['content'], original)
