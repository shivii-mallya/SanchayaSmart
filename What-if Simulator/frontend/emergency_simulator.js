/* ============================================================================
 * Member 4 — What-if Emergency Simulator
 * Vanilla JavaScript Frontend + API Client with Standalone localStorage Fallback
 *
 * Calls the proposed Flask Blueprint endpoints:
 *   POST   /api/emergency-simulator/simulate
 *   GET    /api/emergency-simulator/simulations
 *   GET    /api/emergency-simulator/simulations/<id>
 *   PUT    /api/emergency-simulator/simulations/<id>
 *   DELETE /api/emergency-simulator/simulations/<id>
 *
 * If the Flask server is unreachable (e.g., opening the HTML file directly or
 * using a static preview server), seamlessly falls back to localStorage using
 * calculation logic identical to `backend/emergency_simulator_service.py`.
 * ============================================================================ */

(function () {
  "use strict";

  const API_BASE = "/api/emergency-simulator";
  const STORAGE_KEY = "sanchaya_emergency_simulations_v1";
  const MAX_CURRENCY = 100000000; // ₹10 crore
  const MAX_DURATION = 36;

  const SCENARIO_LABELS = {
    crop_failure: "Crop Failure",
    medical_emergency: "Medical Emergency",
    unexpected_expense: "Unexpected Expense",
    custom: "Custom Scenario",
  };

  const URGENCY_MONTHS = {
    low: 2,
    medium: 1,
    high: 0,
    critical: 0,
  };

  // Realistic rural household quick presets
  const PRESETS = {
    crop_failure: [
      {
        id: "cf_drought_severe",
        label: "Severe Drought (75% · 4 mo)",
        scenario_name: "Kharif Drought (75% Loss)",
        values: { savings: 30000, monthly_income: 20000, essential_expenses: 12000, flexible_expenses: 4000 },
        params: { income_loss_pct: 75, duration_months: 4, recovery_payout: 8000 },
      },
      {
        id: "cf_pest_moderate",
        label: "Pest Attack (50% · 2 mo)",
        scenario_name: "Cotton Pest Attack",
        values: { savings: 28000, monthly_income: 22000, essential_expenses: 13000, flexible_expenses: 4000 },
        params: { income_loss_pct: 50, duration_months: 2, recovery_payout: 5000 },
      },
      {
        id: "cf_flood_total",
        label: "Flood Loss (90% · 5 mo)",
        scenario_name: "Monsoon Flood Crop Loss",
        values: { savings: 20000, monthly_income: 18000, essential_expenses: 11000, flexible_expenses: 3000 },
        params: { income_loss_pct: 90, duration_months: 5, recovery_payout: 15000 },
      },
    ],
    medical_emergency: [
      {
        id: "med_hospital",
        label: "Hospitalization (₹60k)",
        scenario_name: "Emergency Hospitalization",
        values: { savings: 25000, monthly_income: 18000, essential_expenses: 10000, flexible_expenses: 3000 },
        params: { treatment_cost: 60000, income_loss_months: 1.5, health_cover: 20000 },
      },
      {
        id: "med_fracture",
        label: "Injury & Recovery (₹25k)",
        scenario_name: "Work Injury Recovery",
        values: { savings: 24000, monthly_income: 16000, essential_expenses: 10000, flexible_expenses: 2500 },
        params: { treatment_cost: 25000, income_loss_months: 1, health_cover: 5000 },
      },
      {
        id: "med_outpatient",
        label: "Clinic Visit (₹10k)",
        scenario_name: "Sudden Illness / Tests",
        values: { savings: 18000, monthly_income: 17000, essential_expenses: 11000, flexible_expenses: 3000 },
        params: { treatment_cost: 10000, income_loss_months: 0, health_cover: 2000 },
      },
    ],
    unexpected_expense: [
      {
        id: "ue_livestock",
        label: "Livestock Loss (₹18k)",
        scenario_name: "Dairy Cow Loss / Treatment",
        values: { savings: 15000, monthly_income: 16000, essential_expenses: 10000, flexible_expenses: 3000 },
        params: { one_time_cost: 18000, urgency_level: "high", expense_category: "Livestock Loss" },
      },
      {
        id: "ue_roof",
        label: "Roof Repair (₹18k · Low)",
        scenario_name: "Pre-Monsoon Roof Repair",
        values: { savings: 22000, monthly_income: 18000, essential_expenses: 11000, flexible_expenses: 3000 },
        params: { one_time_cost: 18000, urgency_level: "low", expense_category: "House / Roof Repair" },
      },
      {
        id: "ue_pump",
        label: "Pump Motor Burnout (₹12k)",
        scenario_name: "Irrigation Pump Repair",
        values: { savings: 16000, monthly_income: 19000, essential_expenses: 11500, flexible_expenses: 3500 },
        params: { one_time_cost: 12000, urgency_level: "critical", expense_category: "Irrigation / Pump Repair" },
      },
    ],
    custom: [
      {
        id: "cust_storm",
        label: "Storm + Equipment Repair",
        scenario_name: "Storm + Borewell Repair",
        values: { savings: 25000, monthly_income: 20000, essential_expenses: 12000, flexible_expenses: 4000 },
        params: { one_time_cost: 15000, income_loss_pct: 40, duration_months: 2, recovery_payout: 5000, urgency_level: "high" },
      },
    ],
  };

  // ==========================================================================
  // Currency & Safe HTML Utilities
  // ==========================================================================
  function formatINR(amount) {
    const num = Number(amount) || 0;
    const sign = num < 0 ? "-" : "";
    const rounded = Math.round(Math.abs(num));
    const formatted = rounded.toLocaleString("en-IN");
    return `${sign}₹${formatted}`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDate(isoString) {
    if (!isoString) return "";
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function round1(n) {
    return Math.round((n + Number.EPSILON) * 10) / 10;
  }

  function generateId() {
    const rand = Math.random().toString(16).slice(2, 14).padEnd(12, "0");
    return `sim_${rand}`;
  }

  // ==========================================================================
  // Calculation Engine (100% Parity with backend/emergency_simulator_service.py)
  // ==========================================================================
  function parseNonNegative(src, field, errors, opts = {}) {
    const {
      required = true,
      defaultVal = 0,
      label = field,
      maxVal = MAX_CURRENCY,
      valueType = "currency",
    } = opts;
    const raw = src[field];

    if (raw === undefined || raw === null || String(raw).trim() === "") {
      if (required) {
        errors[field] = `${label} is required.`;
        return defaultVal;
      }
      return defaultVal;
    }

    const num = Number(raw);
    if (!Number.isFinite(num)) {
      errors[field] = `${label} must be a valid number.`;
      return defaultVal;
    }
    if (num < 0) {
      errors[field] = `${label} cannot be negative.`;
      return defaultVal;
    }
    if (maxVal !== null && num > maxVal) {
      const limitStr =
        valueType === "percent"
          ? `${maxVal}%`
          : valueType === "months"
            ? `${maxVal} months`
            : formatINR(maxVal);
      errors[field] = `${label} cannot exceed ${limitStr}.`;
      return defaultVal;
    }
    return num;
  }

  function validateSimulationInput(payload) {
    const errors = {};
    const scenarioType = String(payload.scenario_type || "").trim().toLowerCase();
    if (!SCENARIO_LABELS[scenarioType]) {
      errors.scenario_type = "Please choose a valid emergency scenario.";
    }

    const scenarioNameRaw = String(payload.scenario_name || "").trim();
    if (scenarioNameRaw.length > 100) {
      errors.scenario_name = "Scenario name must be 100 characters or fewer.";
    }

    const notes = String(payload.notes || "").trim();
    if (notes.length > 500) {
      errors.notes = "Notes must be 500 characters or fewer.";
    }

    const savings = parseNonNegative(payload, "savings", errors, {
      required: true,
      label: "Current household savings",
    });
    const monthlyIncome = parseNonNegative(payload, "monthly_income", errors, {
      required: true,
      label: "Monthly household income",
    });
    const essentialExpenses = parseNonNegative(payload, "essential_expenses", errors, {
      required: true,
      label: "Monthly essential expenses",
    });
    const flexibleExpenses = parseNonNegative(payload, "flexible_expenses", errors, {
      required: true,
      label: "Monthly flexible expenses",
    });

    const p = payload.scenario_params || {};
    let params = {};

    if (scenarioType === "crop_failure") {
      const incomeLossPct = parseNonNegative(p, "income_loss_pct", errors, {
        required: true,
        label: "Percentage of income lost",
        maxVal: 100,
        valueType: "percent",
      });
      const durationMonths = parseNonNegative(p, "duration_months", errors, {
        required: true,
        label: "Duration (months)",
        maxVal: MAX_DURATION,
        valueType: "months",
      });
      if (!errors.duration_months && durationMonths <= 0) {
        errors.duration_months = "Duration must be greater than 0 months.";
      }
      const recoveryPayout = parseNonNegative(p, "recovery_payout", errors, {
        required: false,
        defaultVal: 0,
        label: "Expected recovery/insurance payout",
      });
      params = {
        income_loss_pct: round2(incomeLossPct),
        duration_months: round2(durationMonths),
        recovery_payout: round2(recoveryPayout),
      };
    } else if (scenarioType === "medical_emergency") {
      const treatmentCost = parseNonNegative(p, "treatment_cost", errors, {
        required: true,
        label: "Estimated treatment cost",
      });
      const incomeLossMonths = parseNonNegative(p, "income_loss_months", errors, {
        required: false,
        defaultVal: 0,
        label: "Income lost during recovery (months)",
        maxVal: MAX_DURATION,
        valueType: "months",
      });
      const healthCover = parseNonNegative(p, "health_cover", errors, {
        required: false,
        defaultVal: 0,
        label: "Existing health cover or aid",
      });
      params = {
        treatment_cost: round2(treatmentCost),
        income_loss_months: round2(incomeLossMonths),
        health_cover: round2(healthCover),
      };
    } else if (scenarioType === "unexpected_expense") {
      const oneTimeCost = parseNonNegative(p, "one_time_cost", errors, {
        required: true,
        label: "One-time cost",
      });
      const urgencyLevel = String(p.urgency_level || "high").trim().toLowerCase();
      if (!(urgencyLevel in URGENCY_MONTHS)) {
        errors.urgency_level = "Select a valid urgency level.";
      }
      const expenseCategory = String(p.expense_category || "General Repair / Loss").trim().slice(0, 60);
      params = {
        one_time_cost: round2(oneTimeCost),
        urgency_level: urgencyLevel,
        expense_category: expenseCategory,
      };
    } else if (scenarioType === "custom") {
      const oneTimeCost = parseNonNegative(p, "one_time_cost", errors, {
        required: false,
        defaultVal: 0,
        label: "One-time cost",
      });
      const incomeLossPct = parseNonNegative(p, "income_loss_pct", errors, {
        required: false,
        defaultVal: 0,
        label: "Percentage of income lost",
        maxVal: 100,
        valueType: "percent",
      });
      const durationMonths = parseNonNegative(p, "duration_months", errors, {
        required: false,
        defaultVal: 0,
        label: "Duration (months)",
        maxVal: MAX_DURATION,
        valueType: "months",
      });
      const recoveryPayout = parseNonNegative(p, "recovery_payout", errors, {
        required: false,
        defaultVal: 0,
        label: "Expected aid or payout",
      });
      const urgencyLevel = String(p.urgency_level || "high").trim().toLowerCase();
      if (!(urgencyLevel in URGENCY_MONTHS)) {
        errors.urgency_level = "Select a valid urgency level.";
      }
      if (
        !errors.one_time_cost &&
        !errors.income_loss_pct &&
        !errors.duration_months &&
        oneTimeCost === 0 &&
        (incomeLossPct === 0 || durationMonths === 0)
      ) {
        errors.one_time_cost = "Enter a one-time cost or both an income loss % and duration.";
      }
      params = {
        one_time_cost: round2(oneTimeCost),
        income_loss_pct: round2(incomeLossPct),
        duration_months: round2(durationMonths),
        recovery_payout: round2(recoveryPayout),
        urgency_level: urgencyLevel,
      };
    }

    if (Object.keys(errors).length > 0) {
      return { normalized: null, errors };
    }

    let scenarioName = scenarioNameRaw;
    if (!scenarioName) {
      scenarioName =
        scenarioType === "unexpected_expense"
          ? params.expense_category || SCENARIO_LABELS[scenarioType]
          : SCENARIO_LABELS[scenarioType];
    }

    return {
      normalized: {
        scenario_type: scenarioType,
        scenario_name: scenarioName,
        preset_id: payload.preset_id ? String(payload.preset_id).slice(0, 50) : null,
        notes,
        savings: round2(savings),
        monthly_income: round2(monthlyIncome),
        essential_expenses: round2(essentialExpenses),
        flexible_expenses: round2(flexibleExpenses),
        scenario_params: params,
      },
      errors: {},
    };
  }

  function classifyStatus(netBalance, essential, flexible, monthlyIncome) {
    if (netBalance >= 0) {
      if (essential > 0 && netBalance < essential) {
        return {
          status: "covered",
          status_label: "Covered (Tight Buffer)",
          status_summary:
            "Your buffer covers this emergency, though less than 1 month of essential expenses remains.",
        };
      }
      return {
        status: "covered",
        status_label: "Covered",
        status_summary:
          "Your current savings and expected surplus can safely absorb this emergency.",
      };
    }

    const shortfall = Math.abs(netBalance);
    const manageableCap = Math.max(
      essential * 1.5,
      flexible * 6,
      essential === 0 ? 10000 : 0,
      essential === 0 ? monthlyIncome * 0.75 : 0
    );

    if (shortfall <= manageableCap) {
      return {
        status: "manageable",
        status_label: "Manageable Shortfall",
        status_summary: `You face a gap of ${formatINR(shortfall)}, which can likely be bridged with temporary budget cuts and savings.`,
      };
    }
    return {
      status: "critical",
      status_label: "Critical Shortfall",
      status_summary: `You face a severe gap of ${formatINR(shortfall)}. Immediate cost cuts and low-interest institutional support are strongly advised.`,
    };
  }

  function buildSuggestions(data, metrics) {
    const suggestions = [];
    const scenarioType = data.scenario_type;
    const essential = data.essential_expenses;
    const flexible = data.flexible_expenses;
    const savings = data.savings;
    const shortfall = metrics.shortfall_amount;
    const planningMonths = Math.max(1, metrics.period_months);
    const remainingAfter = metrics.remaining_savings;
    const recommendedFund = essential * 3;

    // 1. Flexible expense cuts
    if (flexible > 0) {
      if (shortfall > 0) {
        const neededPerMonth = shortfall / planningMonths;
        let cutPct = Math.min(100, Math.max(10, Math.round((neededPerMonth / flexible) * 100)));
        cutPct = Math.min(100, Math.floor((cutPct + 4) / 5) * 5);
        const monthlySaved = round2(flexible * (cutPct / 100));
        const totalSaved = round2(monthlySaved * planningMonths);
        const durLabel = `${planningMonths} month${planningMonths !== 1 ? "s" : ""}`;
        suggestions.push({
          priority: 1,
          category: "expense_cut",
          tag: "High Impact",
          title: `Cut flexible expenses by ${cutPct}% during the crisis`,
          description: `Pause or trim discretionary spending (festivals, dining, travel, non-urgent purchases) by ${formatINR(monthlySaved)}/month for ${durLabel} to free up ${formatINR(totalSaved)}.`,
          monthly_impact: monthlySaved,
          total_impact: totalSaved,
        });
      } else {
        const trimMonthly = round2(flexible * 0.25);
        suggestions.push({
          priority: 2,
          category: "expense_cut",
          tag: "Resilience Tip",
          title: "Trim 25% of flexible spending to rebuild your cushion",
          description: `Redirecting ${formatINR(trimMonthly)}/month into savings restores your emergency buffer quickly after the event.`,
          monthly_impact: trimMonthly,
          total_impact: round2(trimMonthly * 3),
        });
      }
    }

    // 2. Temporary essential cost trims
    if (shortfall > 0 && essential > 0) {
      const tempTrim = round2(essential * 0.1);
      const totalTrim = round2(tempTrim * planningMonths);
      suggestions.push({
        priority: 2,
        category: "essential_trim",
        tag: "Budget Adjustment",
        title: "Explore temporary 10% savings on essential costs",
        description: `Using PDS/ration staples, cooperative bulk buying, and lower fuel/utility use can save roughly ${formatINR(tempTrim)}/month (${formatINR(totalTrim)} over the period).`,
        monthly_impact: tempTrim,
        total_impact: totalTrim,
      });
    }

    // 3. Goal Savings Jar target (Member 2 integration)
    if (shortfall > 0) {
      const jarMonthly = round2(shortfall / 12);
      suggestions.push({
        priority: 2,
        category: "savings_jar",
        tag: "Goal Savings Jar",
        title: `Save ${formatINR(jarMonthly)}/month in a Goal Savings Jar`,
        description: `Setting aside ${formatINR(jarMonthly)} each month builds ${formatINR(shortfall)} over 12 months so a similar emergency won't create a shortfall next time.`,
        monthly_impact: jarMonthly,
        total_impact: round2(shortfall),
      });
    } else if (recommendedFund > 0 && remainingAfter < recommendedFund) {
      const gapTo3Mo = round2(recommendedFund - remainingAfter);
      const jarMonthly = round2(gapTo3Mo / 12);
      suggestions.push({
        priority: 1,
        category: "savings_jar",
        tag: "Goal Savings Jar",
        title: `Rebuild a 3-month safety net (${formatINR(recommendedFund)})`,
        description: `After this event, ${formatINR(remainingAfter)} remains. Saving ${formatINR(jarMonthly)}/month for 12 months closes the ${formatINR(gapTo3Mo)} gap to a 3-month essential fund.`,
        monthly_impact: jarMonthly,
        total_impact: gapTo3Mo,
      });
    } else {
      suggestions.push({
        priority: 3,
        category: "savings_jar",
        tag: "Goal Savings Jar",
        title: "Maintain your healthy emergency reserve",
        description: `Even after absorbing this shock, you keep ${formatINR(remainingAfter)} in reserve. Consider directing surplus income to seasonal or long-term goals.`,
        monthly_impact: 0,
        total_impact: 0,
      });
    }

    // 4. Scenario-specific rural relief schemes
    if (scenarioType === "crop_failure") {
      suggestions.push({
        priority: 3,
        category: "relief_scheme",
        tag: "Safety Net",
        title: "Check PMFBY crop insurance and seasonal income backup",
        description:
          "Report crop loss within 72 hours under Pradhan Mantri Fasal Bima Yojana (PMFBY), explore temporary MGNREGA wage work, and review lean-month buffers in the Seasonal Planner.",
        monthly_impact: 0,
        total_impact: 0,
      });
    } else if (scenarioType === "medical_emergency") {
      suggestions.push({
        priority: 3,
        category: "relief_scheme",
        tag: "Health Cover",
        title: "Verify Ayushman Bharat (PM-JAY) or state health schemes",
        description:
          "Eligible rural families can reduce hospitalization bills through PM-JAY, state health cards, or Jan Aushadhi generic pharmacies to lower medicine expenses significantly.",
        monthly_impact: 0,
        total_impact: 0,
      });
    } else if (scenarioType === "unexpected_expense") {
      const urgency = data.scenario_params.urgency_level || "high";
      if (urgency === "low" || urgency === "medium") {
        suggestions.push({
          priority: 3,
          category: "planning",
          tag: "Timing Strategy",
          title: "Spread this cost using a mini sinking fund",
          description:
            "Since this expense is not an immediate crisis, stagger repairs or pay in scheduled installments using monthly surplus rather than draining all household cash at once.",
          monthly_impact: 0,
          total_impact: 0,
        });
      } else {
        suggestions.push({
          priority: 3,
          category: "relief_scheme",
          tag: "Protection Tip",
          title: "Consider asset or livestock micro-insurance",
          description:
            "Small annual premiums for livestock, pump, or home protection help turn large sudden losses into predictable seasonal expenses.",
          monthly_impact: 0,
          total_impact: 0,
        });
      }
    } else {
      suggestions.push({
        priority: 3,
        category: "planning",
        tag: "Seasonal Planning",
        title: "Review cash flow across harvest and lean months",
        description:
          "Pair this custom stress test with your Seasonal Income & Expense Planner to identify which months can safely absorb extra savings contributions.",
        monthly_impact: 0,
        total_impact: 0,
      });
    }

    // 5. Formal aid / high-interest loan warning
    const flexTotalPossible = flexible * planningMonths;
    if (metrics.status === "critical" || (shortfall > 0 && shortfall > flexTotalPossible)) {
      const remainingGap = Math.max(0, shortfall - flexTotalPossible);
      suggestions.push({
        priority: 1,
        category: "aid_warning",
        tag: "Warning",
        title: "Avoid high-interest informal loans for the remaining gap",
        description: `Even after cutting flexible spending, a gap of roughly ${formatINR(remainingGap)} remains. Prefer low-interest options such as SHG/community savings, cooperative banks, Kisan Credit Card (KCC), or government relief funds over informal moneylenders.`,
        monthly_impact: 0,
        total_impact: round2(remainingGap),
      });
    }

    // 6. Zero-savings warning
    if (savings === 0 && essential > 0) {
      suggestions.push({
        priority: 1,
        category: "warning",
        tag: "Urgent",
        title: "Zero emergency savings detected",
        description: `Without savings, your survival runway is 0 months. Aim to build a starter cushion of at least 1 month of essential expenses (${formatINR(essential)}) first.`,
        monthly_impact: round2(essential / 6),
        total_impact: round2(essential),
      });
    }

    suggestions.sort((a, b) => a.priority - b.priority);
    return suggestions;
  }

  function calculateSimulation(normalized) {
    const scenarioType = normalized.scenario_type;
    const p = normalized.scenario_params;
    const savings = normalized.savings;
    const monthlyIncome = normalized.monthly_income;
    const essential = normalized.essential_expenses;
    const flexible = normalized.flexible_expenses;

    const totalMonthlyExpenses = essential + flexible;
    const normalMonthlySurplus = monthlyIncome - totalMonthlyExpenses;

    const survivalRunwayMonths = essential > 0 ? round1(savings / essential) : null;
    const runwayDisplay =
      survivalRunwayMonths !== null ? `${survivalRunwayMonths.toFixed(1)} months` : "No essential expenses";
    const fullExpenseRunwayMonths =
      totalMonthlyExpenses > 0 ? round1(savings / totalMonthlyExpenses) : null;

    let oneTimeCost = 0;
    let grossIncomeLoss = 0;
    let recoveryAid = 0;
    let periodMonths = 0;
    let periodExplanation = "";

    if (scenarioType === "crop_failure") {
      const pct = p.income_loss_pct;
      periodMonths = p.duration_months;
      recoveryAid = p.recovery_payout;
      grossIncomeLoss = monthlyIncome * (pct / 100) * periodMonths;
      periodExplanation = `${pct}% income loss over ${periodMonths} month${periodMonths !== 1 ? "s" : ""}`;
    } else if (scenarioType === "medical_emergency") {
      oneTimeCost = p.treatment_cost;
      periodMonths = p.income_loss_months;
      recoveryAid = p.health_cover;
      grossIncomeLoss = monthlyIncome * periodMonths;
      periodExplanation =
        periodMonths > 0
          ? `Treatment bill plus ${periodMonths} month${periodMonths !== 1 ? "s" : ""} recovery with lost income`
          : "Immediate treatment cost (no income lost during recovery)";
    } else if (scenarioType === "unexpected_expense") {
      oneTimeCost = p.one_time_cost;
      const urgency = p.urgency_level;
      periodMonths = URGENCY_MONTHS[urgency] ?? 0;
      periodExplanation =
        periodMonths === 0
          ? "Immediate one-time cost (covered from current savings)"
          : `${urgency.charAt(0).toUpperCase() + urgency.slice(1)} urgency — spread over ${periodMonths} month${periodMonths !== 1 ? "s" : ""} of surplus`;
    } else {
      oneTimeCost = p.one_time_cost;
      const pct = p.income_loss_pct;
      const dur = p.duration_months;
      recoveryAid = p.recovery_payout;
      const urgency = p.urgency_level;
      grossIncomeLoss = monthlyIncome * (pct / 100) * dur;
      periodMonths = dur > 0 ? dur : URGENCY_MONTHS[urgency] ?? 0;
      if (dur > 0) {
        periodExplanation = `Custom impact over ${periodMonths} month${periodMonths !== 1 ? "s" : ""}`;
      } else if (periodMonths > 0) {
        periodExplanation = `Custom cost cushioned over ${periodMonths} month${periodMonths !== 1 ? "s" : ""}`;
      } else {
        periodExplanation = "Immediate custom emergency cost";
      }
    }

    const grossImpact = round2(oneTimeCost + grossIncomeLoss);
    const appliedAid = round2(Math.min(grossImpact, recoveryAid));
    const totalImpact = round2(Math.max(0, grossImpact - recoveryAid));

    const periodSurplus = round2(normalMonthlySurplus * periodMonths);
    const positivePeriodSurplus = round2(Math.max(0, periodSurplus));
    const baselinePeriodDeficit = round2(Math.max(0, -periodSurplus));

    const availableBuffer = round2(savings + positivePeriodSurplus);
    const totalCashNeeded = round2(totalImpact + baselinePeriodDeficit);
    const netBalance = round2(availableBuffer - totalCashNeeded);

    const shortfallAmount = round2(Math.max(0, -netBalance));
    const surplusRemaining = round2(Math.max(0, netBalance));
    const remainingSavings = round2(netBalance);

    const postEmergencyRunway =
      essential > 0 ? round1(Math.max(0, netBalance) / essential) : null;
    const coverageRatioPct =
      totalCashNeeded === 0
        ? 100.0
        : round1(Math.min(200, (availableBuffer / totalCashNeeded) * 100));

    const statusInfo = classifyStatus(netBalance, essential, flexible, monthlyIncome);

    const results = {
      gross_impact: grossImpact,
      one_time_cost: round2(oneTimeCost),
      gross_income_loss: round2(grossIncomeLoss),
      recovery_aid_entered: round2(recoveryAid),
      recovery_aid_applied: appliedAid,
      total_impact: totalImpact,
      period_months: round2(periodMonths),
      period_explanation: periodExplanation,
      total_monthly_expenses: round2(totalMonthlyExpenses),
      normal_monthly_surplus: round2(normalMonthlySurplus),
      period_surplus: periodSurplus,
      positive_period_surplus: positivePeriodSurplus,
      baseline_period_deficit: baselinePeriodDeficit,
      available_buffer: availableBuffer,
      total_cash_needed: totalCashNeeded,
      net_balance: netBalance,
      shortfall_amount: shortfallAmount,
      surplus_remaining: surplusRemaining,
      remaining_savings: remainingSavings,
      survival_runway_months: survivalRunwayMonths,
      full_expense_runway_months: fullExpenseRunwayMonths,
      post_emergency_runway_months: postEmergencyRunway,
      runway_display: runwayDisplay,
      coverage_ratio_pct: coverageRatioPct,
      status: statusInfo.status,
      status_label: statusInfo.status_label,
      status_summary: statusInfo.status_summary,
    };

    const suggestions = buildSuggestions(normalized, results);

    const breakdown = {
      savings_before: round2(savings),
      period_surplus_added: positivePeriodSurplus,
      available_buffer: availableBuffer,
      total_impact: totalImpact,
      baseline_period_deficit: baselinePeriodDeficit,
      savings_after: round2(Math.max(0, netBalance)),
      shortfall: shortfallAmount,
    };

    return {
      inputs: normalized,
      results,
      breakdown,
      suggestions,
    };
  }

  // ==========================================================================
  // Local Storage Store (Fallback when Flask API is unavailable)
  // ==========================================================================
  function readLocalStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeLocalStore(items) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors in restricted browsing modes
    }
  }

  function buildSeedSimulations() {
    const seeds = [
      {
        scenario_type: "crop_failure",
        scenario_name: "Kharif Drought (75% Loss)",
        preset_id: "cf_drought_severe",
        notes: "Assuming PMFBY payout of ₹8,000 received before Rabi sowing.",
        savings: 30000,
        monthly_income: 20000,
        essential_expenses: 12000,
        flexible_expenses: 4000,
        scenario_params: { income_loss_pct: 75, duration_months: 4, recovery_payout: 8000 },
        daysAgo: 2,
      },
      {
        scenario_type: "medical_emergency",
        scenario_name: "Emergency Hospitalization",
        preset_id: "med_hospital",
        notes: "Checking buffer gap if Ayushman Bharat covers ₹20,000.",
        savings: 25000,
        monthly_income: 18000,
        essential_expenses: 10000,
        flexible_expenses: 3000,
        scenario_params: { treatment_cost: 60000, income_loss_months: 1.5, health_cover: 20000 },
        daysAgo: 5,
      },
      {
        scenario_type: "unexpected_expense",
        scenario_name: "Pre-Monsoon Roof Repair",
        preset_id: "ue_roof",
        notes: "Can be planned over 2 months before heavy rain.",
        savings: 22000,
        monthly_income: 18000,
        essential_expenses: 11000,
        flexible_expenses: 3000,
        scenario_params: { one_time_cost: 18000, urgency_level: "low", expense_category: "House / Roof Repair" },
        daysAgo: 9,
      },
    ];

    return seeds.map((seed) => {
      const { normalized } = validateSimulationInput(seed);
      const calc = calculateSimulation(normalized);
      const ts = new Date(Date.now() - seed.daysAgo * 86400000).toISOString();
      return {
        id: generateId(),
        scenario_type: normalized.scenario_type,
        scenario_name: normalized.scenario_name,
        preset_id: normalized.preset_id,
        notes: normalized.notes,
        inputs: normalized,
        results: calc.results,
        breakdown: calc.breakdown,
        suggestions: calc.suggestions,
        created_at: ts,
        updated_at: ts,
      };
    });
  }

  function ensureLocalSeeds() {
    const existing = readLocalStore();
    if (existing === null) {
      const seeded = buildSeedSimulations();
      writeLocalStore(seeded);
      return seeded;
    }
    return existing;
  }

  // ==========================================================================
  // API Client Layer (Calls Flask Blueprint, gracefully falls back to Local)
  // ==========================================================================
  const EmergencySimulatorAPI = {
    mode: "local", // "live" | "local"

    setMode(newMode) {
      this.mode = newMode;
      const badge = document.getElementById("connection-badge");
      const text = document.getElementById("connection-text");
      if (!badge || !text) return;
      if (newMode === "live") {
        badge.classList.remove("mode-local");
        badge.classList.add("mode-live");
        text.textContent = "Connected to Flask API";
      } else {
        badge.classList.remove("mode-live");
        badge.classList.add("mode-local");
        text.textContent = "Standalone Mode (Local)";
      }
    },

    async _tryFetch(path, options = {}) {
      // Skip network probe on file:// origin so console stays clean
      if (window.location.protocol === "file:") {
        throw new Error("FILE_PROTOCOL");
      }
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1800);
      try {
        const res = await fetch(`${API_BASE}${path}`, {
          ...options,
          headers: {
            "Content-Type": "application/json",
            ...(options.headers || {}),
          },
          signal: controller.signal,
        });
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          throw new Error("NON_JSON_RESPONSE");
        }
        const json = await res.json();
        if (!res.ok) {
          const err = new Error(json.error || `HTTP ${res.status}`);
          err.isApiValidation = res.status === 400;
          err.fieldErrors = json.field_errors || {};
          throw err;
        }
        this.setMode("live");
        return json;
      } finally {
        clearTimeout(timeoutId);
      }
    },

    async simulate(payload) {
      try {
        const json = await this._tryFetch("/simulate", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        return { record: json.data, saved: Boolean(json.saved), source: "live" };
      } catch (err) {
        if (err.isApiValidation) {
          throw err;
        }
        // Fallback: validate and calculate locally
        this.setMode("local");
        const { normalized, errors } = validateSimulationInput(payload);
        if (!normalized || Object.keys(errors).length > 0) {
          const valErr = new Error("Validation failed. Please fix the highlighted fields.");
          valErr.isApiValidation = true;
          valErr.fieldErrors = errors;
          throw valErr;
        }
        const calc = calculateSimulation(normalized);
        const now = new Date().toISOString();
        const record = {
          id: generateId(),
          scenario_type: normalized.scenario_type,
          scenario_name: normalized.scenario_name,
          preset_id: normalized.preset_id,
          notes: normalized.notes,
          inputs: normalized,
          results: calc.results,
          breakdown: calc.breakdown,
          suggestions: calc.suggestions,
          created_at: now,
          updated_at: now,
        };
        if (payload.save) {
          const items = ensureLocalSeeds();
          items.unshift(record);
          writeLocalStore(items);
        }
        return { record, saved: Boolean(payload.save), source: "local" };
      }
    },

    async listSimulations(scenarioFilter = "all") {
      const qs =
        scenarioFilter && scenarioFilter !== "all"
          ? `?scenario_type=${encodeURIComponent(scenarioFilter)}`
          : "";
      try {
        const json = await this._tryFetch(`/simulations${qs}`, { method: "GET" });
        return json.data || [];
      } catch {
        this.setMode("local");
        let items = ensureLocalSeeds();
        if (scenarioFilter && scenarioFilter !== "all") {
          items = items.filter((item) => item.scenario_type === scenarioFilter);
        }
        return items.slice().sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
      }
    },

    async getSimulation(id) {
      try {
        const json = await this._tryFetch(`/simulations/${encodeURIComponent(id)}`, {
          method: "GET",
        });
        return json.data;
      } catch {
        this.setMode("local");
        const items = ensureLocalSeeds();
        return items.find((item) => item.id === id) || null;
      }
    },

    async updateSimulation(id, updates) {
      try {
        const json = await this._tryFetch(`/simulations/${encodeURIComponent(id)}`, {
          method: "PUT",
          body: JSON.stringify(updates),
        });
        return json.data;
      } catch (err) {
        if (err.isApiValidation) throw err;
        this.setMode("local");
        const items = ensureLocalSeeds();
        const idx = items.findIndex((item) => item.id === id);
        if (idx === -1) return null;
        const existing = items[idx];
        const merged = {
          ...existing.inputs,
          ...updates,
          scenario_params: {
            ...(existing.inputs.scenario_params || {}),
            ...(updates.scenario_params || {}),
          },
        };
        const { normalized, errors } = validateSimulationInput(merged);
        if (!normalized || Object.keys(errors).length > 0) {
          const valErr = new Error("Validation failed.");
          valErr.isApiValidation = true;
          valErr.fieldErrors = errors;
          throw valErr;
        }
        const calc = calculateSimulation(normalized);
        const updated = {
          ...existing,
          scenario_type: normalized.scenario_type,
          scenario_name: normalized.scenario_name,
          preset_id: normalized.preset_id,
          notes: normalized.notes,
          inputs: normalized,
          results: calc.results,
          breakdown: calc.breakdown,
          suggestions: calc.suggestions,
          updated_at: new Date().toISOString(),
        };
        items[idx] = updated;
        writeLocalStore(items);
        return updated;
      }
    },

    async deleteSimulation(id) {
      try {
        await this._tryFetch(`/simulations/${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        return true;
      } catch {
        this.setMode("local");
        const items = ensureLocalSeeds();
        const next = items.filter((item) => item.id !== id);
        writeLocalStore(next);
        return next.length !== items.length;
      }
    },
  };

  // ==========================================================================
  // UI State & DOM Rendering
  // ==========================================================================
  let activeScenario = "crop_failure";
  let activePresetId = null;

  const $ = (id) => document.getElementById(id);

  function renderPresets() {
    const container = $("preset-container");
    const list = PRESETS[activeScenario] || [];
    container.innerHTML = "";
    list.forEach((preset) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `preset-pill${preset.id === activePresetId ? " active" : ""}`;
      btn.textContent = preset.label;
      btn.addEventListener("click", () => applyPreset(preset));
      container.appendChild(btn);
    });
  }

  function applyPreset(preset) {
    activePresetId = preset.id;
    $("savings").value = preset.values.savings;
    $("monthly_income").value = preset.values.monthly_income;
    $("essential_expenses").value = preset.values.essential_expenses;
    $("flexible_expenses").value = preset.values.flexible_expenses;
    $("sim_label").value = preset.scenario_name;

    if (activeScenario === "crop_failure") {
      $("cf_income_loss_pct").value = preset.params.income_loss_pct;
      $("cf_duration_months").value = preset.params.duration_months;
      $("cf_recovery_payout").value = preset.params.recovery_payout;
    } else if (activeScenario === "medical_emergency") {
      $("med_treatment_cost").value = preset.params.treatment_cost;
      $("med_income_loss_months").value = preset.params.income_loss_months;
      $("med_health_cover").value = preset.params.health_cover;
    } else if (activeScenario === "unexpected_expense") {
      $("ue_one_time_cost").value = preset.params.one_time_cost;
      $("ue_urgency_level").value = preset.params.urgency_level;
      $("ue_category").value = preset.params.expense_category || "Livestock Loss";
    } else if (activeScenario === "custom") {
      $("cust_scenario_name").value = preset.scenario_name;
      $("cust_one_time_cost").value = preset.params.one_time_cost;
      $("cust_income_loss_pct").value = preset.params.income_loss_pct;
      $("cust_duration_months").value = preset.params.duration_months;
      $("cust_recovery_payout").value = preset.params.recovery_payout;
      $("cust_urgency_level").value = preset.params.urgency_level;
    }

    clearErrors();
    updateBaselinePreview();
    renderPresets();
    runAndRender(false);
  }

  function switchScenario(scenarioType) {
    activeScenario = scenarioType;
    activePresetId = null;

    document.querySelectorAll(".scenario-card").forEach((card) => {
      const isActive = card.dataset.scenario === scenarioType;
      card.classList.toggle("active", isActive);
      card.setAttribute("aria-checked", isActive ? "true" : "false");
    });

    document.querySelectorAll(".scenario-fields").forEach((block) => {
      block.classList.toggle("hidden", block.dataset.fields !== scenarioType);
    });

    const headingMap = {
      crop_failure: "Crop Failure Parameters",
      medical_emergency: "Medical Emergency Parameters",
      unexpected_expense: "Unexpected Expense Parameters",
      custom: "Custom Scenario Parameters",
    };
    $("scenario-params-heading").textContent = headingMap[scenarioType] || "Scenario Parameters";

    clearErrors();
    renderPresets();
  }

  function updateBaselinePreview() {
    const income = Number($("monthly_income").value) || 0;
    const essential = Number($("essential_expenses").value) || 0;
    const flexible = Number($("flexible_expenses").value) || 0;
    const totalExp = essential + flexible;
    const surplus = income - totalExp;

    $("preview-total-expenses").textContent = formatINR(totalExp);
    const surplusEl = $("preview-monthly-surplus");
    surplusEl.textContent = formatINR(surplus);
    surplusEl.className = surplus >= 0 ? "text-green" : "text-red";
  }

  function clearErrors() {
    document.querySelectorAll(".error-msg").forEach((el) => {
      el.textContent = "";
    });
    document.querySelectorAll(".is-invalid").forEach((el) => {
      el.classList.remove("is-invalid");
    });
    $("form-error-banner").classList.add("hidden");
    $("form-error-banner").textContent = "";
  }

  function showFieldErrors(errors) {
    clearErrors();
    const fieldToElementId = {
      savings: ["savings", "err-savings"],
      monthly_income: ["monthly_income", "err-monthly_income"],
      essential_expenses: ["essential_expenses", "err-essential_expenses"],
      flexible_expenses: ["flexible_expenses", "err-flexible_expenses"],
      income_loss_pct:
        activeScenario === "custom"
          ? ["cust_income_loss_pct", "err-cust_income_loss_pct"]
          : ["cf_income_loss_pct", "err-income_loss_pct"],
      duration_months:
        activeScenario === "custom"
          ? ["cust_duration_months", "err-cust_duration_months"]
          : ["cf_duration_months", "err-duration_months"],
      recovery_payout:
        activeScenario === "custom"
          ? ["cust_recovery_payout", "err-cust_recovery_payout"]
          : ["cf_recovery_payout", "err-recovery_payout"],
      treatment_cost: ["med_treatment_cost", "err-treatment_cost"],
      income_loss_months: ["med_income_loss_months", "err-income_loss_months"],
      health_cover: ["med_health_cover", "err-health_cover"],
      one_time_cost:
        activeScenario === "custom"
          ? ["cust_one_time_cost", "err-cust_one_time_cost"]
          : ["ue_one_time_cost", "err-one_time_cost"],
      urgency_level:
        activeScenario === "custom"
          ? ["cust_urgency_level", "err-urgency_level"]
          : ["ue_urgency_level", "err-urgency_level"],
      scenario_name: ["cust_scenario_name", "err-scenario_name"],
    };

    const messages = [];
    Object.entries(errors).forEach(([field, msg]) => {
      messages.push(msg);
      const mapping = fieldToElementId[field];
      if (mapping) {
        const inputEl = $(mapping[0]);
        const errEl = $(mapping[1]);
        if (inputEl) inputEl.classList.add("is-invalid");
        if (errEl) errEl.textContent = msg;
      }
    });

    if (messages.length > 0) {
      const banner = $("form-error-banner");
      banner.textContent = `Please fix ${messages.length} issue${messages.length > 1 ? "s" : ""} above to run the simulation.`;
      banner.classList.remove("hidden");
    }
  }

  function gatherPayload(save = false) {
    let scenarioParams = {};
    let scenarioName = $("sim_label").value.trim();

    if (activeScenario === "crop_failure") {
      scenarioParams = {
        income_loss_pct: $("cf_income_loss_pct").value,
        duration_months: $("cf_duration_months").value,
        recovery_payout: $("cf_recovery_payout").value,
      };
    } else if (activeScenario === "medical_emergency") {
      scenarioParams = {
        treatment_cost: $("med_treatment_cost").value,
        income_loss_months: $("med_income_loss_months").value,
        health_cover: $("med_health_cover").value,
      };
    } else if (activeScenario === "unexpected_expense") {
      scenarioParams = {
        one_time_cost: $("ue_one_time_cost").value,
        urgency_level: $("ue_urgency_level").value,
        expense_category: $("ue_category").value,
      };
    } else if (activeScenario === "custom") {
      const customName = $("cust_scenario_name").value.trim();
      if (customName) scenarioName = customName;
      scenarioParams = {
        one_time_cost: $("cust_one_time_cost").value,
        income_loss_pct: $("cust_income_loss_pct").value,
        duration_months: $("cust_duration_months").value,
        recovery_payout: $("cust_recovery_payout").value,
        urgency_level: $("cust_urgency_level").value,
      };
    }

    return {
      scenario_type: activeScenario,
      scenario_name: scenarioName,
      preset_id: activePresetId,
      notes: $("sim_notes").value.trim(),
      savings: $("savings").value,
      monthly_income: $("monthly_income").value,
      essential_expenses: $("essential_expenses").value,
      flexible_expenses: $("flexible_expenses").value,
      scenario_params: scenarioParams,
      save,
    };
  }

  function renderResults(record) {
    const { inputs, results, breakdown, suggestions } = record;

    // Status banner
    const bar = $("outcome-badge-bar");
    bar.className = `outcome-status status-${results.status}`;
    $("status-pill").textContent = results.status_label;
    const periodText =
      results.period_months > 0
        ? `${results.period_months} month${results.period_months !== 1 ? "s" : ""}`
        : "Immediate";
    $("status-scenario-meta").textContent = `${SCENARIO_LABELS[inputs.scenario_type] || inputs.scenario_type} · ${periodText}`;
    $("coverage-pill").textContent = `${Math.min(100, Math.round(results.coverage_ratio_pct))}% covered`;

    // Hero Net Outcome
    const netLabel = $("net-outcome-label");
    const netAmt = $("net-outcome-amount");
    if (results.net_balance >= 0) {
      netLabel.textContent = "Net Surplus Remaining";
      netAmt.textContent = `+${formatINR(results.net_balance)}`;
      netAmt.className = "outcome-amount text-green";
    } else {
      netLabel.textContent = "Net Financial Shortfall";
      netAmt.textContent = formatINR(results.net_balance);
      netAmt.className = `outcome-amount ${results.status === "critical" ? "text-red" : "text-amber"}`;
    }
    $("status-summary-text").textContent = results.status_summary;

    // 4 KPI Tiles
    $("kpi-total-impact").textContent = formatINR(results.total_impact);
    $("kpi-impact-note").textContent =
      results.recovery_aid_applied > 0
        ? `After ${formatINR(results.recovery_aid_applied)} aid/cover`
        : results.gross_income_loss > 0
          ? `Includes ${formatINR(results.gross_income_loss)} income loss`
          : "No insurance/aid deducted";

    $("kpi-available-buffer").textContent = formatINR(results.available_buffer);
    $("kpi-buffer-note").textContent =
      results.positive_period_surplus > 0
        ? `${formatINR(inputs.savings)} + ${formatINR(results.positive_period_surplus)} surplus`
        : results.baseline_period_deficit > 0
          ? "Savings only (monthly deficit)"
          : "Current savings only";

    $("kpi-runway").textContent =
      results.survival_runway_months !== null
        ? `${results.survival_runway_months.toFixed(1)} months`
        : "No essentials";
    $("kpi-runway-note").textContent =
      results.survival_runway_months !== null
        ? "Current savings ÷ essential costs"
        : "Essential expenses set to ₹0";

    const afterPositive = Math.max(0, results.net_balance);
    $("kpi-after-savings").textContent = formatINR(afterPositive);
    $("kpi-after-note").textContent =
      results.post_emergency_runway_months !== null
        ? `${results.post_emergency_runway_months.toFixed(1)} mo essential cover left`
        : "Essential expenses set to ₹0";

    // Visual Breakdown Chart
    $("period-explanation-text").textContent = results.period_explanation;
    const clampedCoverage = Math.max(0, Math.min(100, results.coverage_ratio_pct));
    $("coverage-ratio-text").textContent = `${Math.min(200, results.coverage_ratio_pct).toFixed(1)}%`;
    const progFill = $("coverage-progress-fill");
    progFill.style.width = `${clampedCoverage}%`;
    progFill.style.backgroundColor =
      results.status === "covered"
        ? "var(--safe-bar)"
        : results.status === "manageable"
          ? "var(--warn-bar)"
          : "var(--danger-bar)";
    $("coverage-progressbar").setAttribute("aria-valuenow", String(Math.round(clampedCoverage)));

    const maxScale = Math.max(
      1,
      breakdown.savings_before,
      breakdown.available_buffer,
      breakdown.total_impact,
      breakdown.baseline_period_deficit,
      Math.abs(results.net_balance)
    );

    const setBar = (valId, barId, amount, colorClass) => {
      $(valId).textContent = formatINR(amount);
      const barEl = $(barId);
      const pct = Math.min(100, (Math.abs(amount) / maxScale) * 100);
      barEl.style.width = `${pct.toFixed(1)}%`;
      if (colorClass) barEl.className = `bar-fill ${colorClass}`;
    };

    setBar("chart-before-val", "chart-before-bar", breakdown.savings_before, "bar-sage");
    setBar("chart-buffer-val", "chart-buffer-bar", breakdown.available_buffer, "bar-green");
    setBar("chart-impact-val", "chart-impact-bar", breakdown.total_impact, "bar-amber");

    const deficitRow = $("chart-deficit-row");
    if (breakdown.baseline_period_deficit > 0) {
      deficitRow.classList.remove("hidden");
      setBar("chart-deficit-val", "chart-deficit-bar", breakdown.baseline_period_deficit, "bar-red");
    } else {
      deficitRow.classList.add("hidden");
    }

    if (results.net_balance >= 0) {
      $("chart-after-label").textContent = "Savings Remaining After Event";
      setBar("chart-after-val", "chart-after-bar", results.net_balance, "bar-safe");
    } else {
      $("chart-after-label").textContent = "Unfunded Shortfall After Event";
      setBar("chart-after-val", "chart-after-bar", results.net_balance, "bar-red");
    }

    // Equation summary
    $("eq-buffer").textContent = formatINR(results.available_buffer);
    $("eq-needed-label").textContent =
      results.baseline_period_deficit > 0 ? "Impact + Deficit" : "Net Impact";
    $("eq-impact").textContent = formatINR(results.total_cash_needed);
    const eqBal = $("eq-balance");
    eqBal.textContent =
      results.net_balance >= 0 ? `+${formatINR(results.net_balance)}` : formatINR(results.net_balance);
    eqBal.className =
      results.status === "covered"
        ? "text-green"
        : results.status === "manageable"
          ? "text-amber"
          : "text-red";

    // Suggestions List
    const listEl = $("suggestions-list");
    listEl.innerHTML = "";
    suggestions.forEach((s) => {
      const card = document.createElement("article");
      card.className = `suggestion-item cat-${escapeHtml(s.category)}`;
      const impactText =
        s.monthly_impact > 0
          ? `${formatINR(s.monthly_impact)}/mo`
          : s.total_impact > 0
            ? formatINR(s.total_impact)
            : "";

      card.innerHTML = `
        <div class="suggestion-top">
          <span class="suggestion-tag">${escapeHtml(s.tag)}</span>
          ${impactText ? `<span class="suggestion-impact">${escapeHtml(impactText)}</span>` : ""}
        </div>
        <h3>${escapeHtml(s.title)}</h3>
        <p>${escapeHtml(s.description)}</p>
      `;
      listEl.appendChild(card);
    });
  }

  function showToast(message) {
    const el = $("history-toast");
    el.textContent = message;
    el.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.classList.add("hidden");
    }, 3500);
  }

  async function renderHistory() {
    const filterVal = $("history-filter").value;
    const items = await EmergencySimulatorAPI.listSimulations(filterVal);
    const listEl = $("history-list");
    const emptyEl = $("history-empty");
    listEl.innerHTML = "";

    if (items.length === 0) {
      emptyEl.classList.remove("hidden");
      return;
    }
    emptyEl.classList.add("hidden");

    items.forEach((item) => {
      const res = item.results;
      const card = document.createElement("article");
      card.className = "history-card";
      const netText = res.net_balance >= 0 ? `+${formatINR(res.net_balance)}` : formatINR(res.net_balance);

      card.innerHTML = `
        <div class="history-card-top">
          <div>
            <h3>${escapeHtml(item.scenario_name)}</h3>
            <p class="history-type">${escapeHtml(SCENARIO_LABELS[item.scenario_type] || item.scenario_type)}</p>
          </div>
          <span class="history-status-badge badge-${escapeHtml(res.status)}">
            ${escapeHtml(res.status === "covered" ? "Covered" : res.status === "manageable" ? "Manageable" : "Critical")}
          </span>
        </div>
        <div class="history-metrics">
          <div><span>Impact</span><strong>${escapeHtml(formatINR(res.total_impact))}</strong></div>
          <div><span>Buffer</span><strong>${escapeHtml(formatINR(res.available_buffer))}</strong></div>
          <div><span>Balance</span><strong>${escapeHtml(netText)}</strong></div>
        </div>
        ${item.notes ? `<p class="history-notes">"${escapeHtml(item.notes)}"</p>` : ""}
        <p class="history-date">Saved ${escapeHtml(formatDate(item.updated_at || item.created_at))}</p>
        <div class="history-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="load" data-id="${escapeHtml(item.id)}">Load</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="edit" data-id="${escapeHtml(item.id)}">Edit Notes</button>
          <button type="button" class="btn btn-danger-ghost btn-sm" data-action="delete" data-id="${escapeHtml(item.id)}">Delete</button>
        </div>
      `;

      card.querySelector('[data-action="load"]').addEventListener("click", () => loadIntoForm(item));
      card.querySelector('[data-action="edit"]').addEventListener("click", () => openEditModal(item));
      card.querySelector('[data-action="delete"]').addEventListener("click", async () => {
        await EmergencySimulatorAPI.deleteSimulation(item.id);
        await renderHistory();
        showToast(`Deleted "${item.scenario_name}".`);
      });

      listEl.appendChild(card);
    });
  }

  function loadIntoForm(item) {
    const inp = item.inputs;
    switchScenario(inp.scenario_type);
    activePresetId = inp.preset_id || null;
    $("savings").value = inp.savings;
    $("monthly_income").value = inp.monthly_income;
    $("essential_expenses").value = inp.essential_expenses;
    $("flexible_expenses").value = inp.flexible_expenses;
    $("sim_label").value = inp.scenario_name || "";
    $("sim_notes").value = inp.notes || "";

    const p = inp.scenario_params || {};
    if (inp.scenario_type === "crop_failure") {
      $("cf_income_loss_pct").value = p.income_loss_pct ?? 0;
      $("cf_duration_months").value = p.duration_months ?? 1;
      $("cf_recovery_payout").value = p.recovery_payout ?? 0;
    } else if (inp.scenario_type === "medical_emergency") {
      $("med_treatment_cost").value = p.treatment_cost ?? 0;
      $("med_income_loss_months").value = p.income_loss_months ?? 0;
      $("med_health_cover").value = p.health_cover ?? 0;
    } else if (inp.scenario_type === "unexpected_expense") {
      $("ue_one_time_cost").value = p.one_time_cost ?? 0;
      $("ue_urgency_level").value = p.urgency_level || "high";
      $("ue_category").value = p.expense_category || "Livestock Loss";
    } else if (inp.scenario_type === "custom") {
      $("cust_scenario_name").value = inp.scenario_name || "";
      $("cust_one_time_cost").value = p.one_time_cost ?? 0;
      $("cust_income_loss_pct").value = p.income_loss_pct ?? 0;
      $("cust_duration_months").value = p.duration_months ?? 0;
      $("cust_recovery_payout").value = p.recovery_payout ?? 0;
      $("cust_urgency_level").value = p.urgency_level || "high";
    }

    updateBaselinePreview();
    renderPresets();
    renderResults(item);
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast(`Loaded "${item.scenario_name}" into the simulator.`);
  }

  function openEditModal(item) {
    $("edit-sim-id").value = item.id;
    $("edit-sim-name").value = item.scenario_name || "";
    $("edit-sim-notes").value = item.notes || "";
    $("edit-modal").classList.remove("hidden");
    $("edit-sim-name").focus();
  }

  function closeEditModal() {
    $("edit-modal").classList.add("hidden");
  }

  async function runAndRender(save = false) {
    clearErrors();
    const payload = gatherPayload(save);
    try {
      const { record, saved, source } = await EmergencySimulatorAPI.simulate(payload);
      renderResults(record);
      if (saved) {
        await renderHistory();
        showToast(
          `Saved "${record.scenario_name}" to ${source === "live" ? "database" : "local history"}.`
        );
      }
    } catch (err) {
      if (err.isApiValidation && err.fieldErrors) {
        showFieldErrors(err.fieldErrors);
      } else {
        const banner = $("form-error-banner");
        banner.textContent = err.message || "Unable to run simulation.";
        banner.classList.remove("hidden");
      }
    }
  }

  function resetFormToDefault() {
    switchScenario("crop_failure");
    applyPreset(PRESETS.crop_failure[0]);
    $("sim_notes").value = "";
  }

  // ==========================================================================
  // Event Binding & Boot
  // ==========================================================================
  function init() {
    // Scenario selector cards
    document.querySelectorAll(".scenario-card").forEach((card) => {
      card.addEventListener("click", () => {
        switchScenario(card.dataset.scenario);
        const defaultPreset = (PRESETS[activeScenario] || [])[0];
        if (defaultPreset) {
          applyPreset(defaultPreset);
        }
      });
    });

    // Live baseline surplus calculation while typing
    ["monthly_income", "essential_expenses", "flexible_expenses"].forEach((id) => {
      $(id).addEventListener("input", updateBaselinePreview);
    });

    // Form submit = Run Simulation
    $("simulator-form").addEventListener("submit", (e) => {
      e.preventDefault();
      runAndRender(false);
    });

    // Save button
    $("btn-save-sim").addEventListener("click", () => runAndRender(true));

    // Reset button
    $("btn-reset").addEventListener("click", resetFormToDefault);

    // History filter
    $("history-filter").addEventListener("change", renderHistory);

    // Restore sample data button (useful in local standalone mode)
    $("btn-seed-samples").addEventListener("click", async () => {
      if (EmergencySimulatorAPI.mode === "live") {
        showToast("Connected to live Flask API — samples are only needed in local fallback mode.");
        return;
      }
      writeLocalStore(buildSeedSimulations());
      await renderHistory();
      showToast("Sample rural household simulations restored.");
    });

    // Edit Modal controls
    $("btn-modal-close").addEventListener("click", closeEditModal);
    $("btn-modal-cancel").addEventListener("click", closeEditModal);
    $("edit-modal").addEventListener("click", (e) => {
      if (e.target === $("edit-modal")) closeEditModal();
    });
    $("edit-modal-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = $("edit-sim-id").value;
      const name = $("edit-sim-name").value.trim();
      const notes = $("edit-sim-notes").value.trim();
      if (!name) return;
      await EmergencySimulatorAPI.updateSimulation(id, {
        scenario_name: name,
        notes,
      });
      closeEditModal();
      await renderHistory();
      showToast(`Updated "${name}".`);
    });

    // Boot with realistic Crop Failure preset + populated history
    renderPresets();
    updateBaselinePreview();
    runAndRender(false);
    renderHistory();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
