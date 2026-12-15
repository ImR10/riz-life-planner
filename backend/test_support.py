import os
import unittest
from unittest.mock import patch

from app import db

# Fixed local test endpoint. Never derive this from the app's .env.
TEST_URL = "postgresql://planner_test:disposable_test_only@127.0.0.1:55432/planner_test"


def setup_test_database():
    env = patch.dict(os.environ, DATABASE_URL=TEST_URL)
    env.start()
    unittest.addModuleCleanup(env.stop)
    with db.connect() as connection:
        identity = connection.execute(
            "SELECT current_database() AS db, current_user AS role"
        ).fetchone()
        if identity != {"db": "planner_test", "role": "planner_test"}:
            raise RuntimeError("Refusing to migrate or test a non-test database")
        db.migrate(connection)
