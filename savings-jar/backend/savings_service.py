from datetime import datetime

def validate_goal(name, target, date):
    if not isinstance(name, str) or not name.strip():
        return "Please enter a goal name."

    if target <= 0:
        return "Target amount must be greater than zero."

    try:
        datetime.strptime(date, "%Y-%m-%d")
    except (ValueError, TypeError):
        return "Please enter a valid target date."

    return None


def calculate_progress(saved, target):
    if target <= 0:
        return 0

    return min((saved / target) * 100, 100)


def calculate_remaining(saved, target):
    return max(target - saved, 0)


def validate_contribution(amount):
    if amount <= 0:
        return "Contribution must be greater than zero."

    return None