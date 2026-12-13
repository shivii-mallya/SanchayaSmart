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