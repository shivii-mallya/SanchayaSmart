# Member 4 — What-if Emergency Simulator: Backend Integration & Handoff Plan

## 1. Feature Overview
The **What-if Emergency Simulator** helps rural households stress-test their finances against common income shocks and emergencies before they happen. It calculates:
- Total emergency impact (after insurance/government relief payouts)
- Available financial buffer (current savings + monthly surplus during the period)
- Net financial shortfall or surplus with color-coded status (`covered` / `manageable` / `critical`)
- Survival runway (months current savings can cover essential expenses)
- Before vs. after balance breakdown chart
- Prioritized, actionable budget adjustment suggestions (linking conceptually to **Member 2 — Goal Savings Jar** and **Member 3 — Seasonal Income & Expense Planner**)
- Save, reload, update, and delete simulation history

---

## 2. Isolated File Structure (Zero Shared Files Modified)
| File | Purpose |
| --- | --- |
| `frontend/emergency_simulator.html` | Standalone responsive page using the Forest Green + Warm Cream + Sage theme |
| `frontend/emergency_simulator.css` | Feature-specific styles (no Tailwind/Bootstrap dependency) |
| `frontend/emergency_simulator.js` | Validation, identical client-side fallback engine, chart rendering, history & API client |
| `backend/emergency_simulator_service.py` | Pure Python validation, calculation engine, and prioritized suggestion generator |
| `backend/emergency_simulator_routes.py` | Modular Flask Blueprint (`emergency_simulator_bp`) with REST API routes |
| `docs/emergency_simulator_schema.sql` | Proposed SQLite table schema to merge into the team's single database |
| `docs/member4_backend_plan.md` | This integration and handoff document |

---

## 3. Input Fields

### Core Household Inputs (Required for all scenarios)
| Field | Type | Validation | Description |
| --- | --- | --- | --- |
| `scenario_type` | string | Enum: `crop_failure`, `medical_emergency`, `unexpected_expense`, `custom` | Emergency type |
| `scenario_name` | string | Optional, ≤ 100 chars | Custom label for saved history |
| `preset_id` | string | Optional, ≤ 50 chars | Quick-preset identifier if used |
| `notes` | string | Optional, ≤ 500 chars | User notes |
| `savings` | number | Required, `>= 0` | Current household savings (₹) |
| `monthly_income` | number | Required, `>= 0` | Normal monthly household income (₹) |
| `essential_expenses` | number | Required, `>= 0` | Food, seeds, rent, utilities, school fees, EMIs (₹) |
| `flexible_expenses` | number | Required, `>= 0` | Discretionary / non-essential monthly spending (₹) |

### Scenario-Specific Parameters (`scenario_params`)
| Scenario | Fields |
| --- | --- |
| **Crop Failure** (`crop_failure`) | `income_loss_pct` (0–100, required), `duration_months` (>0–36, required), `recovery_payout` (≥0, optional) |
| **Medical Emergency** (`medical_emergency`) | `treatment_cost` (≥0, required), `income_loss_months` (0–36, optional), `health_cover` (≥0, optional) |
| **Unexpected Expense** (`unexpected_expense`) | `one_time_cost` (≥0, required), `urgency_level` (`low`/`medium`/`high`/`critical`), `expense_category` (optional string) |
| **Custom** (`custom`) | `one_time_cost`, `income_loss_pct`, `duration_months`, `recovery_payout`, `urgency_level` (at least one cost or income-loss duration required) |

---

## 4. Backend Calculation Logic (`backend/emergency_simulator_service.py`)

### Cash-Flow Consistent Formula (Zero Double-Counting)
```text
total_monthly_expenses = essential_expenses + flexible_expenses
normal_monthly_surplus = monthly_income - total_monthly_expenses
```

**Emergency period (`period_months`) & gross impact:**
- **Crop Failure:** `gross_income_loss = monthly_income * (income_loss_pct / 100) * duration_months`, `period_months = duration_months`, `recovery_aid = recovery_payout`
- **Medical Emergency:** `one_time_cost = treatment_cost`, `gross_income_loss = monthly_income * income_loss_months`, `period_months = income_loss_months`, `recovery_aid = health_cover`
- **Unexpected Expense:** `one_time_cost = one_time_cost`, `recovery_aid = 0`, `period_months = 2 (low) | 1 (medium) | 0 (high/critical)`
- **Custom:** combines `one_time_cost + gross_income_loss`, minus `recovery_payout`, using `duration_months` (or urgency window if `duration_months == 0`)

```text
gross_impact      = one_time_cost + gross_income_loss
total_impact      = max(0, gross_impact - recovery_aid)

period_surplus    = normal_monthly_surplus * period_months
available_buffer  = savings + max(0, period_surplus)
baseline_deficit  = max(0, -period_surplus)
total_cash_needed = total_impact + baseline_deficit

net_balance       = available_buffer - total_cash_needed
shortfall_amount  = max(0, -net_balance)
surplus_remaining = max(0, net_balance)
```

**Survival Runway (division-by-zero safe):**
```text
survival_runway_months = None if essential_expenses == 0 else round(savings / essential_expenses, 1)
post_emergency_runway  = None if essential_expenses == 0 else round(max(0, net_balance) / essential_expenses, 1)
```

**Status Badge Rules:**
- **`covered`** (soft green): `net_balance >= 0` (labelled `"Covered (Tight Buffer)"` if remaining cash `< 1` month of essential expenses)
- **`manageable`** (amber): `net_balance < 0` and `shortfall <= max(1.5 × essential_expenses, 6 × flexible_expenses)` (or `<= max(₹10,000, 0.75 × monthly_income)` when `essential_expenses == 0`)
- **`critical`** (red): any larger shortfall

**Actionable Budget Suggestions:**
Auto-generated and priority-sorted (`1` = highest):
1. Exact % flexible expense cut required during the emergency period
2. Temporary 10% essential cost reduction estimate (PDS rations, bulk cooperative buying)
3. Monthly Goal Savings Jar target to eliminate the shortfall (or rebuild a 3-month reserve)
4. Scenario-specific rural relief schemes (PMFBY, Ayushman Bharat / PM-JAY, MGNREGA, livestock micro-insurance)
5. High-interest informal loan warning when a critical shortfall remains
6. Zero-savings urgent warning if `savings == 0` and `essential_expenses > 0`

---

## 5. Proposed API Endpoints (`url_prefix="/api/emergency-simulator"`)

| Method | Endpoint | Purpose | Status Codes |
| --- | --- | --- | --- |
| `POST` | `/api/emergency-simulator/simulate` | Validate inputs, calculate results/suggestions, optionally save (`"save": true`) | `200`, `201`, `400` |
| `GET` | `/api/emergency-simulator/simulations` | List saved simulations (supports `?scenario_type=...&limit=50`) | `200`, `400` |
| `GET` | `/api/emergency-simulator/simulations/<id>` | Fetch full details for one saved simulation | `200`, `404` |
| `PUT` | `/api/emergency-simulator/simulations/<id>` | Update inputs/label/notes (supports partial JSON) and recalculate | `200`, `400`, `404` |
| `DELETE` | `/api/emergency-simulator/simulations/<id>` | Delete a saved simulation by ID | `200`, `404` |

### Sample `POST /api/emergency-simulator/simulate` Response
```json
{
  "success": true,
  "saved": true,
  "storage": "sqlite",
  "data": {
    "id": "sim_8f31c2e9ab10",
    "scenario_type": "crop_failure",
    "scenario_name": "Crop Failure",
    "preset_id": null,
    "notes": "",
    "inputs": {
      "scenario_type": "crop_failure",
      "scenario_name": "Crop Failure",
      "savings": 30000.0,
      "monthly_income": 20000.0,
      "essential_expenses": 12000.0,
      "flexible_expenses": 4000.0,
      "scenario_params": {
        "income_loss_pct": 75.0,
        "duration_months": 4.0,
        "recovery_payout": 8000.0
      }
    },
    "results": {
      "gross_impact": 60000.0,
      "total_impact": 52000.0,
      "period_months": 4.0,
      "normal_monthly_surplus": 4000.0,
      "available_buffer": 46000.0,
      "net_balance": -6000.0,
      "shortfall_amount": 6000.0,
      "survival_runway_months": 2.5,
      "post_emergency_runway_months": 0.0,
      "status": "manageable",
      "status_label": "Manageable Shortfall"
    },
    "breakdown": {
      "savings_before": 30000.0,
      "period_surplus_added": 16000.0,
      "available_buffer": 46000.0,
      "total_impact": 52000.0,
      "baseline_period_deficit": 0.0,
      "savings_after": 0.0,
      "shortfall": 6000.0
    },
    "suggestions": [ ... ],
    "created_at": "2026-12-23T15:45:00+00:00",
    "updated_at": "2026-12-23T15:45:00+00:00"
  }
}
```

---

## 6. Database Integration (`docs/emergency_simulator_schema.sql`)
- Table: `emergency_simulations`
- Contains typed numeric columns for fast queries (`total_impact`, `available_buffer`, `net_balance`, `shortfall_amount`, `survival_runway_months`, `status`) plus JSON columns (`scenario_params_json`, `results_json`, `breakdown_json`, `suggestions_json`).
- Includes optional commented `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE` and an optional normalized `emergency_simulation_suggestions` table.
- Merge the SQL statement into the team's shared `database.py` initializer.

---

## 7. Python Dependencies
- **Flask** (`pip install flask`) — used in `backend/emergency_simulator_routes.py`
- Python standard library only (`json`, `sqlite3`, `uuid`, `datetime`, `typing`) — zero extra packages required for `emergency_simulator_service.py`!

---

## 8. How to Register the Blueprint in the Shared Flask App
In the team's shared `app.py`:
```python
from backend.emergency_simulator_routes import emergency_simulator_bp

# Point to the team's single shared SQLite database:
app.config["DB_PATH"] = "path/to/shared_sanchaya.db"
# OR pass a factory function returning a sqlite3.Connection:
# app.config["GET_DB_CONNECTION"] = get_db_connection

app.register_blueprint(emergency_simulator_bp)
```
Make sure `docs/emergency_simulator_schema.sql` has been executed once during database setup (`database.py`).

---

## 9. How Frontend Communicates with Backend (+ Graceful Fallback)
`frontend/emergency_simulator.js` wraps every network call inside a small `EmergencySimulatorAPI` layer targeting `/api/emergency-simulator`:
1. Calls `fetch("/api/emergency-simulator/...", { ... })` with a short timeout.
2. If the shared Flask server is running and responds with valid JSON, it uses the **live backend mode** (`Live API`).
3. If the endpoint is unreachable (e.g., opening `frontend/emergency_simulator.html` directly via `file://` or a static server) or returns non-JSON `404/502`, it switches seamlessly to **Standalone Local Fallback mode** (`localStorage` + identical client-side calculation engine) and displays a clear status pill in the header.
4. Pre-seeds 3 realistic rural household sample simulations on first standalone load so Simulation History works immediately.

---

## 10. Sample Test Cases (Verified)

### Case 1 — Crop Failure (`Manageable Shortfall`)
- **Inputs:** Savings ₹30,000 | Income ₹20,000 | Essential ₹12,000 | Flexible ₹4,000 | Income loss `75%` | Duration `4 months` | Recovery payout ₹8,000
- **Expected Output:**
  - Gross Income Loss: ₹60,000 → Net Emergency Impact: **₹52,000**
  - Period Surplus: `₹4,000 × 4 = ₹16,000` → Available Buffer: **₹46,000**
  - Net Balance: **-₹6,000** (`Manageable Shortfall`)
  - Survival Runway: **2.5 months**
  - Top Suggestion: Cut flexible expenses by **40%** (saves ₹1,600/mo, ₹6,400 total over 4 months — closes the gap!)

### Case 2 — Medical Emergency (`Critical Shortfall`)
- **Inputs:** Savings ₹25,000 | Income ₹18,000 | Essential ₹10,000 | Flexible ₹3,000 | Treatment cost ₹60,000 | Income lost `1.5 months` | Health cover ₹20,000
- **Expected Output:**
  - Gross Impact: `₹60,000 + ₹27,000 = ₹87,000` → Net Emergency Impact: **₹67,000**
  - Period Surplus: `₹5,000 × 1.5 = ₹7,500` → Available Buffer: **₹32,500**
  - Net Balance: **-₹34,500** (`Critical Shortfall`)
  - Survival Runway: **2.5 months**
  - Top Suggestions: Cut flexible expenses by **100%** (saves ₹4,500 over 1.5 months) + **High-interest loan warning** for remaining ₹30,000 gap

### Case 3 — Unexpected Expense (`Covered` — Deferrable vs `Manageable` — Urgent)
- **Sub-case 3A (Urgent — Livestock Loss / Pump Repair):** Savings ₹15,000 | Income ₹16,000 | Essential ₹10,000 | Flexible ₹3,000 | One-time cost ₹18,000 | Urgency `high` (immediate)
  - Net Impact: **₹18,000** | Available Buffer: **₹15,000** | Net Balance: **-₹3,000** (`Manageable Shortfall`) | Survival Runway: **1.5 months**
- **Sub-case 3B (Low Urgency — Roof Repair):** Savings ₹22,000 | Income ₹18,000 | Essential ₹11,000 | Flexible ₹3,000 | One-time cost ₹18,000 | Urgency `low` (2-month spread)
  - Net Impact: **₹18,000** | Available Buffer: `₹22,000 + ₹8,000 =` **₹30,000** | Net Balance: **+₹12,000** (`Covered`) | Survival Runway: **2.0 months**

### Case 4 — Edge Case: Zero Income & Zero Savings & Zero Essential Expenses
- **Inputs:** Savings ₹0 | Income ₹0 | Essential ₹0 | Flexible ₹0 | One-time cost ₹5,000 | Urgency `high`
- **Expected Output:** No division-by-zero crash; `survival_runway_months: null` (`"No essential expenses"`), shortfall **₹5,000**, status `manageable`.

### Case 5 — Edge Case: Negative Input Validation
- **Inputs:** Savings `-500`, Duration `0` (crop failure)
- **Expected Output:** HTTP `400` with `field_errors: { "savings": "Current household savings cannot be negative.", "duration_months": "Duration must be greater than 0 months." }`
