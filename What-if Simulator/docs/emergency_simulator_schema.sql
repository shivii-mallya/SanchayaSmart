-- =============================================================================
-- Member 4 — What-if Emergency Simulator
-- Proposed SQLite Schema (to merge into the team's single SQLite database)
--
-- DO NOT run this as a standalone database file. Copy/execute inside the
-- shared database initialization script (`database.py`) after creating any
-- shared `users` table.
-- =============================================================================

CREATE TABLE IF NOT EXISTS emergency_simulations (
    -- Unique simulation identifier (e.g., 'sim_a1b2c3d4e5f6')
    id TEXT PRIMARY KEY,

    -- Optional link to shared users table once authentication is integrated.
    -- When merging with `users(id)`, uncomment the FOREIGN KEY constraint below:
    user_id INTEGER,
    -- FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,

    -- Scenario metadata
    scenario_type TEXT NOT NULL CHECK (
        scenario_type IN (
            'crop_failure',
            'medical_emergency',
            'unexpected_expense',
            'custom'
        )
    ),
    scenario_name TEXT NOT NULL CHECK (length(trim(scenario_name)) > 0 AND length(scenario_name) <= 100),
    preset_id TEXT,
    notes TEXT DEFAULT '' CHECK (length(notes) <= 500),

    -- Core household financial snapshot (INR ₹)
    savings REAL NOT NULL CHECK (savings >= 0),
    monthly_income REAL NOT NULL CHECK (monthly_income >= 0),
    essential_expenses REAL NOT NULL CHECK (essential_expenses >= 0),
    flexible_expenses REAL NOT NULL CHECK (flexible_expenses >= 0),

    -- Scenario-specific parameters stored as JSON for schema flexibility:
    --   crop_failure:       {"income_loss_pct", "duration_months", "recovery_payout"}
    --   medical_emergency:  {"treatment_cost", "income_loss_months", "health_cover"}
    --   unexpected_expense: {"one_time_cost", "urgency_level", "expense_category"}
    --   custom:             {"one_time_cost", "income_loss_pct", "duration_months", "recovery_payout", "urgency_level"}
    scenario_params_json TEXT NOT NULL,

    -- Denormalized key outcomes for fast list rendering, sorting & filtering
    total_impact REAL NOT NULL CHECK (total_impact >= 0),
    available_buffer REAL NOT NULL CHECK (available_buffer >= 0),
    net_balance REAL NOT NULL,
    shortfall_amount REAL NOT NULL CHECK (shortfall_amount >= 0),
    survival_runway_months REAL CHECK (survival_runway_months IS NULL OR survival_runway_months >= 0),
    status TEXT NOT NULL CHECK (status IN ('covered', 'manageable', 'critical')),

    -- Full calculated payloads returned by the API
    results_json TEXT NOT NULL,
    breakdown_json TEXT NOT NULL,
    suggestions_json TEXT NOT NULL,

    -- ISO-8601 UTC timestamps
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

-- Indexes for fast history lookup and dashboard filtering
CREATE INDEX IF NOT EXISTS idx_emergency_sim_user_created
    ON emergency_simulations (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_emergency_sim_type
    ON emergency_simulations (scenario_type);

CREATE INDEX IF NOT EXISTS idx_emergency_sim_status
    ON emergency_simulations (status);

-- =============================================================================
-- Optional Normalized Suggestions Table (for analytics / future Goal Jar link)
-- Uncomment if the team prefers querying individual suggestions via SQL.
-- =============================================================================
-- CREATE TABLE IF NOT EXISTS emergency_simulation_suggestions (
--     id INTEGER PRIMARY KEY AUTOINCREMENT,
--     simulation_id TEXT NOT NULL,
--     priority INTEGER NOT NULL CHECK (priority >= 1),
--     category TEXT NOT NULL,
--     tag TEXT NOT NULL,
--     title TEXT NOT NULL,
--     description TEXT NOT NULL,
--     monthly_impact REAL NOT NULL DEFAULT 0 CHECK (monthly_impact >= 0),
--     total_impact REAL NOT NULL DEFAULT 0 CHECK (total_impact >= 0),
--     added_to_savings_jar INTEGER NOT NULL DEFAULT 0 CHECK (added_to_savings_jar IN (0, 1)),
--     FOREIGN KEY (simulation_id) REFERENCES emergency_simulations(id) ON DELETE CASCADE
-- );
--
-- CREATE INDEX IF NOT EXISTS idx_emergency_suggestions_sim
--     ON emergency_simulation_suggestions (simulation_id, priority);
