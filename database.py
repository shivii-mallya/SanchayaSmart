"""
Shared SQLite database initializer for Sanchaya Smart.

Uses a single SQLite database file (`sanchaya_smart.db` by default, or the
`SANCHAYA_DB_PATH` / `DATABASE_PATH` environment variable) and executes the
existing module schemas from:
  - savings-jar/backend/savings_schema.sql
  - What-if Simulator/docs/emergency_simulator_schema.sql
plus tables for the Seasonal Income & Expense Planner (`/api/planner/state`).
"""

from __future__ import annotations

import os
import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BASE_DIR / "sanchaya_smart.db"


def get_db_path() -> str:
    """Return the configured path to the shared SQLite database."""
    return (
        os.environ.get("SANCHAYA_DB_PATH")
        or os.environ.get("DATABASE_PATH")
        or str(DEFAULT_DB_PATH)
    )


def get_db_connection(db_path: str | None = None) -> sqlite3.Connection:
    """Open a SQLite connection with Row factory and foreign keys enabled."""
    target = db_path or get_db_path()
    conn = sqlite3.connect(target)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


PLANNER_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS planner_transactions (
    id INTEGER PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    title TEXT NOT NULL,
    amount REAL NOT NULL CHECK (amount > 0),
    category TEXT NOT NULL,
    date TEXT NOT NULL,
    frequency TEXT NOT NULL DEFAULT 'regular',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS planner_config (
    config_key TEXT PRIMARY KEY,
    config_json TEXT NOT NULL,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
"""


def init_db(db_path: str | None = None) -> str:
    """Create all tables in the shared SQLite database if they do not exist."""
    target = db_path or get_db_path()
    conn = get_db_connection(target)
    try:
        savings_schema = BASE_DIR / "savings-jar" / "backend" / "savings_schema.sql"
        if savings_schema.exists():
            conn.executescript(savings_schema.read_text(encoding="utf-8"))

        sim_schema = (
            BASE_DIR / "What-if Simulator" / "docs" / "emergency_simulator_schema.sql"
        )
        if sim_schema.exists():
            conn.executescript(sim_schema.read_text(encoding="utf-8"))

        conn.executescript(PLANNER_SCHEMA_SQL)
        conn.commit()
        return target
    finally:
        conn.close()


if __name__ == "__main__":
    path = init_db()
    print(f"Initialized Sanchaya Smart database at: {path}")
