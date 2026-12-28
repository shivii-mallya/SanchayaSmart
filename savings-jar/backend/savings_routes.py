"""
Flask Blueprint for Goal Savings Jar (Module 3).

Integrated with the shared Sanchaya Smart SQLite database via Flask app config
(`GET_DB_CONNECTION` or `DB_PATH`, falling back to `DATABASE_PATH` env var).
Reuses `savings_service.py` for validation and calculations and preserves all
existing route paths.
"""

from __future__ import annotations

import os
import sqlite3
from datetime import datetime, timezone
from typing import Callable, Optional

from flask import Blueprint, current_app, jsonify, request

try:
    from .savings_db import get_db_connection as _default_conn
    from .savings_service import (
        calculate_progress,
        calculate_remaining,
        validate_contribution,
        validate_goal,
    )
except ImportError:
    from savings_db import get_db_connection as _default_conn
    from savings_service import (
        calculate_progress,
        calculate_remaining,
        validate_contribution,
        validate_goal,
    )

DATABASE_PATH = os.environ.get("DATABASE_PATH")

savings_bp = Blueprint("savings", __name__)


def _get_conn() -> Optional[sqlite3.Connection]:
    get_conn_fn: Optional[Callable[[], sqlite3.Connection]] = current_app.config.get(
        "GET_DB_CONNECTION"
    )
    if callable(get_conn_fn):
        conn = get_conn_fn()
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    db_path = (
        current_app.config.get("DB_PATH")
        or os.environ.get("SANCHAYA_DB_PATH")
        or os.environ.get("DATABASE_PATH")
        or DATABASE_PATH
    )
    if db_path:
        return _default_conn(db_path)

    return None


def _ensure_tables(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS savings_goals (
            goal_id INTEGER PRIMARY KEY,
            goal_name TEXT NOT NULL,
            target_amount REAL NOT NULL,
            target_date TEXT NOT NULL,
            created_at TEXT
        );

        CREATE TABLE IF NOT EXISTS savings_contributions (
            contribution_id INTEGER PRIMARY KEY,
            goal_id INTEGER NOT NULL,
            amount REAL NOT NULL,
            contribution_date TEXT NOT NULL,
            FOREIGN KEY (goal_id)
                REFERENCES savings_goals(goal_id)
                ON DELETE CASCADE
        );
        """
    )


def _goal_row_to_dict(conn: sqlite3.Connection, row: sqlite3.Row) -> dict:
    total_row = conn.execute(
        "SELECT COALESCE(SUM(amount), 0) AS total_saved FROM savings_contributions WHERE goal_id = ?",
        (row["goal_id"],),
    ).fetchone()
    saved = float(total_row["total_saved"]) if total_row else 0.0
    target = float(row["target_amount"])
    return {
        "id": row["goal_id"],
        "goal_id": row["goal_id"],
        "name": row["goal_name"],
        "goal_name": row["goal_name"],
        "target": target,
        "target_amount": target,
        "saved": round(saved, 2),
        "remaining": round(calculate_remaining(saved, target), 2),
        "progress": round(calculate_progress(saved, target), 2),
        "date": row["target_date"],
        "target_date": row["target_date"],
        "created_at": row["created_at"],
    }


def _fetch_all_history(conn: sqlite3.Connection) -> list[dict]:
    rows = conn.execute(
        """
        SELECT c.contribution_id, c.goal_id, g.goal_name, c.amount, c.contribution_date
        FROM savings_contributions c
        JOIN savings_goals g ON g.goal_id = c.goal_id
        ORDER BY c.contribution_id DESC
        """
    ).fetchall()
    return [
        {
            "id": r["contribution_id"],
            "contribution_id": r["contribution_id"],
            "goal_id": r["goal_id"],
            "name": r["goal_name"],
            "goal_name": r["goal_name"],
            "amount": float(r["amount"]),
            "date": r["contribution_date"],
            "contribution_date": r["contribution_date"],
        }
        for r in rows
    ]


# View all savings goals (plus full contribution history)
@savings_bp.route("/api/savings/goals", methods=["GET"])
def get_goals():
    conn = _get_conn()
    if conn is None:
        return jsonify({
            "message": "Savings goals API is ready",
            "goals": [],
            "history": [],
            "storage": "none",
        })

    try:
        _ensure_tables(conn)
        rows = conn.execute(
            "SELECT * FROM savings_goals ORDER BY goal_id DESC"
        ).fetchall()
        goals = [_goal_row_to_dict(conn, r) for r in rows]
        history = _fetch_all_history(conn)
        total_saved = round(sum(g["saved"] for g in goals), 2)
        completed = sum(1 for g in goals if g["saved"] >= g["target"])
        return jsonify({
            "message": "Savings goals loaded",
            "goals": goals,
            "history": history,
            "summary": {
                "total_saved": total_saved,
                "goal_count": len(goals),
                "completed_goals": completed,
            },
            "storage": "sqlite",
        })
    finally:
        conn.close()


# Create a savings goal
@savings_bp.route("/api/savings/goals", methods=["POST"])
def create_goal():
    data = request.get_json(silent=True) or {}

    name = str(data.get("goal_name") or data.get("name") or "").strip()
    try:
        target = float(data.get("target_amount", data.get("target", 0)))
    except (TypeError, ValueError):
        return jsonify({"error": "Target amount must be a valid number."}), 400
    date = str(data.get("target_date") or data.get("date") or "").strip()

    error = validate_goal(name, target, date)
    if error:
        return jsonify({"error": error}), 400

    conn = _get_conn()
    created_at = datetime.now(timezone.utc).isoformat()
    if conn is None:
        return jsonify({
            "message": "Goal details validated successfully",
            "goal_name": name,
            "target_amount": target,
            "target_date": date,
        }), 201

    try:
        _ensure_tables(conn)
        requested_id = data.get("goal_id") or data.get("id")
        if requested_id is not None:
            try:
                requested_id = int(requested_id)
            except (TypeError, ValueError):
                requested_id = None

        if requested_id is not None:
            conn.execute(
                """
                INSERT OR REPLACE INTO savings_goals (goal_id, goal_name, target_amount, target_date, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (requested_id, name, round(target, 2), date, created_at),
            )
            goal_id = requested_id
        else:
            cursor = conn.execute(
                """
                INSERT INTO savings_goals (goal_name, target_amount, target_date, created_at)
                VALUES (?, ?, ?, ?)
                """,
                (name, round(target, 2), date, created_at),
            )
            goal_id = cursor.lastrowid

        # Optional initial saved amount when syncing offline-created goals
        initial_saved = data.get("saved")
        if initial_saved is not None:
            try:
                init_amt = float(initial_saved)
            except (TypeError, ValueError):
                init_amt = 0.0
            if init_amt > 0:
                existing_sum = conn.execute(
                    "SELECT COALESCE(SUM(amount), 0) AS s FROM savings_contributions WHERE goal_id = ?",
                    (goal_id,),
                ).fetchone()["s"]
                if float(existing_sum) == 0:
                    conn.execute(
                        """
                        INSERT INTO savings_contributions (goal_id, amount, contribution_date)
                        VALUES (?, ?, ?)
                        """,
                        (goal_id, round(init_amt, 2), datetime.now(timezone.utc).strftime("%Y-%m-%d")),
                    )

        conn.commit()
        row = conn.execute("SELECT * FROM savings_goals WHERE goal_id = ?", (goal_id,)).fetchone()
        goal = _goal_row_to_dict(conn, row)
        return jsonify({
            "message": "Goal created successfully",
            "goal": goal,
            "goal_id": goal["goal_id"],
            "goal_name": goal["goal_name"],
            "target_amount": goal["target_amount"],
            "target_date": goal["target_date"],
        }), 201
    finally:
        conn.close()


# Add savings contribution
@savings_bp.route(
    "/api/savings/goals/<int:goal_id>/contributions",
    methods=["POST"],
)
def add_contribution(goal_id: int):
    data = request.get_json(silent=True) or {}

    try:
        amount = float(data.get("amount", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Contribution must be a valid number."}), 400

    error = validate_contribution(amount)
    if error:
        return jsonify({"error": error}), 400

    contrib_date = str(
        data.get("contribution_date")
        or data.get("date")
        or datetime.now(timezone.utc).strftime("%Y-%m-%d")
    ).strip()

    conn = _get_conn()
    if conn is None:
        return jsonify({
            "message": "Contribution validated successfully",
            "goal_id": goal_id,
            "amount": amount,
        }), 201

    try:
        _ensure_tables(conn)
        goal_row = conn.execute(
            "SELECT * FROM savings_goals WHERE goal_id = ?", (goal_id,)
        ).fetchone()
        if goal_row is None:
            return jsonify({"error": "Savings goal not found."}), 404

        cursor = conn.execute(
            """
            INSERT INTO savings_contributions (goal_id, amount, contribution_date)
            VALUES (?, ?, ?)
            """,
            (goal_id, round(amount, 2), contrib_date),
        )
        conn.commit()
        goal = _goal_row_to_dict(conn, goal_row)
        return jsonify({
            "message": "Contribution recorded successfully",
            "contribution": {
                "id": cursor.lastrowid,
                "contribution_id": cursor.lastrowid,
                "goal_id": goal_id,
                "name": goal["name"],
                "amount": round(amount, 2),
                "date": contrib_date,
            },
            "goal": goal,
            "goal_id": goal_id,
            "amount": round(amount, 2),
        }), 201
    finally:
        conn.close()


# Calculate savings progress
@savings_bp.route("/api/savings/progress", methods=["POST"])
def savings_progress():
    data = request.get_json(silent=True) or {}

    try:
        saved = float(data.get("saved", 0))
        target = float(data.get("target", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid amounts"}), 400

    if saved < 0 or target <= 0:
        return jsonify({"error": "Invalid amounts"}), 400

    return jsonify({
        "progress": calculate_progress(saved, target),
        "remaining": calculate_remaining(saved, target),
    })


# Edit a savings goal
@savings_bp.route(
    "/api/savings/goals/<int:goal_id>",
    methods=["PUT"],
)
def update_goal(goal_id: int):
    data = request.get_json(silent=True) or {}

    conn = _get_conn()
    if conn is None:
        return jsonify({
            "message": "Goal update request received",
            "goal_id": goal_id,
            "data": data,
        })

    try:
        _ensure_tables(conn)
        existing = conn.execute(
            "SELECT * FROM savings_goals WHERE goal_id = ?", (goal_id,)
        ).fetchone()
        if existing is None:
            return jsonify({"error": "Savings goal not found."}), 404

        name = str(data.get("goal_name") or data.get("name") or existing["goal_name"]).strip()
        try:
            target = float(data.get("target_amount", data.get("target", existing["target_amount"])))
        except (TypeError, ValueError):
            return jsonify({"error": "Target amount must be a valid number."}), 400
        date = str(data.get("target_date") or data.get("date") or existing["target_date"]).strip()

        error = validate_goal(name, target, date)
        if error:
            return jsonify({"error": error}), 400

        conn.execute(
            """
            UPDATE savings_goals
            SET goal_name = ?, target_amount = ?, target_date = ?
            WHERE goal_id = ?
            """,
            (name, round(target, 2), date, goal_id),
        )
        conn.commit()
        updated = conn.execute(
            "SELECT * FROM savings_goals WHERE goal_id = ?", (goal_id,)
        ).fetchone()
        return jsonify({
            "message": "Goal updated successfully",
            "goal_id": goal_id,
            "goal": _goal_row_to_dict(conn, updated),
        })
    finally:
        conn.close()


# Delete a savings goal
@savings_bp.route(
    "/api/savings/goals/<int:goal_id>",
    methods=["DELETE"],
)
def delete_goal(goal_id: int):
    conn = _get_conn()
    if conn is None:
        return jsonify({
            "message": "Goal delete request received",
            "goal_id": goal_id,
        })

    try:
        _ensure_tables(conn)
        cursor = conn.execute("DELETE FROM savings_goals WHERE goal_id = ?", (goal_id,))
        conn.commit()
        if cursor.rowcount == 0:
            return jsonify({"error": "Savings goal not found."}), 404
        return jsonify({
            "message": "Goal deleted successfully",
            "goal_id": goal_id,
        })
    finally:
        conn.close()


# View contribution history for a goal
@savings_bp.route(
    "/api/savings/goals/<int:goal_id>/history",
    methods=["GET"],
)
def get_history(goal_id: int):
    conn = _get_conn()
    if conn is None:
        return jsonify({
            "goal_id": goal_id,
            "history": [],
        })

    try:
        _ensure_tables(conn)
        rows = conn.execute(
            """
            SELECT c.contribution_id, c.goal_id, g.goal_name, c.amount, c.contribution_date
            FROM savings_contributions c
            JOIN savings_goals g ON g.goal_id = c.goal_id
            WHERE c.goal_id = ?
            ORDER BY c.contribution_id DESC
            """,
            (goal_id,),
        ).fetchall()
        history = [
            {
                "id": r["contribution_id"],
                "contribution_id": r["contribution_id"],
                "goal_id": r["goal_id"],
                "name": r["goal_name"],
                "amount": float(r["amount"]),
                "date": r["contribution_date"],
            }
            for r in rows
        ]
        return jsonify({
            "goal_id": goal_id,
            "history": history,
        })
    finally:
        conn.close()
