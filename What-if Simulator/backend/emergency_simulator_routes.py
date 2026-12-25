"""
Flask Blueprint for Member 4 — What-if Emergency Simulator.

STRICT INTEGRATION CONTRACT:
- Does NOT create a Flask app (`Flask(__name__)`) or call `app.run()`.
- Does NOT create a separate SQLite database file.
- Does NOT modify shared files (`app.py`, `database.py`, or navigation).

How the team lead registers this Blueprint in the shared Flask app:

    from backend.emergency_simulator_routes import emergency_simulator_bp
    app.register_blueprint(emergency_simulator_bp)

Database connection hook:
    When registering with the shared SQLite database, set `app.config["DB_PATH"]`
    to the team's single SQLite database path (or attach a callable
    `app.config["GET_DB_CONNECTION"]` that returns a `sqlite3.Connection` with
    `row_factory = sqlite3.Row`). Until configured, the Blueprint cleanly uses
    an in-memory fallback list so routes can still be tested immediately.
"""

from __future__ import annotations

import json
import sqlite3
import uuid
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional

from flask import Blueprint, current_app, jsonify, request

from .emergency_simulator_service import (
    SUPPORTED_SCENARIOS,
    calculate_simulation,
    validate_simulation_input,
)

emergency_simulator_bp = Blueprint(
    "emergency_simulator",
    __name__,
    url_prefix="/api/emergency-simulator",
)

# In-memory fallback store used ONLY when the shared DB isn't wired up yet.
_MEMORY_STORE: Dict[str, Dict[str, Any]] = {}


def _get_db_connection() -> Optional[sqlite3.Connection]:
    """
    Attempt to obtain a connection to the team's shared SQLite database via
    Flask app config. Returns None if not yet integrated.
    """
    get_conn: Optional[Callable[[], sqlite3.Connection]] = current_app.config.get(
        "GET_DB_CONNECTION"
    )
    if callable(get_conn):
        conn = get_conn()
        conn.row_factory = sqlite3.Row
        return conn

    db_path = current_app.config.get("DB_PATH")
    if db_path:
        conn = sqlite3.connect(db_path)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    return None


def _row_to_simulation(row: sqlite3.Row) -> Dict[str, Any]:
    """Convert a SQLite row from `emergency_simulations` into the API JSON shape."""
    return {
        "id": row["id"],
        "scenario_type": row["scenario_type"],
        "scenario_name": row["scenario_name"],
        "preset_id": row["preset_id"],
        "notes": row["notes"] or "",
        "inputs": {
            "scenario_type": row["scenario_type"],
            "scenario_name": row["scenario_name"],
            "preset_id": row["preset_id"],
            "notes": row["notes"] or "",
            "savings": row["savings"],
            "monthly_income": row["monthly_income"],
            "essential_expenses": row["essential_expenses"],
            "flexible_expenses": row["flexible_expenses"],
            "scenario_params": json.loads(row["scenario_params_json"]),
        },
        "results": json.loads(row["results_json"]),
        "breakdown": json.loads(row["breakdown_json"]),
        "suggestions": json.loads(row["suggestions_json"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def _save_record(record: Dict[str, Any], user_id: Optional[int] = None) -> Dict[str, Any]:
    """Persist a simulation record to the shared SQLite DB (or in-memory fallback)."""
    conn = _get_db_connection()
    if conn is None:
        _MEMORY_STORE[record["id"]] = record
        return record

    try:
        inputs = record["inputs"]
        results = record["results"]
        conn.execute(
            """
            INSERT INTO emergency_simulations (
                id, user_id, scenario_type, scenario_name, preset_id, notes,
                savings, monthly_income, essential_expenses, flexible_expenses,
                scenario_params_json, total_impact, available_buffer,
                net_balance, shortfall_amount, survival_runway_months,
                status, results_json, breakdown_json, suggestions_json,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["id"],
                user_id,
                inputs["scenario_type"],
                inputs["scenario_name"],
                inputs.get("preset_id"),
                inputs.get("notes", ""),
                inputs["savings"],
                inputs["monthly_income"],
                inputs["essential_expenses"],
                inputs["flexible_expenses"],
                json.dumps(inputs["scenario_params"]),
                results["total_impact"],
                results["available_buffer"],
                results["net_balance"],
                results["shortfall_amount"],
                results["survival_runway_months"],
                results["status"],
                json.dumps(results),
                json.dumps(record["breakdown"]),
                json.dumps(record["suggestions"]),
                record["created_at"],
                record["updated_at"],
            ),
        )
        conn.commit()
        return record
    finally:
        conn.close()


def _list_records(limit: int = 50, scenario_type: Optional[str] = None) -> List[Dict[str, Any]]:
    """Fetch saved simulations ordered newest first."""
    conn = _get_db_connection()
    if conn is None:
        items = list(_MEMORY_STORE.values())
        if scenario_type:
            items = [item for item in items if item["scenario_type"] == scenario_type]
        items.sort(key=lambda item: item["created_at"], reverse=True)
        return items[:limit]

    try:
        if scenario_type:
            rows = conn.execute(
                """
                SELECT * FROM emergency_simulations
                WHERE scenario_type = ?
                ORDER BY created_at DESC
                LIMIT ?
                """,
                (scenario_type, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT * FROM emergency_simulations
                ORDER BY created_at DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        return [_row_to_simulation(row) for row in rows]
    finally:
        conn.close()


def _get_record(sim_id: str) -> Optional[Dict[str, Any]]:
    """Fetch a single simulation record by ID."""
    conn = _get_db_connection()
    if conn is None:
        return _MEMORY_STORE.get(sim_id)

    try:
        row = conn.execute(
            "SELECT * FROM emergency_simulations WHERE id = ?",
            (sim_id,),
        ).fetchone()
        return _row_to_simulation(row) if row else None
    finally:
        conn.close()


def _update_record(record: Dict[str, Any]) -> bool:
    """Update an existing simulation record in DB or memory fallback."""
    conn = _get_db_connection()
    if conn is None:
        if record["id"] not in _MEMORY_STORE:
            return False
        _MEMORY_STORE[record["id"]] = record
        return True

    try:
        inputs = record["inputs"]
        results = record["results"]
        cursor = conn.execute(
            """
            UPDATE emergency_simulations
            SET scenario_type = ?, scenario_name = ?, preset_id = ?, notes = ?,
                savings = ?, monthly_income = ?, essential_expenses = ?, flexible_expenses = ?,
                scenario_params_json = ?, total_impact = ?, available_buffer = ?,
                net_balance = ?, shortfall_amount = ?, survival_runway_months = ?,
                status = ?, results_json = ?, breakdown_json = ?, suggestions_json = ?,
                updated_at = ?
            WHERE id = ?
            """,
            (
                inputs["scenario_type"],
                inputs["scenario_name"],
                inputs.get("preset_id"),
                inputs.get("notes", ""),
                inputs["savings"],
                inputs["monthly_income"],
                inputs["essential_expenses"],
                inputs["flexible_expenses"],
                json.dumps(inputs["scenario_params"]),
                results["total_impact"],
                results["available_buffer"],
                results["net_balance"],
                results["shortfall_amount"],
                results["survival_runway_months"],
                results["status"],
                json.dumps(results),
                json.dumps(record["breakdown"]),
                json.dumps(record["suggestions"]),
                record["updated_at"],
                record["id"],
            ),
        )
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def _delete_record(sim_id: str) -> bool:
    """Delete a simulation record by ID."""
    conn = _get_db_connection()
    if conn is None:
        return _MEMORY_STORE.pop(sim_id, None) is not None

    try:
        cursor = conn.execute(
            "DELETE FROM emergency_simulations WHERE id = ?",
            (sim_id,),
        )
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


@emergency_simulator_bp.route("/simulate", methods=["POST"])
def simulate():
    """
    Validate inputs, compute shortfall/runway/suggestions, and optionally persist.

    Body JSON:
        {
          "scenario_type": "crop_failure" | "medical_emergency" | "unexpected_expense" | "custom",
          "scenario_name": "Optional label",
          "savings": 30000,
          "monthly_income": 20000,
          "essential_expenses": 12000,
          "flexible_expenses": 4000,
          "scenario_params": { ... },
          "save": true,
          "notes": "Optional notes"
        }
    """
    payload = request.get_json(silent=True)
    if payload is None:
        return (
            jsonify({
                "success": False,
                "error": "Invalid or missing JSON body.",
                "field_errors": {"_general": "Request body must be valid JSON."},
            }),
            400,
        )

    normalized, errors = validate_simulation_input(payload)
    if errors or normalized is None:
        return (
            jsonify({
                "success": False,
                "error": "Validation failed. Please fix the highlighted fields.",
                "field_errors": errors,
            }),
            400,
        )

    simulation = calculate_simulation(normalized)
    should_save = bool(payload.get("save", False))
    now_iso = datetime.now(timezone.utc).isoformat()

    record: Dict[str, Any] = {
        "id": f"sim_{uuid.uuid4().hex[:12]}",
        "scenario_type": normalized["scenario_type"],
        "scenario_name": normalized["scenario_name"],
        "preset_id": normalized["preset_id"],
        "notes": normalized["notes"],
        "inputs": normalized,
        "results": simulation["results"],
        "breakdown": simulation["breakdown"],
        "suggestions": simulation["suggestions"],
        "created_at": now_iso,
        "updated_at": now_iso,
    }

    if should_save:
        user_id = payload.get("user_id")
        if user_id is not None:
            try:
                user_id = int(user_id)
            except (TypeError, ValueError):
                user_id = None
        _save_record(record, user_id=user_id)

    storage_mode = (
        "sqlite"
        if (callable(current_app.config.get("GET_DB_CONNECTION")) or current_app.config.get("DB_PATH"))
        else "memory"
    )

    return (
        jsonify({
            "success": True,
            "saved": should_save,
            "storage": storage_mode,
            "data": record,
        }),
        201 if should_save else 200,
    )


@emergency_simulator_bp.route("/simulations", methods=["GET"])
def list_simulations():
    """List saved simulations, optionally filtered by `scenario_type` and `limit`."""
    scenario_type = request.args.get("scenario_type", "").strip().lower() or None
    if scenario_type and scenario_type not in SUPPORTED_SCENARIOS:
        return (
            jsonify({
                "success": False,
                "error": f"Unsupported scenario_type filter: {scenario_type}",
            }),
            400,
        )

    try:
        limit = int(request.args.get("limit", 50))
        limit = max(1, min(limit, 200))
    except (TypeError, ValueError):
        limit = 50

    items = _list_records(limit=limit, scenario_type=scenario_type)
    return jsonify({
        "success": True,
        "count": len(items),
        "data": items,
    })


@emergency_simulator_bp.route("/simulations/<string:sim_id>", methods=["GET"])
def get_simulation(sim_id: str):
    """Retrieve full detail for a single saved simulation."""
    record = _get_record(sim_id)
    if record is None:
        return (
            jsonify({
                "success": False,
                "error": f"Simulation '{sim_id}' not found.",
            }),
            404,
        )
    return jsonify({"success": True, "data": record})


@emergency_simulator_bp.route("/simulations/<string:sim_id>", methods=["PUT"])
def update_simulation(sim_id: str):
    """Update a saved simulation's inputs/notes and recalculate results."""
    existing = _get_record(sim_id)
    if existing is None:
        return (
            jsonify({
                "success": False,
                "error": f"Simulation '{sim_id}' not found.",
            }),
            404,
        )

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return (
            jsonify({
                "success": False,
                "error": "Request body must be valid JSON.",
            }),
            400,
        )

    # Merge incoming fields on top of existing inputs so partial updates work cleanly.
    merged: Dict[str, Any] = dict(existing["inputs"])
    for key in (
        "scenario_type",
        "scenario_name",
        "preset_id",
        "notes",
        "savings",
        "monthly_income",
        "essential_expenses",
        "flexible_expenses",
    ):
        if key in payload:
            merged[key] = payload[key]

    if "scenario_params" in payload and isinstance(payload["scenario_params"], dict):
        merged_params = dict(existing["inputs"].get("scenario_params", {}))
        merged_params.update(payload["scenario_params"])
        merged["scenario_params"] = merged_params

    normalized, errors = validate_simulation_input(merged)
    if errors or normalized is None:
        return (
            jsonify({
                "success": False,
                "error": "Validation failed.",
                "field_errors": errors,
            }),
            400,
        )

    recalculated = calculate_simulation(normalized)
    updated_record: Dict[str, Any] = {
        "id": sim_id,
        "scenario_type": normalized["scenario_type"],
        "scenario_name": normalized["scenario_name"],
        "preset_id": normalized["preset_id"],
        "notes": normalized["notes"],
        "inputs": normalized,
        "results": recalculated["results"],
        "breakdown": recalculated["breakdown"],
        "suggestions": recalculated["suggestions"],
        "created_at": existing["created_at"],
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }

    _update_record(updated_record)
    return jsonify({"success": True, "data": updated_record})


@emergency_simulator_bp.route("/simulations/<string:sim_id>", methods=["DELETE"])
def delete_simulation(sim_id: str):
    """Delete a saved simulation by ID."""
    deleted = _delete_record(sim_id)
    if not deleted:
        return (
            jsonify({
                "success": False,
                "error": f"Simulation '{sim_id}' not found.",
            }),
            404,
        )
    return jsonify({
        "success": True,
        "deleted_id": sim_id,
        "message": "Simulation deleted successfully.",
    })
