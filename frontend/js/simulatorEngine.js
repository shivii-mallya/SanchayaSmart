/**
 * Sanchaya Smart — Member 4 What-if Emergency Simulator (Client-Side Engine)
 * Pure vanilla JavaScript (works standalone via file:// or synced with Express API).
 */
(function (global) {
  'use strict';

  const HOUSEHOLD_PROFILES = [
    {
      id: 'smallholder-farm',
      name: 'Smallholder Farming Household',
      description: 'Seasonal harvest income with modest Goal Savings Jar and steady essentials.',
      financials: {
        liquidSavings: 28000,
        goalJarSavings: 15000,
        includeGoalJar: false,
        monthlyRegularIncome: 12000,
        annualSeasonalIncome: 144000,
        monthlyEssentialExpenses: 14500,
        monthlyDiscretionaryExpenses: 4500,
        monthlyGoalContribution: 2500,
      },
    },
    {
      id: 'dairy-and-wage',
      name: 'Dairy & Seasonal Wage Household',
      description: 'Regular milk/wage earnings supplemented by Rabi harvest bonus.',
      financials: {
        liquidSavings: 18000,
        goalJarSavings: 10000,
        includeGoalJar: false,
        monthlyRegularIncome: 16500,
        annualSeasonalIncome: 60000,
        monthlyEssentialExpenses: 14000,
        monthlyDiscretionaryExpenses: 3500,
        monthlyGoalContribution: 2000,
      },
    },
    {
      id: 'resilient-saver',
      name: 'Diversified Rural Enterprise',
      description: 'Higher emergency buffer with balanced monthly surplus.',
      financials: {
        liquidSavings: 65000,
        goalJarSavings: 35000,
        includeGoalJar: false,
        monthlyRegularIncome: 28000,
        annualSeasonalIncome: 120000,
        monthlyEssentialExpenses: 20000,
        monthlyDiscretionaryExpenses: 7000,
        monthlyGoalContribution: 5000,
      },
    },
  ];

  const EMERGENCY_PRESETS = [
    {
      id: 'kharif-crop-failure',
      type: 'crop_failure',
      title: 'Kharif Crop Failure',
      summary: '65% yield loss over 4 months with re-sowing costs and partial insurance.',
      params: {
        horizonMonths: 6,
        cropFailure: { enabled: true, incomeLossPercent: 65, affectedMonths: 4, recoveryCost: 14000, insuranceCoverage: 8000 },
        medicalEmergency: { enabled: false, treatmentCost: 0, monthlyFollowUpCost: 0, recoveryMonths: 0, incomeReductionPercent: 0, insuranceCoverage: 0 },
        unexpectedExpense: { enabled: false, oneTimeCost: 0, recurringExtraMonthly: 0, durationMonths: 0, label: '' },
      },
    },
    {
      id: 'medical-hospitalization',
      type: 'medical',
      title: 'Medical Hospitalization',
      summary: '₹42,000 hospital bill, 2 months reduced earning capacity, ₹12,000 scheme relief.',
      params: {
        horizonMonths: 6,
        cropFailure: { enabled: false, incomeLossPercent: 0, affectedMonths: 0, recoveryCost: 0, insuranceCoverage: 0 },
        medicalEmergency: { enabled: true, treatmentCost: 42000, monthlyFollowUpCost: 2500, recoveryMonths: 2, incomeReductionPercent: 40, insuranceCoverage: 12000 },
        unexpectedExpense: { enabled: false, oneTimeCost: 0, recurringExtraMonthly: 0, durationMonths: 0, label: '' },
      },
    },
    {
      id: 'unexpected-asset-repair',
      type: 'unexpected',
      title: 'Borewell & Pump Repair',
      summary: 'Sudden ₹32,000 pump/tractor breakdown plus ₹2,000/mo rental for 3 months.',
      params: {
        horizonMonths: 6,
        cropFailure: { enabled: false, incomeLossPercent: 0, affectedMonths: 0, recoveryCost: 0, insuranceCoverage: 0 },
        medicalEmergency: { enabled: false, treatmentCost: 0, monthlyFollowUpCost: 0, recoveryMonths: 0, incomeReductionPercent: 0, insuranceCoverage: 0 },
        unexpectedExpense: { enabled: true, oneTimeCost: 32000, recurringExtraMonthly: 2000, durationMonths: 3, label: 'Borewell & Pump Repair' },
      },
    },
    {
      id: 'dual-crisis-stress',
      type: 'combined',
      title: 'Dual Crisis Stress Test',
      summary: 'Combines 50% seasonal crop loss with a ₹30,000 medical emergency.',
      params: {
        horizonMonths: 6,
        cropFailure: { enabled: true, incomeLossPercent: 50, affectedMonths: 3, recoveryCost: 10000, insuranceCoverage: 5000 },
        medicalEmergency: { enabled: true, treatmentCost: 30000, monthlyFollowUpCost: 1500, recoveryMonths: 2, incomeReductionPercent: 25, insuranceCoverage: 10000 },
        unexpectedExpense: { enabled: false, oneTimeCost: 0, recurringExtraMonthly: 0, durationMonths: 0, label: '' },
      },
    },
  ];

  const clamp = (val, min, max) => Math.min(Math.max(val, min), max);
  const toNonNegative = (val, fallback = 0) => {
    const num = Number(val);
    return Number.isFinite(num) && num >= 0 ? num : fallback;
  };

  function formatINR(value) {
    const num = Math.round(Number(value) || 0);
    const sign = num < 0 ? '-' : '';
    return `${sign}₹${Math.abs(num).toLocaleString('en-IN')}`;
  }

  function normalizeFinancials(raw = {}) {
    const liquidSavings = toNonNegative(raw.liquidSavings, 0);
    const goalJarSavings = toNonNegative(raw.goalJarSavings, 0);
    const includeGoalJar = Boolean(raw.includeGoalJar);
    const monthlyRegularIncome = toNonNegative(raw.monthlyRegularIncome, 0);
    const annualSeasonalIncome = toNonNegative(raw.annualSeasonalIncome, 0);
    const monthlyEssentialExpenses = toNonNegative(raw.monthlyEssentialExpenses, 0);
    const monthlyDiscretionaryExpenses = toNonNegative(raw.monthlyDiscretionaryExpenses, 0);
    const monthlyGoalContribution = toNonNegative(raw.monthlyGoalContribution, 0);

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

  function normalizeScenario(raw = {}) {
    const horizonMonths = clamp(Math.round(toNonNegative(raw.horizonMonths, 6)) || 6, 1, 24);
    const crop = raw.cropFailure || {};
    const med = raw.medicalEmergency || {};
    const unexp = raw.unexpectedExpense || {};

    return {
      horizonMonths,
      cropFailure: {
        enabled: Boolean(crop.enabled),
        incomeLossPercent: clamp(toNonNegative(crop.incomeLossPercent, 0), 0, 100),
        affectedMonths: clamp(Math.round(toNonNegative(crop.affectedMonths, 0)), 0, horizonMonths),
        recoveryCost: toNonNegative(crop.recoveryCost, 0),
        insuranceCoverage: toNonNegative(crop.insuranceCoverage, 0),
      },
      medicalEmergency: {
        enabled: Boolean(med.enabled),
        treatmentCost: toNonNegative(med.treatmentCost, 0),
        monthlyFollowUpCost: toNonNegative(med.monthlyFollowUpCost, 0),
        recoveryMonths: clamp(Math.round(toNonNegative(med.recoveryMonths, 0)), 0, horizonMonths),
        incomeReductionPercent: clamp(toNonNegative(med.incomeReductionPercent, 0), 0, 100),
        insuranceCoverage: toNonNegative(med.insuranceCoverage, 0),
      },
      unexpectedExpense: {
        enabled: Boolean(unexp.enabled),
        oneTimeCost: toNonNegative(unexp.oneTimeCost, 0),
        recurringExtraMonthly: toNonNegative(unexp.recurringExtraMonthly, 0),
        durationMonths: clamp(Math.round(toNonNegative(unexp.durationMonths, 0)), 0, horizonMonths),
        label: typeof unexp.label === 'string' && unexp.label.trim() ? unexp.label.trim() : 'Unexpected Expense',
      },
    };
  }

  function calculateMonthlyShock(monthIndex, financials, scenario) {
    let incomeLoss = 0;
    let oneTimeEmergencyCost = 0;
    let recurringEmergencyCost = 0;

    if (scenario.cropFailure.enabled) {
      const cf = scenario.cropFailure;
      if (monthIndex === 1) {
        oneTimeEmergencyCost += Math.max(0, cf.recoveryCost - cf.insuranceCoverage);
      }
      if (monthIndex <= cf.affectedMonths) {
        const cropBase = financials.monthlySeasonalAverage > 0
          ? financials.monthlySeasonalAverage
          : financials.monthlyRegularIncome;
        incomeLoss += cropBase * (cf.incomeLossPercent / 100);
      }
    }

    if (scenario.medicalEmergency.enabled) {
      const med = scenario.medicalEmergency;
      if (monthIndex === 1) {
        oneTimeEmergencyCost += Math.max(0, med.treatmentCost - med.insuranceCoverage);
      }
      if (monthIndex <= med.recoveryMonths) {
        const remainingBase = Math.max(0, financials.baselineMonthlyIncome - incomeLoss);
        incomeLoss += remainingBase * (med.incomeReductionPercent / 100);
        recurringEmergencyCost += med.monthlyFollowUpCost;
      }
    }

    if (scenario.unexpectedExpense.enabled) {
      const unexp = scenario.unexpectedExpense;
      if (monthIndex === 1) {
        oneTimeEmergencyCost += unexp.oneTimeCost;
      }
      if (monthIndex <= unexp.durationMonths) {
        recurringEmergencyCost += unexp.recurringExtraMonthly;
      }
    }

    const cappedLoss = Math.min(incomeLoss, financials.baselineMonthlyIncome);
    const shockedIncome = Math.max(0, financials.baselineMonthlyIncome - cappedLoss);

    return {
      incomeLoss: Math.round(cappedLoss),
      shockedIncome: Math.round(shockedIncome),
      oneTimeEmergencyCost: Math.round(oneTimeEmergencyCost),
      recurringEmergencyCost: Math.round(recurringEmergencyCost),
    };
  }

  function projectTimeline(financials, scenario, monthlyExpenseCut = 0, extraSavings = 0) {
    const timeline = [];
    let baselineSavings = financials.startingSavings;
    let shockedSavings = financials.startingSavings + extraSavings;

    let peakShortfall = 0;
    let firstShortfallMonth = null;
    let totalIncomeLost = 0;
    let totalEmergencyCost = 0;
    let runwayMonths = scenario.horizonMonths;
    let runwayBroken = false;

    const adjustedBaseExpenses = Math.max(0, financials.baselineMonthlyExpenses - monthlyExpenseCut);

    for (let m = 1; m <= scenario.horizonMonths; m += 1) {
      const shock = calculateMonthlyShock(m, financials, scenario);

      const baselineNet = financials.baselineMonthlyIncome - financials.baselineMonthlyExpenses;
      const baselineOpening = baselineSavings;
      baselineSavings = Math.round(baselineSavings + baselineNet);

      const shockedOpening = shockedSavings;
      const totalMonthExpenses = adjustedBaseExpenses + shock.oneTimeEmergencyCost + shock.recurringEmergencyCost;
      const shockedNet = shock.shockedIncome - totalMonthExpenses;
      shockedSavings = Math.round(shockedSavings + shockedNet);

      if (!runwayBroken && shockedSavings < 0) {
        runwayBroken = true;
        firstShortfallMonth = m;
        const fraction = shockedOpening > 0 && shockedNet < 0 ? shockedOpening / Math.abs(shockedNet) : 0;
        runwayMonths = Number(Math.max(0, m - 1 + Math.min(1, fraction)).toFixed(1));
      }

      const shortfallThisMonth = Math.max(0, -shockedSavings);
      if (shortfallThisMonth > peakShortfall) peakShortfall = shortfallThisMonth;

      totalIncomeLost += shock.incomeLoss;
      totalEmergencyCost += shock.oneTimeEmergencyCost + shock.recurringEmergencyCost;

      timeline.push({
        month: m,
        label: `M${m}`,
        baselineIncome: Math.round(financials.baselineMonthlyIncome),
        baselineExpenses: Math.round(financials.baselineMonthlyExpenses),
        baselineOpeningSavings: Math.round(baselineOpening),
        baselineClosingSavings: baselineSavings,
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
      const ratio = financials.baselineMonthlyExpenses > 0
        ? projection.endOfHorizonBalance / financials.baselineMonthlyExpenses
        : 3;
      return ratio >= 2 ? 'LOW' : 'MODERATE';
    }
    const monthlyExpense = Math.max(1, financials.baselineMonthlyExpenses);
    const gapMonths = peakShortfall / monthlyExpense;
    if (gapMonths >= 2 || peakShortfall > financials.startingSavings) return 'CRITICAL';
    return 'HIGH';
  }

  function generateBudgetAdjustments(financials, scenario, baseProjection) {
    const suggestions = [];
    const horizon = scenario.horizonMonths;

    if (financials.monthlyDiscretionaryExpenses > 0) {
      const cutPerMonth = Math.round(financials.monthlyDiscretionaryExpenses * 0.7);
      suggestions.push({
        id: 'trim-discretionary',
        title: 'Pause 70% of discretionary & festival spending',
        category: 'Expense Cut',
        priority: 'HIGH',
        monthlySavings: cutPerMonth,
        horizonImpact: cutPerMonth * horizon,
        extraBufferInjection: 0,
        description: `Trimming non-essentials from ${formatINR(financials.monthlyDiscretionaryExpenses)} to ${formatINR(financials.monthlyDiscretionaryExpenses - cutPerMonth)}/mo frees ${formatINR(cutPerMonth)}/mo.`,
      });
    }

    if (financials.monthlyGoalContribution > 0) {
      const redirect = Math.round(financials.monthlyGoalContribution);
      suggestions.push({
        id: 'pause-goal-contributions',
        title: 'Pause & redirect monthly Goal Jar contributions',
        category: 'Savings Reallocation',
        priority: 'HIGH',
        monthlySavings: redirect,
        horizonImpact: redirect * horizon,
        extraBufferInjection: 0,
        description: `Temporarily redirecting your ${formatINR(redirect)}/mo Goal Savings Jar deposit stabilizes monthly cashflow without breaking existing goal savings.`,
      });
    }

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
        description: `Bulk grain buying, energy saving, and deferring non-urgent repairs frees ~${formatINR(essentialTrim)}/mo.`,
      });
    }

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
        description: `Unlocking ${formatINR(usableJar)} from your ${formatINR(financials.goalJarSavings)} Goal Savings Jar covers immediate cash needs without borrowing.`,
      });
    }

    const maxOrganic = suggestions.reduce((sum, s) => sum + s.horizonImpact, 0);
    const residualGap = Math.max(0, baseProjection.peakShortfall - maxOrganic);
    if (residualGap > 0) {
      const informalInt = Math.round(residualGap * 0.18);
      const shgInt = Math.round(residualGap * 0.06);
      suggestions.push({
        id: 'low-interest-credit',
        title: 'Bridge remaining gap via SHG / KCC low-interest credit',
        category: 'Credit Protection',
        priority: 'CRITICAL',
        monthlySavings: 0,
        horizonImpact: 0,
        extraBufferInjection: 0,
        informationalOnly: true,
        description: `A ${formatINR(residualGap)} gap remains after cuts. Using SHG/KCC credit (~12% p.a.) instead of informal moneylenders (~36% p.a.) saves ~${formatINR(informalInt - shgInt)} in 6-month interest.`,
      });
    }

    const recommendedTarget = Math.round(financials.monthlyEssentialExpenses * 3);
    if (financials.startingSavings < recommendedTarget) {
      suggestions.push({
        id: 'rebuild-emergency-buffer',
        title: 'Build 3-month essential emergency buffer post-recovery',
        category: 'Long-Term Resilience',
        priority: 'LOW',
        monthlySavings: 0,
        horizonImpact: 0,
        extraBufferInjection: 0,
        informationalOnly: true,
        description: `Target ${formatINR(recommendedTarget)} (3× monthly essentials) as a dedicated emergency reserve after recovery.`,
      });
    }

    return suggestions;
  }

  function runSimulation(payload = {}) {
    const financials = normalizeFinancials(payload.financials);
    const scenario = normalizeScenario(payload.scenario);
    const appliedIds = Array.isArray(payload.appliedAdjustmentIds) ? payload.appliedAdjustmentIds : [];

    const baseProjection = projectTimeline(financials, scenario, 0, 0);
    const adjustments = generateBudgetAdjustments(financials, scenario, baseProjection);

    const selected = adjustments.filter((a) => appliedIds.includes(a.id) && !a.informationalOnly);
    const totalMonthlyCut = selected.reduce((sum, a) => sum + a.monthlySavings, 0);
    const totalExtraInjection = selected.reduce((sum, a) => sum + a.extraBufferInjection, 0);

    const adjustedProjection = selected.length > 0
      ? projectTimeline(financials, scenario, totalMonthlyCut, totalExtraInjection)
      : null;

    const active = adjustedProjection || baseProjection;
    const riskLevel = classifyRisk(active.peakShortfall, financials, active);
    const postShockSurplus = financials.baselineMonthlySurplus + totalMonthlyCut;
    const deficitToTarget = Math.max(0, financials.startingSavings - active.endOfHorizonBalance);
    const recoveryMonths = deficitToTarget === 0
      ? 0
      : postShockSurplus > 0
        ? Math.ceil(deficitToTarget / postShockSurplus)
        : null;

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
        peakShortfall: active.peakShortfall,
        shortfallReducedBy: Math.max(0, baseProjection.peakShortfall - active.peakShortfall),
        endOfHorizonBalance: active.endOfHorizonBalance,
        runwayMonths: active.runwayMonths,
        firstShortfallMonth: active.firstShortfallMonth,
        savingsSufficient: active.savingsSufficient,
        recoveryMonths,
        riskLevel,
        appliedMonthlySavings: totalMonthlyCut,
        appliedBufferInjection: totalExtraInjection,
      },
      timeline: baseProjection.timeline,
      adjustedTimeline: adjustedProjection ? adjustedProjection.timeline : null,
      adjustments,
      appliedAdjustmentIds: selected.map((a) => a.id),
    };
  }

  function compareScenarios(financials, scenariosList) {
    return (scenariosList || []).map((entry, idx) => {
      const res = runSimulation({
        financials,
        scenario: entry.params || entry.scenario || entry,
        appliedAdjustmentIds: entry.appliedAdjustmentIds || [],
      });
      return {
        id: entry.id || `scenario-${idx + 1}`,
        title: entry.title || `Scenario ${idx + 1}`,
        type: entry.type || 'custom',
        summary: res.summary,
      };
    });
  }

  global.SanchayaSimulator = {
    HOUSEHOLD_PROFILES,
    EMERGENCY_PRESETS,
    formatINR,
    runSimulation,
    compareScenarios,
  };
})(window);
