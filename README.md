# Sanchaya Smart — Member 4: What-if Emergency Simulator

Pure **HTML / CSS / JavaScript** frontend plus a zero-dependency **Node.js** backend API strictly for **Member 4 (What-if Emergency Simulator)**.

## Features Covered (Member 4)
- **Simulate Emergencies**:
  - Crop Failure (yield/seasonal income loss %, affected months, re-sowing/recovery cost, crop insurance offset)
  - Medical Emergencies (hospitalization cost, insurance/relief coverage, follow-up monthly costs, recovery months, income drop %)
  - Unexpected Expenses (one-time repair/breakdown cost, recurring extra monthly cost, duration)
  - Combined multi-shock stress testing
- **Accept Savings, Income & Expense Inputs**:
  - Liquid savings, Goal Savings Jar balance (optional inclusion toggle), monthly regular income, annual seasonal income, essential vs. discretionary expenses, and monthly Goal Jar contribution
- **Calculate Financial Shortfalls**:
  - Month-by-month cashflow projection, peak shortfall (₹), emergency runway (months), total crisis impact, risk level, and post-crisis recovery timeline
- **Suggest Possible Budget Adjustments**:
  - Ranked recommendations with interactive What-if checkboxes that recalculate shortfalls and redraw the savings projection curve

## Folder Structure
```
sanchaya smart/
├── frontend/                  # Pure HTML, CSS & Vanilla JS
│   ├── index.html
│   ├── css/styles.css
│   └── js/
│       ├── simulatorEngine.js # Client-side calculation engine & presets
│       ├── charts.js          # Pure SVG charts (Cashflow projection & Breakdown)
│       └── app.js             # UI controller (API sync + offline localStorage fallback)
└── backend/                   # Zero-dependency Node.js HTTP API + tests
    ├── package.json
    ├── src/
    │   ├── app.js
    │   ├── server.js
    │   ├── data/presets.js
    │   ├── routes/simulatorRoutes.js
    │   └── services/
    │       ├── simulatorEngine.js
    │       └── simulationStore.js
    └── tests/
```

## How to Run
- **Browser only**: Open `frontend/index.html` directly in your browser.
- **With Node backend**:
  ```bash
  cd backend
  npm start
  ```
  Then open `http://localhost:5001`.

## Run Tests
```bash
cd backend
npm test
```
