/**
 * Member 4 — What-if Emergency Simulator Engine
 * Pure, deterministic calculation logic for:
 *  - Crop failure, medical emergencies, unexpected expenses, and combined shocks
 *  - Month-by-month cashflow & savings depletion projections
 *  - Financial shortfall, emergency runway, risk classification & recovery time
 *  - Actionable budget adjustment suggestions with live what-if recalculation
 */

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const toNonNegativeNumber = (value, fallback = 0) => {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
};

export function validateSimulationInput(payload = {}) {
  const errors = [];
  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: ['Request payload must be a JSON object.'] };
  }

  const fin = payload.financials || {};
  const numericFields = [
    ['liquidSavings', fin.liquidSavings],
    ['goalJarSavings', fin.goalJarSavings],
    ['monthlyRegularIncome', fin.monthlyRegularIncome],
    ['annualSeasonalIncome', fin.annualSeasonalIncome],
    ['monthlyEssentialExpenses', fin.monthlyEssentialExpenses],
    ['monthlyDiscretionaryExpenses', fin.monthlyDiscretionaryExpenses],
  ];

  for (const [field, val] of numericFields) {
    if (val !== undefined && (!Number.isFinite(Number(val)) || Number(val) < 0)) {
      errors.push(`financials.${field} must be a non-negative number.`);
    }
  }

  const horizon = payload.scenario?.horizonMonths;
  if (horizon !== undefined && (!Number.isInteger(Number(horizon)) || Number(horizon) < 1 || Number(horizon) > 24)) {
    errors.push('scenario.horizonMonths must be an integer between 1 and 24.');
  }

  return { valid: errors.length === 0, errors };
}

export function normalizeFinancials(raw = {}) {
  const liquidSavings = toNonNegativeNumber(raw.liquidSavings, 0);
  const goalJarSavings = toNonNegativeNumber(raw.goalJarSavings, 0);
  const includeGoalJar = Boolean(raw.includeGoalJar);
  const monthlyRegularIncome = toNonNegativeNumber(raw.monthlyRegularIncome, 0);
  const annualSeasonalIncome = toNonNegativeNumber(raw.annualSeasonalIncome, 0);
  const monthlyEssentialExpenses = toNonNegativeNumber(raw.monthlyEssentialExpenses, 0);
  const monthlyDiscretionaryExpenses = toNonNegativeNumber(raw.monthlyDiscretionaryExpenses, 0);
  const monthlyGoalContribution = toNonNegativeNumber(raw.monthlyGoalContribution, 0);

  const monthlySeasonalAverage = annualSeasonalIncome / 12;
  const baselineMonthlyIncome = monthlyRegularIncome + monthlySeasonalAverage;
  const baselineMonthlyExpenses = monthlyEssentialExpenses + monthlyDiscretionaryExpenses;
  const baselineMonthlySurplus = baselineMonthlyIncome - baselineMonthlyExpenses;
  const startingSavings = liquidSavings + (includeGoalJar ? goalJarSavings : 0);

  return {
    liquidSavings,
    goalJarSavings,
    includeGoalJar,
    startingSavings,
    monthlyRegularIncome,
    annualSeasonalIncome,
    monthlySeasonalAverage,
    baselineMonthlyIncome,
    monthlyEssentialExpenses,
    monthlyDiscretionaryExpenses,
    baselineMonthlyExpenses,
    baselineMonthlySurplus,
    monthlyGoalContribution,
  };
}

export function normalizeScenario(raw = {}) {
  const horizonMonths = clamp(Math.round(toNonNegativeNumber(raw.horizonMonths, 6)) || 6, 1, 24);

  const crop = raw.cropFailure || {};
  const med = raw.medicalEmergency || {};
  const unexp = raw.unexpectedExpense || {};

  return {
    horizonMonths,
    cropFailure: {
      enabled: Boolean(crop.enabled),
      incomeLossPercent: clamp(toNonNegativeNumber(crop.incomeLossPercent, 0), 0, 100),
      affectedMonths: clamp(Math.round(toNonNegativeNumber(crop.affectedMonths, 0)), 0, horizonMonths),
      recoveryCost: toNonNegativeNumber(crop.recoveryCost, 0),
      insuranceCoverage: toNonNegativeNumber(crop.insuranceCoverage, 0),
    },
    medicalEmergency: {
      enabled: Boolean(med.enabled),
      treatmentCost: toNonNegativeNumber(med.treatmentCost, 0),
      monthlyFollowUpCost: toNonNegativeNumber(med.monthlyFollowUpCost, 0),
      recoveryMonths: clamp(Math.round(toNonNegativeNumber(med.recoveryMonths, 0)), 0, horizonMonths),
      incomeReductionPercent: clamp(toNonNegativeNumber(med.incomeReductionPercent, 0), 0, 100),
      insuranceCoverage: toNonNegativeNumber(med.insuranceCoverage, 0),
    },
    unexpectedExpense: {
      enabled: Boolean(unexp.enabled),
      oneTimeCost: toNonNegativeNumber(unexp.oneTimeCost, 0),
      recurringExtraMonthly: toNonNegativeNumber(unexp.recurringExtraMonthly, 0),
      durationMonths: clamp(Math.round(toNonNegativeNumber(unexp.durationMonths, 0)), 0, horizonMonths),
      label: typeof unexp.label === 'string' && unexp.label.trim() ? unexp.label.trim() : 'Unexpected Expense',
    },
  };
}

function calculateMonthlyShock(monthIndex, financials, scenario) {
  let incomeLoss = 0;
  let oneTimeEmergencyCost = 0;
  let recurringEmergencyCost = 0;

  // 1. Crop failure impact
  if (scenario.cropFailure.enabled) {
    const cf = scenario.cropFailure;
    if (monthIndex === 1) {
      oneTimeEmergencyCost += Math.max(0, cf.recoveryCost - cf.insuranceCoverage);
    }
    if (monthIndex <= cf.affectedMonths) {
      const cropBaseIncome =
        financials.monthlySeasonalAverage > 0
          ? financials.monthlySeasonalAverage
          : financials.monthlyRegularIncome;
      incomeLoss += cropBaseIncome * (cf.incomeLossPercent / 100);
    }
  }

  // 2. Medical emergency impact
  if (scenario.medicalEmergency.enabled) {
    const med = scenario.medicalEmergency;
    if (monthIndex === 1) {
      oneTimeEmergencyCost += Math.max(0, med.treatmentCost - med.insuranceCoverage);
    }
    if (monthIndex <= med.recoveryMonths) {
      const remainingRegularBase = Math.max(0, financials.baselineMonthlyIncome - incomeLoss);
      incomeLoss += remainingRegularBase * (med.incomeReductionPercent / 100);
      recurringEmergencyCost += med.monthlyFollowUpCost;
    }
  }

  // 3. Unexpected expense impact
  if (scenario.unexpectedExpense.enabled) {
    const unexp = scenario.unexpectedExpense;
    if (monthIndex === 1) {
      oneTimeEmergencyCost += unexp.oneTimeCost;
    }
    if (monthIndex <= unexp.durationMonths) {
      recurringEmergencyCost += unexp.recurringExtraMonthly;
    }
  }

  const cappedIncomeLoss = Math.min(incomeLoss, financials.baselineMonthlyIncome);
  const shockedIncome = Math.max(0, financials.baselineMonthlyIncome - cappedIncomeLoss);

  return {
    incomeLoss: Math.round(cappedIncomeLoss),
    shockedIncome: Math.round(shockedIncome),
    oneTimeEmergencyCost: Math.round(oneTimeEmergencyCost),
    recurringEmergencyCost: Math.round(recurringEmergencyCost),
  };
}

function projectTimeline(financials, scenario, monthlyExpenseReduction = 0, extraSavingsInjected = 0) {
  const timeline = [];
  let baselineSavings = financials.startingSavings;
  let shockedSavings = financials.startingSavings + extraSavingsInjected;

  let peakShortfall = 0;
  let firstShortfallMonth = null;
  let totalIncomeLost = 0;
  let totalEmergencyCost = 0;
  let runwayMonths = scenario.horizonMonths;
  let runwayBroken = false;

  const adjustedBaseExpenses = Math.max(0, financials.baselineMonthlyExpenses - monthlyExpenseReduction);

  for (let m = 1; m <= scenario.horizonMonths; m += 1) {
    const shock = calculateMonthlyShock(m, financials, scenario);

    // Baseline trajectory (no emergency, no cuts)
    const baselineNet = financials.baselineMonthlyIncome - financials.baselineMonthlyExpenses;
    const baselineOpening = baselineSavings;
    baselineSavings = Math.round(baselineSavings + baselineNet);

    // Shocked (or adjusted) trajectory
    const shockedOpening = shockedSavings;
    const totalMonthExpenses = adjustedBaseExpenses + shock.oneTimeEmergencyCost + shock.recurringEmergencyCost;
    const shockedNet = shock.shockedIncome - totalMonthExpenses;
    shockedSavings = Math.round(shockedSavings + shockedNet);

    if (!runwayBroken && shockedSavings < 0) {
      runwayBroken = true;
      firstShortfallMonth = m;
      const deficitIntoMonth = shockedOpening > 0 && shockedNet < 0 ? shockedOpening / Math.abs(shockedNet) : 0;
      runwayMonths = Number(Math.max(0, m - 1 + Math.min(1, deficitIntoMonth)).toFixed(1));
    }

    const shortfallThisMonth = Math.max(0, -shockedSavings);
    if (shortfallThisMonth > peakShortfall) {
      peakShortfall = shortfallThisMonth;
    }

    totalIncomeLost += shock.incomeLoss;
    totalEmergencyCost += shock.oneTimeEmergencyCost + shock.recurringEmergencyCost;

    timeline.push({
      month: m,
      label: `Month ${m}`,
      baselineIncome: Math.round(financials.baselineMonthlyIncome),
      baselineExpenses: Math.round(financials.baselineMonthlyExpenses),
      baselineClosingSavings: baselineSavings,
      baselineOpeningSavings: Math.round(baselineOpening),
      shockedIncome: shock.shockedIncome,
      shockedExpenses: Math.round(totalMonthExpenses),
      incomeLoss: shock.incomeLoss,
      emergencyCost: shock.oneTimeEmergencyCost + shock.recurringEmergencyCost,
      shockedOpeningSavings: Math.round(shockedOpening),
      shockedClosingSavings: shockedSavings,
      monthlyNetCashflow: Math.round(shockedNet),
      cumulativeShortfall: shortfallThisMonth,
    });
  }

  return {
    timeline,
    peakShortfall: Math.round(peakShortfall),
    endOfHorizonBalance: shockedSavings,
    endOfHorizonShortfall: Math.max(0, -shockedSavings),
    firstShortfallMonth,
    runwayMonths: runwayBroken ? runwayMonths : scenario.horizonMonths,
    savingsSufficient: !runwayBroken,
    totalIncomeLost: Math.round(totalIncomeLost),
    totalEmergencyCost: Math.round(totalEmergencyCost),
    totalFinancialImpact: Math.round(totalIncomeLost + totalEmergencyCost),
  };
}

function classifyRisk(peakShortfall, financials, projection) {
  if (peakShortfall <= 0) {
    const bufferRatio = financials.baselineMonthlyExpenses > 0
      ? projection.endOfHorizonBalance / financials.baselineMonthlyExpenses
      : 3;
    return bufferRatio >= 2 ? 'LOW' : 'MODERATE';
  }
  const monthlyExpense = Math.max(1, financials.baselineMonthlyExpenses);
  const gapMonths = peakShortfall / monthlyExpense;
  if (gapMonths >= 2 || peakShortfall > financials.startingSavings) {
    return 'CRITICAL';
  }
  return 'HIGH';
}

function estimateRecoveryMonths(endBalance, targetSavings, monthlySurplus) {
  const deficitToTarget = Math.max(0, targetSavings - endBalance);
  if (deficitToTarget === 0) return 0;
  if (monthlySurplus <= 0) return null; // Cannot recover without positive monthly surplus
  return Math.ceil(deficitToTarget / monthlySurplus);
}

export function generateBudgetAdjustments(financials, scenario, baseProjection) {
  const suggestions = [];
  const horizon = scenario.horizonMonths;

  // 1. Discretionary spending trim (70% cut on non-essentials)
  if (financials.monthlyDiscretionaryExpenses > 0) {
    const cutPerMonth = Math.round(financials.monthlyDiscretionaryExpenses * 0.7);
    const totalSaved = cutPerMonth * horizon;
    suggestions.push({
      id: 'trim-discretionary',
      title: 'Pause 70% of discretionary & festival spending',
      category: 'Expense Cut',
      priority: 'HIGH',
      monthlySavings: cutPerMonth,
      horizonImpact: totalSaved,
      extraBufferInjection: 0,
      description: `Temporarily cutting non-essential expenses from ₹${financials.monthlyDiscretionaryExpenses.toLocaleString('en-IN')} to ₹${(financials.monthlyDiscretionaryExpenses - cutPerMonth).toLocaleString('en-IN')}/mo frees ₹${cutPerMonth.toLocaleString('en-IN')}/mo.`,
    });
  }

  // 2. Redirect Member 2 Goal Savings Jar contributions
  if (financials.monthlyGoalContribution > 0) {
    const redirectAmount = Math.round(financials.monthlyGoalContribution);
    suggestions.push({
      id: 'pause-goal-contributions',
      title: 'Pause & redirect monthly Goal Jar contributions',
      category: 'Savings Reallocation',
      priority: 'HIGH',
      monthlySavings: redirectAmount,
      horizonImpact: redirectAmount * horizon,
      extraBufferInjection: 0,
      description: `Diverting your ₹${redirectAmount.toLocaleString('en-IN')}/mo Goal Savings Jar deposit toward household cashflow protects essential bills without touching existing goal principal.`,
    });
  }

  // 3. Essential efficiency (10% optimization on variable utilities/groceries)
  if (financials.monthlyEssentialExpenses > 0) {
    const essentialTrim = Math.round(financials.monthlyEssentialExpenses * 0.1);
    suggestions.push({
      id: 'optimize-essentials',
      title: 'Optimize variable essentials by 10%',
      category: 'Expense Optimization',
      priority: 'MEDIUM',
      monthlySavings: essentialTrim,
      horizonImpact: essentialTrim * horizon,
      extraBufferInjection: 0,
      description: `Bulk grain buying, energy saving, and deferring non-urgent farm/home maintenance saves ~₹${essentialTrim.toLocaleString('en-IN')}/mo.`,
    });
  }

  // 4. Tap Member 2 Goal Savings Jar reserve (if currently excluded & shortfall > 0)
  if (!financials.includeGoalJar && financials.goalJarSavings > 0 && baseProjection.peakShortfall > 0) {
    const usableJar = Math.min(financials.goalJarSavings, baseProjection.peakShortfall);
    suggestions.push({
      id: 'tap-goal-jar',
      title: 'Use Goal Savings Jar as emergency bridge',
      category: 'Reserve Buffer',
      priority: baseProjection.peakShortfall > financials.liquidSavings ? 'HIGH' : 'MEDIUM',
      monthlySavings: 0,
      horizonImpact: usableJar,
      extraBufferInjection: usableJar,
      description: `Unlocking ₹${usableJar.toLocaleString('en-IN')} from your ₹${financials.goalJarSavings.toLocaleString('en-IN')} Goal Savings Jar directly covers part of the immediate shock without taking high-interest debt.`,
    });
  }

  // 5. Cooperative / SHG Credit vs Informal Loan guidance if gap still exists
  const maxOrganicSavings = suggestions.reduce((sum, s) => sum + s.horizonImpact, 0);
  const residualGap = Math.max(0, baseProjection.peakShortfall - maxOrganicSavings);
  if (residualGap > 0) {
    const informalInterest6Mo = Math.round(residualGap * 0.18); // ~36% APR over 6m
    const shgInterest6Mo = Math.round(residualGap * 0.06); // ~12% APR over 6m
    suggestions.push({
      id: 'low-interest-credit',
      title: 'Bridge remaining gap via SHG / KCC low-interest credit',
      category: 'Credit Protection',
      priority: 'CRITICAL',
      monthlySavings: 0,
      horizonImpact: 0,
      extraBufferInjection: 0,
      informationalOnly: true,
      description: `Even after budget cuts, a ₹${residualGap.toLocaleString('en-IN')} gap remains. Using a Self-Help Group / Kisan Credit Card (~12% p.a.) instead of informal moneylenders (~36% p.a.) saves ~₹${(informalInterest6Mo - shgInterest6Mo).toLocaleString('en-IN')} in interest over 6 months.`,
    });
  }

  // 6. Post-crisis emergency rebuild target
  const recommendedEmergencyFund = Math.round(financials.monthlyEssentialExpenses * 3);
  if (financials.startingSavings < recommendedEmergencyFund) {
    suggestions.push({
      id: 'rebuild-emergency-buffer',
      title: 'Build 3-month essential emergency buffer post-recovery',
      category: 'Long-Term Resilience',
      priority: 'LOW',
      monthlySavings: 0,
      horizonImpact: 0,
      extraBufferInjection: 0,
      informationalOnly: true,
      description: `Target an emergency buffer of ₹${recommendedEmergencyFund.toLocaleString('en-IN')} (3× monthly essentials) to absorb future crop or medical shocks without shortfall.`,
    });
  }

  return suggestions;
}

export function runSimulation(payload = {}) {
  const validation = validateSimulationInput(payload);
  if (!validation.valid) {
    const err = new Error(validation.errors.join(' '));
    err.statusCode = 400;
    err.details = validation.errors;
    throw err;
  }

  const financials = normalizeFinancials(payload.financials);
  const scenario = normalizeScenario(payload.scenario);
  const appliedAdjustmentIds = Array.isArray(payload.appliedAdjustmentIds)
    ? payload.appliedAdjustmentIds
    : [];

  // 1. Run unadjusted emergency simulation
  const baseProjection = projectTimeline(financials, scenario, 0, 0);

  // 2. Generate tailored budget adjustments
  const adjustments = generateBudgetAdjustments(financials, scenario, baseProjection);

  // 3. Apply any selected adjustments to compute improved trajectory
  const selectedAdjustments = adjustments.filter(
    (adj) => appliedAdjustmentIds.includes(adj.id) && !adj.informationalOnly
  );
  const totalMonthlyCut = selectedAdjustments.reduce((sum, adj) => sum + adj.monthlySavings, 0);
  const totalExtraInjection = selectedAdjustments.reduce((sum, adj) => sum + adj.extraBufferInjection, 0);

  const adjustedProjection =
    selectedAdjustments.length > 0
      ? projectTimeline(financials, scenario, totalMonthlyCut, totalExtraInjection)
      : null;

  const activeProjection = adjustedProjection || baseProjection;
  const riskLevel = classifyRisk(activeProjection.peakShortfall, financials, activeProjection);

  const postShockSurplus = financials.baselineMonthlySurplus + totalMonthlyCut;
  const recoveryMonths = estimateRecoveryMonths(
    activeProjection.endOfHorizonBalance,
    financials.startingSavings,
    postShockSurplus
  );

  return {
    financials,
    scenario,
    summary: {
      baselineMonthlyIncome: Math.round(financials.baselineMonthlyIncome),
      baselineMonthlyExpenses: Math.round(financials.baselineMonthlyExpenses),
      baselineMonthlySurplus: Math.round(financials.baselineMonthlySurplus),
      startingSavings: Math.round(financials.startingSavings),
      totalIncomeLost: baseProjection.totalIncomeLost,
      totalEmergencyCost: baseProjection.totalEmergencyCost,
      totalFinancialImpact: baseProjection.totalFinancialImpact,
      unadjustedPeakShortfall: baseProjection.peakShortfall,
      peakShortfall: activeProjection.peakShortfall,
      shortfallReducedBy: Math.max(0, baseProjection.peakShortfall - activeProjection.peakShortfall),
      endOfHorizonBalance: activeProjection.endOfHorizonBalance,
      runwayMonths: activeProjection.runwayMonths,
      firstShortfallMonth: activeProjection.firstShortfallMonth,
      savingsSufficient: activeProjection.savingsSufficient,
      recoveryMonths,
      riskLevel,
      appliedMonthlySavings: totalMonthlyCut,
      appliedBufferInjection: totalExtraInjection,
    },
    timeline: baseProjection.timeline,
    adjustedTimeline: adjustedProjection ? adjustedProjection.timeline : null,
    adjustments,
    appliedAdjustmentIds: selectedAdjustments.map((a) => a.id),
  };
}

export function compareScenarios(financials, scenariosList = []) {
  return scenariosList.map((entry, idx) => {
    const result = runSimulation({
      financials,
      scenario: entry.params || entry.scenario || entry,
      appliedAdjustmentIds: entry.appliedAdjustmentIds || [],
    });

    return {
      id: entry.id || `scenario-${idx + 1}`,
      title: entry.title || `Scenario ${idx + 1}`,
      type: entry.type || 'custom',
      summary: result.summary,
    };
  });
}
