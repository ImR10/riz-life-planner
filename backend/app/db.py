import argparse
import os
from getpass import getpass
from pathlib import Path

import psycopg
from dotenv import load_dotenv
from psycopg.conninfo import conninfo_to_dict
from psycopg.rows import dict_row

ROOT = Path(__file__).resolve().parents[1]
if os.getenv("VERCEL") != "1":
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
        raise psycopg.OperationalError("Set the DATABASE_URL environment variable")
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


def preview_database_url():
    url = getpass("Paste the direct Neon URL for riz_planner_preview (hidden): ").strip()
    try:
        options = conninfo_to_dict(url)
    except psycopg.ProgrammingError:
        options = {}
    host = options.get("host", "")
    if (options.get("dbname") != "riz_planner_preview"
            or not host.endswith(".neon.tech") or "," in host or "-pooler" in host
            or options.get("hostaddr")
            or options.get("sslmode") not in {"require", "verify-ca", "verify-full"}):
        raise SystemExit("Use the direct TLS connection for a separate Neon database named riz_planner_preview.")
    return url


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", action="store_true")
    parser.add_argument("--preview", action="store_true", help="Prompt for a dedicated Neon preview database")
    args = parser.parse_args()
    if args.preview:
        os.environ["DATABASE_URL"] = preview_database_url()
    with connect() as db:
        migrate(db)
        if args.seed:
            seed(db)
