"""
Sanchaya Smart — Seasonal Income & Expense Planner
Pure Python logic & validation helpers (framework- and DB-agnostic).
"""

import datetime as dt

INCOME_CATEGORIES = {
    "crop_harvest",
    "dairy_livestock",
    "daily_wage",
    "small_business",
    "remittance_pension",
    "govt_subsidy",
    "other_income",
}

EXPENSE_CATEGORIES = {
    "food_groceries",
    "farming_inputs",
    "housing_utilities",
    "healthcare",
    "education",
    "loan_emi",
    "transport_fuel",
    "festivals_social",
    "other_expense",
}

VALID_FREQUENCIES = {"regular", "seasonal", "one_time"}

DEFAULT_SEASONAL_CONFIG = {
    "templateId": "kharif_rabi",
    "peakMonths": [2, 3, 9, 10],  # Mar, Apr, Oct, Nov (0-indexed)
    "leanMonths": [5, 6, 7],     # Jun, Jul, Aug
    "monthlyBaselineExpense": 11000.0,
    "peakSaveRatePercent": 40,
    "incomeAdjustmentPercent": 0,
}


def validate_transaction(item: dict) -> dict:
    """Validate and normalize an income or expense entry."""
    if not isinstance(item, dict):
        raise ValueError("Transaction must be a dictionary.")

    tx_type = item.get("type")
    if tx_type not in ("income", "expense"):
        raise ValueError("Type must be 'income' or 'expense'.")

    title = str(item.get("title") or "").strip()
    if not (2 <= len(title) <= 80):
        raise ValueError("Description must be between 2 and 80 characters.")

    try:
        amount = round(float(item.get("amount")), 2)
    except (TypeError, ValueError):
        raise ValueError("Amount must be a valid number.")
    if not (0 < amount <= 10_000_000):
        raise ValueError("Amount must be between 1 and 10,000,000.")

    category = str(item.get("category") or "")
    allowed = INCOME_CATEGORIES if tx_type == "income" else EXPENSE_CATEGORIES
    if category not in allowed:
        raise ValueError(f"Invalid category '{category}' for {tx_type}.")

    date_str = str(item.get("date") or "").strip()
    try:
        dt.date.fromisoformat(date_str)
    except ValueError:
        raise ValueError("Date must be in YYYY-MM-DD format.")

    frequency = str(item.get("frequency") or "regular")
    if frequency not in VALID_FREQUENCIES:
        frequency = "regular"

    return {
        "id": item.get("id"),
        "type": tx_type,
        "title": title,
        "amount": amount,
        "category": category,
        "date": date_str,
        "frequency": frequency,
    }


def calculate_summary(transactions: list[dict], year_month: str = "ALL") -> dict:
    """Calculate total income, total expense, surplus/deficit, and savings rate."""
    scoped = [
        tx for tx in (transactions or [])
        if year_month == "ALL" or str(tx.get("date", "")).startswith(year_month)
    ]

    total_income = 0.0
    total_expense = 0.0
    seasonal_income = 0.0
    expense_by_category = {}

    for tx in scoped:
        amt = float(tx.get("amount") or 0)
        if tx.get("type") == "income":
            total_income += amt
            if tx.get("frequency") == "seasonal":
                seasonal_income += amt
        elif tx.get("type") == "expense":
            total_expense += amt
            cat = tx.get("category") or "other_expense"
            expense_by_category[cat] = round(expense_by_category.get(cat, 0.0) + amt, 2)

    total_income = round(total_income, 2)
    total_expense = round(total_expense, 2)
    net_balance = round(total_income - total_expense, 2)

    if net_balance > 0:
        status = "surplus"
    elif net_balance < 0:
        status = "deficit"
    else:
        status = "balanced"

    savings_rate = round((net_balance / total_income) * 100, 1) if total_income > 0 else 0.0
    seasonal_share = round((seasonal_income / total_income) * 100) if total_income > 0 else 0

    return {
        "totalIncome": total_income,
        "totalExpense": total_expense,
        "netBalance": net_balance,
        "status": status,
        "savingsRate": savings_rate,
        "seasonalIncomeShare": seasonal_share,
        "expenseByCategory": expense_by_category,
    }


def calculate_seasonal_buffer(monthly_cashflows: list[dict], peak_save_rate_percent: int = 40) -> dict:
    """
    Given 12 dicts with {'netBalance': float, 'seasonType': 'peak'|'moderate'|'lean'},
    compute lean-season shortfall, recommended savings per peak month, and buffer coverage %.
    """
    save_rate = max(0, min(80, int(peak_save_rate_percent)))
    peak_surplus_sum = 0.0
    peak_count = 0
    lean_shortfall_sum = 0.0

    for m in (monthly_cashflows or []):
        net = float(m.get("netBalance") or 0)
        season = m.get("seasonType", "moderate")

        if season == "peak":
            peak_count += 1
            if net > 0:
                peak_surplus_sum += net
        elif net < 0:
            lean_shortfall_sum += abs(net)

    lean_shortfall = round(lean_shortfall_sum, 2)
    projected_reserve = round(peak_surplus_sum * (save_rate / 100.0), 2)
    recommended_per_peak = round(lean_shortfall / peak_count, 2) if peak_count > 0 else 0.0

    if lean_shortfall > 0:
        coverage_percent = min(100, round((projected_reserve / lean_shortfall) * 100))
    else:
        coverage_percent = 100

    return {
        "totalLeanShortfall": lean_shortfall,
        "projectedReservePool": projected_reserve,
        "recommendedPeakMonthlySave": recommended_per_peak,
        "coveragePercent": coverage_percent,
    }