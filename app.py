"""
Unified Flask application for Sanchaya Smart.

Serves the installable bilingual PWA frontend and integrates all five modules
onto a single origin and shared SQLite database (`sanchaya_smart.db`):
  1. Scheme Finder & Spam Detector (`/api/schemes`, `/api/scam-check`)
  2. Goal Savings Jar (`/api/savings/*` via `savings_bp`)
  3. What-if Emergency Simulator (`/api/emergency-simulator/*` via `emergency_simulator_bp`)
  4. Seasonal Income & Expense Planner (`/api/planner/*` using `planner_backend.py`)
  5. Finance Explained (static bilingual + offline module with Web Speech API)
"""

from __future__ import annotations

import importlib.util
import json
import os
import re
import sys
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from flask import Flask, jsonify, redirect, request, send_from_directory
from flask_cors import CORS

from database import get_db_connection, get_db_path, init_db

BASE_DIR = Path(__file__).resolve().parent


def _load_module_from_path(module_name: str, file_path: Path):
    spec = importlib.util.spec_from_file_location(module_name, str(file_path))
    if spec is None or spec.loader is None:
        raise ImportError(f"Could not load module {module_name} from {file_path}")
    module = importlib.util.module_from_spec(spec)
    sys.modules[module_name] = module
    spec.loader.exec_module(module)
    return module


def _load_emergency_simulator_bp():
    """Import the existing What-if Simulator Blueprint preserving package imports."""
    sim_backend_dir = BASE_DIR / "What-if Simulator" / "backend"
    pkg_name = "sanchaya_sim_backend"
    if pkg_name not in sys.modules:
        import types

        pkg = types.ModuleType(pkg_name)
        pkg.__path__ = [str(sim_backend_dir)]
        sys.modules[pkg_name] = pkg

    _load_module_from_path(
        f"{pkg_name}.emergency_simulator_service",
        sim_backend_dir / "emergency_simulator_service.py",
    )
    routes_mod = _load_module_from_path(
        f"{pkg_name}.emergency_simulator_routes",
        sim_backend_dir / "emergency_simulator_routes.py",
    )
    return routes_mod.emergency_simulator_bp


def _load_savings_bp():
    """Import the existing Goal Savings Jar Blueprint preserving sibling imports."""
    savings_dir = str(BASE_DIR / "savings-jar" / "backend")
    if savings_dir not in sys.path:
        sys.path.insert(0, savings_dir)
    routes_mod = _load_module_from_path(
        "sanchaya_savings_routes",
        BASE_DIR / "savings-jar" / "backend" / "savings_routes.py",
    )
    return routes_mod.savings_bp


planner_backend = _load_module_from_path(
    "sanchaya_planner_backend",
    BASE_DIR / "income and expense" / "planner_backend.py",
)

SCHEMES_PATH = BASE_DIR / "SchemeFinder & SpamDetector" / "schemes.json"


def _load_schemes() -> list[dict[str, Any]]:
    if not SCHEMES_PATH.exists():
        return []
    return json.loads(SCHEMES_PATH.read_text(encoding="utf-8"))


def create_app() -> Flask:
    app = Flask(__name__, static_folder=None)
    CORS(app)

    db_path = init_db(get_db_path())
    app.config["DB_PATH"] = db_path
    app.config["GET_DB_CONNECTION"] = lambda: get_db_connection(db_path)

    # Register existing module Blueprints
    app.register_blueprint(_load_savings_bp())
    app.register_blueprint(_load_emergency_simulator_bp())

    # ------------------------------------------------------------------
    # Health & Core APIs
    # ------------------------------------------------------------------
    @app.route("/api/health", methods=["GET"])
    def health_check():
        conn = get_db_connection(db_path)
        try:
            goals_count = conn.execute("SELECT COUNT(*) FROM savings_goals").fetchone()[0]
            tx_count = conn.execute("SELECT COUNT(*) FROM planner_transactions").fetchone()[0]
            sim_count = conn.execute("SELECT COUNT(*) FROM emergency_simulations").fetchone()[0]
        finally:
            conn.close()

        return jsonify({
            "status": "healthy",
            "application": "Sanchaya Smart",
            "database": "sqlite",
            "counts": {
                "savings_goals": goals_count,
                "planner_transactions": tx_count,
                "simulations": sim_count,
                "schemes": len(_load_schemes()),
            },
        })

    # ------------------------------------------------------------------
    # Module 1: Scheme Finder API
    # ------------------------------------------------------------------
    @app.route("/api/schemes", methods=["GET"])
    def get_schemes():
        schemes = _load_schemes()
        return jsonify({
            "success": True,
            "count": len(schemes),
            "schemes": schemes,
        })

    # ------------------------------------------------------------------
    # Module 2: Spam & Fraud Detector API (matches client-side rules)
    # ------------------------------------------------------------------
    @app.route("/api/scam-check", methods=["POST"])
    def check_scam():
        data = request.get_json(silent=True) or {}
        raw_message = str(data.get("message") or "")
        message = raw_message.lower().strip()
        if not message:
            return jsonify({"error": "Please enter a message to check."}), 400

        warning_codes: list[str] = []

        if any(k in message for k in ("otp", "one time password", "password", "pin")):
            warning_codes.append("otp")
        if any(k in message for k in ("pay", "payment", "send money", "transfer", "fee", "processing charge")):
            warning_codes.append("payment")
        if any(k in message for k in ("urgent", "immediately", "act now", "within 24 hours", "account will be blocked", "account will be closed")):
            warning_codes.append("urgency")

        links = re.findall(r"https?://[^\s]+", message)
        if links:
            suspicious_link = False
            for link in links:
                try:
                    hostname = (urlparse(link).hostname or "").lower()
                    if not hostname or (not hostname.endswith(".gov.in") and hostname != "gov.in"):
                        suspicious_link = True
                except ValueError:
                    suspicious_link = True
            if suspicious_link:
                warning_codes.append("link")

        if any(k in message for k in ("you won", "you have won", "free money", "guaranteed cash", "claim your prize", "lucky winner")):
            warning_codes.append("prize")
        if any(k in message for k in ("government scheme", "government grant", "pm scheme", "ministry", "aadhaar update")):
            warning_codes.append("gov_claim")

        if len(warning_codes) >= 3:
            level = "danger"
        elif len(warning_codes) >= 1:
            level = "warning"
        else:
            level = "safe"

        return jsonify({
            "success": True,
            "level": level,
            "warningCodes": warning_codes,
            "warningCount": len(warning_codes),
        })

    # ------------------------------------------------------------------
    # Module 4B: Seasonal Income & Expense Planner API
    # ------------------------------------------------------------------
    @app.route("/api/planner/state", methods=["GET"])
    def get_planner_state():
        conn = get_db_connection(db_path)
        try:
            rows = conn.execute(
                "SELECT id, type, title, amount, category, date, frequency FROM planner_transactions ORDER BY date DESC, id DESC"
            ).fetchall()
            cfg_row = conn.execute(
                "SELECT config_json FROM planner_config WHERE config_key = 'seasonal_config'"
            ).fetchone()
            transactions = [dict(r) for r in rows]
            seasonal_config = (
                json.loads(cfg_row["config_json"])
                if cfg_row
                else planner_backend.DEFAULT_SEASONAL_CONFIG
            )
            has_data = bool(transactions) or cfg_row is not None
            return jsonify({
                "hasData": has_data,
                "transactions": transactions,
                "seasonalConfig": seasonal_config,
            })
        finally:
            conn.close()

    @app.route("/api/planner/state", methods=["PUT"])
    def put_planner_state():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return jsonify({"error": "Invalid JSON body."}), 400

        raw_txs = payload.get("transactions", [])
        if not isinstance(raw_txs, list):
            return jsonify({"error": "transactions must be a list."}), 400

        validated = []
        for idx, item in enumerate(raw_txs):
            try:
                norm = planner_backend.validate_transaction(item)
                if norm["id"] is None:
                    norm["id"] = idx + 1
                validated.append(norm)
            except ValueError as exc:
                return jsonify({"error": f"Transaction #{idx + 1}: {exc}"}), 400

        cfg = payload.get("seasonalConfig")
        if not isinstance(cfg, dict):
            cfg = planner_backend.DEFAULT_SEASONAL_CONFIG

        conn = get_db_connection(db_path)
        try:
            conn.execute("DELETE FROM planner_transactions")
            conn.executemany(
                """
                INSERT INTO planner_transactions (id, type, title, amount, category, date, frequency)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        int(t["id"]),
                        t["type"],
                        t["title"],
                        t["amount"],
                        t["category"],
                        t["date"],
                        t["frequency"],
                    )
                    for t in validated
                ],
            )
            conn.execute(
                """
                INSERT OR REPLACE INTO planner_config (config_key, config_json, updated_at)
                VALUES ('seasonal_config', ?, CURRENT_TIMESTAMP)
                """,
                (json.dumps(cfg),),
            )
            conn.commit()
            return jsonify({
                "success": True,
                "count": len(validated),
                "hasData": True,
            })
        finally:
            conn.close()

    @app.route("/api/planner/summary", methods=["GET"])
    def get_planner_summary():
        year_month = request.args.get("period", "ALL").strip() or "ALL"
        conn = get_db_connection(db_path)
        try:
            rows = conn.execute(
                "SELECT id, type, title, amount, category, date, frequency FROM planner_transactions"
            ).fetchall()
            transactions = [dict(r) for r in rows]
            summary = planner_backend.calculate_summary(transactions, year_month)
            return jsonify(summary)
        finally:
            conn.close()

    # ------------------------------------------------------------------
    # Clean shortcut routes for modules
    # ------------------------------------------------------------------
    @app.route("/scheme-finder")
    def shortcut_schemes():
        return redirect("/SchemeFinder%20%26%20SpamDetector/index.html#schemes")

    @app.route("/spam-detector")
    def shortcut_spam():
        return redirect("/SchemeFinder%20%26%20SpamDetector/index.html#scam")

    @app.route("/savings-jar")
    def shortcut_savings():
        return redirect("/savings-jar/index.html")

    @app.route("/simulator")
    def shortcut_simulator():
        return redirect("/What-if%20Simulator/frontend/emergency_simulator.html")

    @app.route("/planner")
    def shortcut_planner():
        return redirect("/income%20and%20expense/index.html")

    @app.route("/finance-explained")
    def shortcut_finance():
        return redirect("/Finance_explained/finance_explained_home.html")

    # ------------------------------------------------------------------
    # Static Frontend & PWA File Serving (same-origin)
    # ------------------------------------------------------------------
    @app.route("/")
    def index():
        return send_from_directory(str(BASE_DIR), "index.html")

    @app.route("/sw.js")
    def service_worker():
        resp = send_from_directory(str(BASE_DIR), "sw.js", mimetype="application/javascript")
        resp.headers["Service-Worker-Allowed"] = "/"
        resp.headers["Cache-Control"] = "no-cache"
        return resp

    @app.route("/manifest.webmanifest")
    def web_manifest():
        resp = send_from_directory(
            str(BASE_DIR), "manifest.webmanifest", mimetype="application/manifest+json"
        )
        resp.headers["Cache-Control"] = "no-cache"
        return resp

    @app.route("/<path:filename>")
    def serve_static(filename: str):
        # Prevent serving backend Python source, DB files, or hidden files
        normalized = filename.replace("\\", "/")
        parts = [p for p in normalized.split("/") if p]
        if any(p.startswith(".") for p in parts):
            return jsonify({"error": "Not found"}), 404
        lower = normalized.lower()
        if lower.endswith((".py", ".db", ".sqlite", ".sqlite3", ".sql", ".env", ".pyc")):
            return jsonify({"error": "Not found"}), 404
        if lower.startswith("schemeFinder & spamdetector/backend/".lower()):
            return jsonify({"error": "Not found"}), 404
        if lower.startswith("savings-jar/backend/"):
            return jsonify({"error": "Not found"}), 404
        if lower.startswith("what-if simulator/backend/"):
            return jsonify({"error": "Not found"}), 404

        target = BASE_DIR / normalized
        if target.is_dir():
            idx = target / "index.html"
            if idx.exists():
                return send_from_directory(str(target), "index.html")
            return jsonify({"error": "Not found"}), 404
        if not target.is_file():
            return jsonify({"error": "Not found"}), 404

        return send_from_directory(str(BASE_DIR), normalized)

    return app


app = create_app()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    print(f"Sanchaya Smart running at http://127.0.0.1:{port}")
    app.run(host="127.0.0.1", port=port, debug=False)
