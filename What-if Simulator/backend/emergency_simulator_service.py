"""
Pure-Python validation, financial shortfall calculation, and budget suggestion
engine for Member 4 — What-if Emergency Simulator.

Kept completely decoupled from Flask routes and database drivers so it can be
unit-tested directly and reused cleanly inside the shared Flask application.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple


SUPPORTED_SCENARIOS = {
    "crop_failure": "Crop Failure",
    "medical_emergency": "Medical Emergency",
    "unexpected_expense": "Unexpected Expense",
    "custom": "Custom Scenario",
}

URGENCY_MONTHS = {
    "low": 2.0,
    "medium": 1.0,
    "high": 0.0,
    "critical": 0.0,
}

URGENCY_LABELS = {
    "low": "Low (Can plan over 2 months)",
    "medium": "Medium (Manage over 1 month)",
    "high": "High (Needed immediately)",
    "critical": "Critical (Urgent today)",
}

MAX_CURRENCY_AMOUNT = 100_000_000.0  # ₹10 crore sanity cap
MAX_DURATION_MONTHS = 36.0


def format_inr(amount: float) -> str:
    """Format a number in Indian Rupee notation (e.g., ₹1,25,000)."""
    sign = "-" if amount < 0 else ""
    rounded = round(abs(amount))
    s = str(int(rounded))
    if len(s) <= 3:
        return f"{sign}₹{s}"
    last_three = s[-3:]
    rest = s[:-3]
    groups = []
    while len(rest) > 2:
        groups.append(rest[-2:])
        rest = rest[:-2]
    if rest:
        groups.append(rest)
    groups.reverse()
    return f"{sign}₹{','.join(groups)},{last_three}"


def _parse_non_negative_float(
    data: Dict[str, Any],
    field: str,
    errors: Dict[str, str],
    required: bool = True,
    default: float = 0.0,
    label: Optional[str] = None,
    max_value: Optional[float] = MAX_CURRENCY_AMOUNT,
    value_type: str = "currency",
) -> float:
    """Validate and parse a non-negative floating point input."""
    display = label or field.replace("_", " ").capitalize()
    raw = data.get(field)

    if raw is None or raw == "":
        if required:
            errors[field] = f"{display} is required."
            return default
        return default

    if isinstance(raw, bool):
        errors[field] = f"{display} must be a valid number."
        return default

    try:
        value = float(raw)
    except (TypeError, ValueError):
        errors[field] = f"{display} must be a valid number."
        return default

    if value != value or value in (float("inf"), float("-inf")):
        errors[field] = f"{display} must be a finite number."
        return default

    if value < 0:
        errors[field] = f"{display} cannot be negative."
        return default

    if max_value is not None and value > max_value:
        if value_type == "percent":
            limit_str = f"{max_value:g}%"
        elif value_type == "months":
            limit_str = f"{max_value:g} months"
        else:
            limit_str = format_inr(max_value)
        errors[field] = f"{display} cannot exceed {limit_str}."
        return default

    return value


def validate_simulation_input(payload: Any) -> Tuple[Optional[Dict[str, Any]], Dict[str, str]]:
    """
    Validate raw JSON payload for an emergency simulation.

    Returns:
        (normalized_data, field_errors)
        If field_errors is non-empty, normalized_data is None.
    """
    errors: Dict[str, str] = {}

    if not isinstance(payload, dict):
        return None, {"_general": "Request body must be a JSON object."}

    scenario_type = str(payload.get("scenario_type", "")).strip().lower()
    if scenario_type not in SUPPORTED_SCENARIOS:
        errors["scenario_type"] = (
            "Please select a valid scenario: crop_failure, medical_emergency, "
            "unexpected_expense, or custom."
        )

    scenario_name_raw = payload.get("scenario_name")
    scenario_name = str(scenario_name_raw).strip() if scenario_name_raw is not None else ""
    if len(scenario_name) > 100:
        errors["scenario_name"] = "Scenario name must be 100 characters or fewer."

    notes_raw = payload.get("notes")
    notes = str(notes_raw).strip() if notes_raw is not None else ""
    if len(notes) > 500:
        errors["notes"] = "Notes must be 500 characters or fewer."

    # Core household finances (required for all scenarios)
    savings = _parse_non_negative_float(
        payload, "savings", errors, required=True, label="Current household savings"
    )
    monthly_income = _parse_non_negative_float(
        payload, "monthly_income", errors, required=True, label="Monthly household income"
    )
    essential_expenses = _parse_non_negative_float(
        payload, "essential_expenses", errors, required=True, label="Monthly essential expenses"
    )
    flexible_expenses = _parse_non_negative_float(
        payload, "flexible_expenses", errors, required=True, label="Monthly flexible expenses"
    )

    # Raw scenario parameters object (accept both nested `scenario_params` and flat keys)
    nested_params = payload.get("scenario_params")
    params_src: Dict[str, Any] = {}
    if isinstance(nested_params, dict):
        params_src.update(nested_params)
    # Allow flat fallbacks for convenience in simple API calls
    for key in (
        "income_loss_pct",
        "duration_months",
        "recovery_payout",
        "treatment_cost",
        "income_loss_months",
        "health_cover",
        "one_time_cost",
        "urgency_level",
        "expense_category",
    ):
        if key not in params_src and key in payload:
            params_src[key] = payload[key]

    normalized_params: Dict[str, Any] = {}

    if scenario_type == "crop_failure":
        income_loss_pct = _parse_non_negative_float(
            params_src,
            "income_loss_pct",
            errors,
            required=True,
            label="Percentage of income lost",
            max_value=100.0,
            value_type="percent",
        )
        duration_months = _parse_non_negative_float(
            params_src,
            "duration_months",
            errors,
            required=True,
            label="Duration (months)",
            max_value=MAX_DURATION_MONTHS,
            value_type="months",
        )
        if "duration_months" not in errors and duration_months <= 0:
            errors["duration_months"] = "Duration must be greater than 0 months."

        recovery_payout = _parse_non_negative_float(
            params_src,
            "recovery_payout",
            errors,
            required=False,
            default=0.0,
            label="Expected recovery/insurance payout",
        )
        normalized_params = {
            "income_loss_pct": round(income_loss_pct, 2),
            "duration_months": round(duration_months, 2),
            "recovery_payout": round(recovery_payout, 2),
        }

    elif scenario_type == "medical_emergency":
        treatment_cost = _parse_non_negative_float(
            params_src,
            "treatment_cost",
            errors,
            required=True,
            label="Estimated treatment cost",
        )
        income_loss_months = _parse_non_negative_float(
            params_src,
            "income_loss_months",
            errors,
            required=False,
            default=0.0,
            label="Income lost during recovery (months)",
            max_value=MAX_DURATION_MONTHS,
            value_type="months",
        )
        health_cover = _parse_non_negative_float(
            params_src,
            "health_cover",
            errors,
            required=False,
            default=0.0,
            label="Existing health cover or aid",
        )
        normalized_params = {
            "treatment_cost": round(treatment_cost, 2),
            "income_loss_months": round(income_loss_months, 2),
            "health_cover": round(health_cover, 2),
        }

    elif scenario_type == "unexpected_expense":
        one_time_cost = _parse_non_negative_float(
            params_src,
            "one_time_cost",
            errors,
            required=True,
            label="One-time cost",
        )
        urgency_level = str(params_src.get("urgency_level", "high") or "high").strip().lower()
        if urgency_level not in URGENCY_MONTHS:
            errors["urgency_level"] = "Urgency level must be low, medium, high, or critical."

        expense_category = str(params_src.get("expense_category", "General Repair / Loss") or "General Repair / Loss").strip()
        if len(expense_category) > 60:
            errors["expense_category"] = "Expense category must be 60 characters or fewer."

        normalized_params = {
            "one_time_cost": round(one_time_cost, 2),
            "urgency_level": urgency_level,
            "expense_category": expense_category,
        }

    elif scenario_type == "custom":
        one_time_cost = _parse_non_negative_float(
            params_src,
            "one_time_cost",
            errors,
            required=False,
            default=0.0,
            label="One-time cost",
        )
        income_loss_pct = _parse_non_negative_float(
            params_src,
            "income_loss_pct",
            errors,
            required=False,
            default=0.0,
            label="Percentage of income lost",
            max_value=100.0,
            value_type="percent",
        )
        duration_months = _parse_non_negative_float(
            params_src,
            "duration_months",
            errors,
            required=False,
            default=0.0,
            label="Duration (months)",
            max_value=MAX_DURATION_MONTHS,
            value_type="months",
        )
        recovery_payout = _parse_non_negative_float(
            params_src,
            "recovery_payout",
            errors,
            required=False,
            default=0.0,
            label="Expected aid or payout",
        )
        urgency_level = str(params_src.get("urgency_level", "high") or "high").strip().lower()
        if urgency_level not in URGENCY_MONTHS:
            errors["urgency_level"] = "Urgency level must be low, medium, high, or critical."

        if (
            "one_time_cost" not in errors
            and "income_loss_pct" not in errors
            and "duration_months" not in errors
            and one_time_cost == 0
            and (income_loss_pct == 0 or duration_months == 0)
        ):
            errors["one_time_cost"] = (
                "Enter a one-time cost or both an income loss percentage and duration."
            )

        normalized_params = {
            "one_time_cost": round(one_time_cost, 2),
            "income_loss_pct": round(income_loss_pct, 2),
            "duration_months": round(duration_months, 2),
            "recovery_payout": round(recovery_payout, 2),
            "urgency_level": urgency_level,
        }

    if errors:
        return None, errors

    if not scenario_name:
        if scenario_type == "unexpected_expense":
            scenario_name = normalized_params["expense_category"] or SUPPORTED_SCENARIOS[scenario_type]
        else:
            scenario_name = SUPPORTED_SCENARIOS[scenario_type]

    preset_id = str(payload.get("preset_id", "") or "").strip()[:50] or None

    return {
        "scenario_type": scenario_type,
        "scenario_name": scenario_name,
        "preset_id": preset_id,
        "notes": notes,
        "savings": round(savings, 2),
        "monthly_income": round(monthly_income, 2),
        "essential_expenses": round(essential_expenses, 2),
        "flexible_expenses": round(flexible_expenses, 2),
        "scenario_params": normalized_params,
    }, {}


def _classify_status(
    net_balance: float,
    essential_expenses: float,
    flexible_expenses: float,
    monthly_income: float,
) -> Tuple[str, str, str]:
    """Return (status_code, status_label, status_summary)."""
    if net_balance >= 0:
        if essential_expenses > 0 and net_balance < essential_expenses:
            return (
                "covered",
                "Covered (Tight Buffer)",
                "Your buffer covers this emergency, though less than 1 month of essential expenses remains.",
            )
        return (
            "covered",
            "Covered",
            "Your current savings and expected surplus can safely absorb this emergency.",
        )

    shortfall = abs(net_balance)
    manageable_cap = max(
        essential_expenses * 1.5,
        flexible_expenses * 6.0,
        10_000.0 if essential_expenses == 0 else 0.0,
        monthly_income * 0.75 if essential_expenses == 0 else 0.0,
    )
    if shortfall <= manageable_cap:
        return (
            "manageable",
            "Manageable Shortfall",
            f"You face a gap of {format_inr(shortfall)}, which can likely be bridged with temporary budget cuts and savings.",
        )
    return (
        "critical",
        "Critical Shortfall",
        f"You face a severe gap of {format_inr(shortfall)}. Immediate cost cuts and low-interest institutional support are strongly advised.",
    )


def _build_suggestions(
    data: Dict[str, Any],
    metrics: Dict[str, Any],
) -> List[Dict[str, Any]]:
    """Generate prioritized, quantitative, rural-household-friendly budget suggestions."""
    suggestions: List[Dict[str, Any]] = []

    scenario_type = data["scenario_type"]
    essential = data["essential_expenses"]
    flexible = data["flexible_expenses"]
    savings = data["savings"]
    shortfall = metrics["shortfall_amount"]
    period_months = metrics["period_months"]
    planning_months = max(1.0, period_months)
    status = metrics["status"]
    remaining_after = metrics["remaining_savings"]
    recommended_fund = essential * 3.0

    # 1. Flexible expense cuts
    if flexible > 0:
        if shortfall > 0:
            needed_per_month = shortfall / planning_months
            cut_pct = min(100, max(10, round((needed_per_month / flexible) * 100)))
            # Round up cleanly to nearest 5% for readability
            cut_pct = min(100, ((cut_pct + 4) // 5) * 5)
            monthly_saved = round(flexible * (cut_pct / 100.0), 2)
            total_saved = round(monthly_saved * planning_months, 2)
            duration_label = (
                f"{planning_months:g} month" + ("s" if planning_months != 1 else "")
            )
            suggestions.append({
                "priority": 1,
                "category": "expense_cut",
                "tag": "High Impact",
                "title": f"Cut flexible expenses by {cut_pct}% during the crisis",
                "description": (
                    f"Pause or trim discretionary spending (festivals, dining, travel, non-urgent purchases) "
                    f"by {format_inr(monthly_saved)}/month for {duration_label} to free up {format_inr(total_saved)}."
                ),
                "monthly_impact": monthly_saved,
                "total_impact": total_saved,
            })
        else:
            trim_monthly = round(flexible * 0.25, 2)
            suggestions.append({
                "priority": 2,
                "category": "expense_cut",
                "tag": "Resilience Tip",
                "title": "Trim 25% of flexible spending to rebuild your cushion",
                "description": (
                    f"Redirecting {format_inr(trim_monthly)}/month into savings restores your emergency "
                    f"buffer quickly after the event."
                ),
                "monthly_impact": trim_monthly,
                "total_impact": round(trim_monthly * 3.0, 2),
            })

    # 2. Temporary essential cost trims (when shortfall exists)
    if shortfall > 0 and essential > 0:
        temp_trim = round(essential * 0.10, 2)
        total_trim = round(temp_trim * planning_months, 2)
        suggestions.append({
            "priority": 2,
            "category": "essential_trim",
            "tag": "Budget Adjustment",
            "title": "Explore temporary 10% savings on essential costs",
            "description": (
                f"Using PDS/ration staples, cooperative bulk buying, and lower fuel/utility use "
                f"can save roughly {format_inr(temp_trim)}/month ({format_inr(total_trim)} over the period)."
            ),
            "monthly_impact": temp_trim,
            "total_impact": total_trim,
        })

    # 3. Goal Savings Jar target (cross-feature link to Member 2)
    if shortfall > 0:
        jar_monthly = round(shortfall / 12.0, 2)
        suggestions.append({
            "priority": 2,
            "category": "savings_jar",
            "tag": "Goal Savings Jar",
            "title": f"Save {format_inr(jar_monthly)}/month in a Goal Savings Jar",
            "description": (
                f"Setting aside {format_inr(jar_monthly)} each month builds {format_inr(shortfall)} "
                f"over 12 months so a similar emergency won't create a shortfall next time."
            ),
            "monthly_impact": jar_monthly,
            "total_impact": round(shortfall, 2),
        })
    elif recommended_fund > 0 and remaining_after < recommended_fund:
        gap_to_3mo = round(recommended_fund - remaining_after, 2)
        jar_monthly = round(gap_to_3mo / 12.0, 2)
        suggestions.append({
            "priority": 1,
            "category": "savings_jar",
            "tag": "Goal Savings Jar",
            "title": f"Rebuild a 3-month safety net ({format_inr(recommended_fund)})",
            "description": (
                f"After this event, {format_inr(remaining_after)} remains. Saving {format_inr(jar_monthly)}/month "
                f"for 12 months closes the {format_inr(gap_to_3mo)} gap to a 3-month essential fund."
            ),
            "monthly_impact": jar_monthly,
            "total_impact": gap_to_3mo,
        })
    else:
        suggestions.append({
            "priority": 3,
            "category": "savings_jar",
            "tag": "Goal Savings Jar",
            "title": "Maintain your healthy emergency reserve",
            "description": (
                f"Even after absorbing this shock, you keep {format_inr(remaining_after)} "
                f"in reserve. Consider directing surplus income to seasonal or long-term goals."
            ),
            "monthly_impact": 0.0,
            "total_impact": 0.0,
        })

    # 4. Scenario-specific rural relief & protection suggestions
    if scenario_type == "crop_failure":
        suggestions.append({
            "priority": 3,
            "category": "relief_scheme",
            "tag": "Safety Net",
            "title": "Check PMFBY crop insurance and seasonal income backup",
            "description": (
                "Report crop loss within 72 hours under Pradhan Mantri Fasal Bima Yojana (PMFBY), "
                "explore temporary MGNREGA wage work, and review lean-month buffers in the Seasonal Planner."
            ),
            "monthly_impact": 0.0,
            "total_impact": 0.0,
        })
    elif scenario_type == "medical_emergency":
        suggestions.append({
            "priority": 3,
            "category": "relief_scheme",
            "tag": "Health Cover",
            "title": "Verify Ayushman Bharat (PM-JAY) or state health schemes",
            "description": (
                "Eligible rural families can reduce hospitalization bills through PM-JAY, state health cards, "
                "or Jan Aushadhi generic pharmacies to lower medicine expenses significantly."
            ),
            "monthly_impact": 0.0,
            "total_impact": 0.0,
        })
    elif scenario_type == "unexpected_expense":
        urgency = data["scenario_params"].get("urgency_level", "high")
        if urgency in ("low", "medium"):
            suggestions.append({
                "priority": 3,
                "category": "planning",
                "tag": "Timing Strategy",
                "title": "Spread this cost using a mini sinking fund",
                "description": (
                    "Since this expense is not an immediate crisis, stagger repairs or pay in scheduled "
                    "installments using monthly surplus rather than draining all household cash at once."
                ),
                "monthly_impact": 0.0,
                "total_impact": 0.0,
            })
        else:
            suggestions.append({
                "priority": 3,
                "category": "relief_scheme",
                "tag": "Protection Tip",
                "title": "Consider asset or livestock micro-insurance",
                "description": (
                    "Small annual premiums for livestock, pump, or home protection help turn large sudden "
                    "losses into predictable seasonal expenses."
                ),
                "monthly_impact": 0.0,
                "total_impact": 0.0,
            })
    else:
        suggestions.append({
            "priority": 3,
            "category": "planning",
            "tag": "Seasonal Planning",
            "title": "Review cash flow across harvest and lean months",
            "description": (
                "Pair this custom stress test with your Seasonal Income & Expense Planner to identify "
                "which months can safely absorb extra savings contributions."
            ),
            "monthly_impact": 0.0,
            "total_impact": 0.0,
        })

    # 5. Formal aid / high-interest debt warning for critical or persistent shortfalls
    flexible_total_possible = flexible * planning_months
    if status == "critical" or (shortfall > 0 and shortfall > flexible_total_possible):
        remaining_gap = max(0.0, shortfall - flexible_total_possible)
        suggestions.append({
            "priority": 1,
            "category": "aid_warning",
            "tag": "Warning",
            "title": "Avoid high-interest informal loans for the remaining gap",
            "description": (
                f"Even after cutting flexible spending, a gap of roughly {format_inr(remaining_gap)} remains. "
                f"Prefer low-interest options such as SHG/community savings, cooperative banks, Kisan Credit Card "
                f"(KCC), or government relief funds over informal moneylenders."
            ),
            "monthly_impact": 0.0,
            "total_impact": round(remaining_gap, 2),
        })

    # 6. Zero-savings warning
    if savings == 0 and essential > 0:
        suggestions.append({
            "priority": 1,
            "category": "warning",
            "tag": "Urgent",
            "title": "Zero emergency savings detected",
            "description": (
                f"Without savings, your survival runway is 0 months. Aim to build a starter cushion "
                f"of at least 1 month of essential expenses ({format_inr(essential)}) first."
            ),
            "monthly_impact": round(essential / 6.0, 2),
            "total_impact": round(essential, 2),
        })

    # Sort by priority ascending (1 = highest)
    suggestions.sort(key=lambda item: item["priority"])
    return suggestions


def calculate_simulation(normalized: Dict[str, Any]) -> Dict[str, Any]:
    """
    Compute full financial emergency simulation results from validated inputs.

    Formula guarantees complete cash-flow consistency with zero double-counting:
        ending_balance = savings + (normal_monthly_surplus * period_months)
                         - (gross_impact - recovery_aid)
    """
    scenario_type = normalized["scenario_type"]
    params = normalized["scenario_params"]

    savings = normalized["savings"]
    monthly_income = normalized["monthly_income"]
    essential = normalized["essential_expenses"]
    flexible = normalized["flexible_expenses"]

    total_monthly_expenses = essential + flexible
    normal_monthly_surplus = monthly_income - total_monthly_expenses

    # Safe runway calculations (handle division by zero cleanly)
    if essential > 0:
        survival_runway_months: Optional[float] = round(savings / essential, 1)
        runway_display = f"{survival_runway_months:.1f} months"
    else:
        survival_runway_months = None
        runway_display = "No essential expenses"

    if total_monthly_expenses > 0:
        full_expense_runway_months: Optional[float] = round(savings / total_monthly_expenses, 1)
    else:
        full_expense_runway_months = None

    # Scenario-specific impact math
    one_time_cost = 0.0
    gross_income_loss = 0.0
    recovery_aid = 0.0
    period_months = 0.0
    period_explanation = ""

    if scenario_type == "crop_failure":
        pct = params["income_loss_pct"]
        period_months = params["duration_months"]
        recovery_aid = params["recovery_payout"]
        gross_income_loss = monthly_income * (pct / 100.0) * period_months
        period_explanation = (
            f"{pct:g}% income loss over {period_months:g} month"
            + ("s" if period_months != 1 else "")
        )

    elif scenario_type == "medical_emergency":
        one_time_cost = params["treatment_cost"]
        period_months = params["income_loss_months"]
        recovery_aid = params["health_cover"]
        gross_income_loss = monthly_income * period_months
        if period_months > 0:
            period_explanation = (
                f"Treatment bill plus {period_months:g} month"
                + ("s" if period_months != 1 else "")
                + " recovery with lost income"
            )
        else:
            period_explanation = "Immediate treatment cost (no income lost during recovery)"

    elif scenario_type == "unexpected_expense":
        one_time_cost = params["one_time_cost"]
        urgency = params["urgency_level"]
        period_months = URGENCY_MONTHS[urgency]
        if period_months == 0:
            period_explanation = "Immediate one-time cost (covered from current savings)"
        else:
            period_explanation = (
                f"{urgency.capitalize()} urgency — spread over {period_months:g} month"
                + ("s" if period_months != 1 else "")
                + " of surplus"
            )

    else:  # custom
        one_time_cost = params["one_time_cost"]
        pct = params["income_loss_pct"]
        duration = params["duration_months"]
        recovery_aid = params["recovery_payout"]
        urgency = params["urgency_level"]
        gross_income_loss = monthly_income * (pct / 100.0) * duration
        period_months = duration if duration > 0 else URGENCY_MONTHS[urgency]
        if duration > 0:
            period_explanation = (
                f"Custom impact over {period_months:g} month"
                + ("s" if period_months != 1 else "")
            )
        elif period_months > 0:
            period_explanation = (
                f"Custom cost cushioned over {period_months:g} month"
                + ("s" if period_months != 1 else "")
            )
        else:
            period_explanation = "Immediate custom emergency cost"

    gross_impact = round(one_time_cost + gross_income_loss, 2)
    applied_aid = round(min(gross_impact, recovery_aid), 2)
    total_impact = round(max(0.0, gross_impact - recovery_aid), 2)

    period_surplus = round(normal_monthly_surplus * period_months, 2)
    positive_period_surplus = round(max(0.0, period_surplus), 2)
    baseline_period_deficit = round(max(0.0, -period_surplus), 2)

    available_buffer = round(savings + positive_period_surplus, 2)
    total_cash_needed = round(total_impact + baseline_period_deficit, 2)
    net_balance = round(available_buffer - total_cash_needed, 2)

    shortfall_amount = round(max(0.0, -net_balance), 2)
    surplus_remaining = round(max(0.0, net_balance), 2)
    remaining_savings = round(net_balance, 2)

    if essential > 0:
        post_emergency_runway_months: Optional[float] = round(max(0.0, net_balance) / essential, 1)
    else:
        post_emergency_runway_months = None

    coverage_ratio_pct = (
        100.0
        if total_cash_needed == 0
        else round(min(200.0, (available_buffer / total_cash_needed) * 100.0), 1)
    )

    status, status_label, status_summary = _classify_status(
        net_balance=net_balance,
        essential_expenses=essential,
        flexible_expenses=flexible,
        monthly_income=monthly_income,
    )

    metrics = {
        "gross_impact": gross_impact,
        "one_time_cost": round(one_time_cost, 2),
        "gross_income_loss": round(gross_income_loss, 2),
        "recovery_aid_entered": round(recovery_aid, 2),
        "recovery_aid_applied": applied_aid,
        "total_impact": total_impact,
        "period_months": round(period_months, 2),
        "period_explanation": period_explanation,
        "total_monthly_expenses": round(total_monthly_expenses, 2),
        "normal_monthly_surplus": round(normal_monthly_surplus, 2),
        "period_surplus": period_surplus,
        "positive_period_surplus": positive_period_surplus,
        "baseline_period_deficit": baseline_period_deficit,
        "available_buffer": available_buffer,
        "total_cash_needed": total_cash_needed,
        "net_balance": net_balance,
        "shortfall_amount": shortfall_amount,
        "surplus_remaining": surplus_remaining,
        "remaining_savings": remaining_savings,
        "survival_runway_months": survival_runway_months,
        "full_expense_runway_months": full_expense_runway_months,
        "post_emergency_runway_months": post_emergency_runway_months,
        "runway_display": runway_display,
        "coverage_ratio_pct": coverage_ratio_pct,
        "status": status,
        "status_label": status_label,
        "status_summary": status_summary,
    }

    suggestions = _build_suggestions(normalized, metrics)

    # Visual breakdown series for simple bar/progress chart
    breakdown = {
        "savings_before": round(savings, 2),
        "period_surplus_added": positive_period_surplus,
        "available_buffer": available_buffer,
        "total_impact": total_impact,
        "baseline_period_deficit": baseline_period_deficit,
        "savings_after": round(max(0.0, net_balance), 2),
        "shortfall": shortfall_amount,
    }

    return {
        "inputs": normalized,
        "results": metrics,
        "breakdown": breakdown,
        "suggestions": suggestions,
        "calculated_at": datetime.now(timezone.utc).isoformat(),
    }


def run_simulation(payload: Any) -> Tuple[Optional[Dict[str, Any]], Dict[str, str]]:
    """Convenience helper that validates raw input and executes the simulation."""
    normalized, errors = validate_simulation_input(payload)
    if errors or normalized is None:
        return None, errors
    return calculate_simulation(normalized), {}
