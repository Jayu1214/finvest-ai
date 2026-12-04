import sqlite3
from pathlib import Path
from app.core.config import settings

DB_PATH = settings.DATABASE_URL.replace("sqlite:///", "")
SCHEMA_FILE = Path(__file__).parent / "schema.sql"


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_connection()
    schema_sql = SCHEMA_FILE.read_text(encoding="utf-8")
    conn.executescript(schema_sql)
    conn.commit()
    conn.close()
