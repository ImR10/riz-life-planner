import argparse
import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv
from psycopg.rows import dict_row

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")

STARTERS = [
    ("rivet", "Rivet", "#3565d6"),
    ("dorm", "dormOS", "#8152cb"),
    ("cs", "CS Stuff", "#0a7998"),
    ("fitness", "Activity", "#bc541d"),
    ("prayer", "Prayer", "#a36a08"),
]


def connect():
    url = os.getenv("DATABASE_URL")
    if not url:
        raise psycopg.OperationalError("Set DATABASE_URL in backend/.env")
    return psycopg.connect(url, connect_timeout=4, row_factory=dict_row)


def migrate(db):
    db.execute("SELECT pg_advisory_xact_lock(724310)")
    db.execute("CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY)")
    for path in sorted((ROOT / "migrations").glob("*.sql")):
        if not db.execute("SELECT 1 FROM schema_migrations WHERE version=%s",
                          (path.name,)).fetchone():
            db.execute(path.read_text(encoding="utf8"))
            db.execute("INSERT INTO schema_migrations VALUES (%s)", (path.name,))


def seed(db):
    with db.cursor() as cursor:
        cursor.executemany(
            """INSERT INTO areas (starter_key, name, color)
               VALUES (%s, %s, %s) ON CONFLICT DO NOTHING""", STARTERS)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", action="store_true")
    args = parser.parse_args()
    with connect() as db:
        migrate(db)
        if args.seed:
            seed(db)
