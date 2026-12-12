from flask import Blueprint, request, jsonify
from savings_db import get_db_connection

from savings_service import (
    validate_goal,
    calculate_progress,
    calculate_remaining,
    validate_contribution
)

import os
DATABASE_PATH=os.environ.get("DATABASE_PATH")

savings_bp = Blueprint("savings", __name__)

# View all savings goals
@savings_bp.route("/api/savings/goals", methods=["GET"])
def get_goals():
    return jsonify({
        "message": "Savings goals API is ready"
    })

# Create a savings goal
@savings_bp.route("/api/savings/goals", methods=["POST"])
def create_goal():
    data = request.get_json() or {}

    name = data.get("goal_name", "")
    target = float(data.get("target_amount", 0))
    date = data.get("target_date", "")

    error = validate_goal(name, target, date)

    if error:
        return jsonify({"error": error}), 400

    return jsonify({
        "message": "Goal details validated successfully",
        "goal_name": name,
        "target_amount": target,
        "target_date": date
    }), 201

# Add savings contribution
@savings_bp.route(
    "/api/savings/goals/<int:goal_id>/contributions",
    methods=["POST"]
)
def add_contribution(goal_id):
    data = request.get_json() or {}

    amount = float(data.get("amount", 0))

    error = validate_contribution(amount)

    if error:
        return jsonify({"error": error}), 400

    return jsonify({
        "message": "Contribution validated successfully",
        "goal_id": goal_id,
        "amount": amount
    }), 201

# Calculate savings progress
@savings_bp.route("/api/savings/progress", methods=["POST"])
def savings_progress():
    data = request.get_json() or {}

    saved = float(data.get("saved", 0))
    target = float(data.get("target", 0))

    if saved < 0 or target <= 0:
        return jsonify({"error": "Invalid amounts"}), 400

    return jsonify({
        "progress": calculate_progress(saved, target),
        "remaining": calculate_remaining(saved, target)
    })

# Edit a savings goal
@savings_bp.route(
    "/api/savings/goals/<int:goal_id>",
    methods=["PUT"]
)
def update_goal(goal_id):
    data = request.get_json() or {}

    return jsonify({
        "message": "Goal update request received",
        "goal_id": goal_id,
        "data": data
    })

# Delete a savings goal
@savings_bp.route(
    "/api/savings/goals/<int:goal_id>",
    methods=["DELETE"]
)
def delete_goal(goal_id):
    return jsonify({
        "message": "Goal delete request received",
        "goal_id": goal_id
    })

# View contribution history
@savings_bp.route(
    "/api/savings/goals/<int:goal_id>/history",
    methods=["GET"]
)
def get_history(goal_id):
    return jsonify({
        "goal_id": goal_id,
        "history": []
    })