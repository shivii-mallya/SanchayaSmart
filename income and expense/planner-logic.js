/**
 * Sanchaya Smart — Member 3: Seasonal Income & Expense Planner
 * Pure client-side calculation, validation, and seasonal cash-flow planning logic.
 * Designed to be framework-agnostic and ready for future Flask API integration.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PlannerLogic = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MONTH_LABELS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH_LABELS_KN = ['ಜನ', 'ಫೆಬ್ರ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿ', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗ', 'ಸೆಪ್ಟೆಂ', 'ಅಕ್ಟೋ', 'ನವೆಂ', 'ಡಿಸೆಂ'];

  const INCOME_CATEGORIES = [
    { id: 'crop_harvest', labelEn: 'Crop Harvest & Produce', labelKn: 'ಬೆಳೆ ಕೊಯ್ಲು ಮತ್ತು ಉತ್ಪನ್ನ', color: '#176B50' },
    { id: 'dairy_livestock', labelEn: 'Dairy & Livestock', labelKn: 'ಹೈನುಗಾರಿಕೆ ಮತ್ತು ಪಶುಸಂಗೋಪನೆ', color: '#2B8A68' },
    { id: 'daily_wage', labelEn: 'Daily Wage / Labour', labelKn: 'ದಿನಗೂಲಿ / ಕೂಲಿ ಕೆಲಸ', color: '#4B9E7F' },
    { id: 'small_business', labelEn: 'Small Shop / Trade', labelKn: 'ಸಣ್ಣ ಅಂಗಡಿ / ವ್ಯಾಪಾರ', color: '#6FB59B' },
    { id: 'remittance_pension', labelEn: 'Remittance / Pension', labelKn: 'ಕುಟುಂಬ ಹಣ / ಪಿಂಚಣಿ', color: '#3B7A8C' },
    { id: 'govt_subsidy', labelEn: 'Govt Benefit / Subsidy', labelKn: 'ಸರ್ಕಾರಿ ಸಹಾಯಧನ', color: '#5A9BD4' },
    { id: 'other_income', labelEn: 'Other Income', labelKn: 'ಇತರೆ ಆದಾಯ', color: '#84A98C' }
  ];

  const EXPENSE_CATEGORIES = [
    { id: 'food_groceries', labelEn: 'Food & Groceries', labelKn: 'ಆಹಾರ ಮತ್ತು ದಿನಸಿ', color: '#176B50' },
    { id: 'farming_inputs', labelEn: 'Farming & Inputs', labelKn: 'ಕೃಷಿ ಮತ್ತು ಬೀಜ/ಗೊಬ್ಬರ', color: '#2E8B57' },
    { id: 'housing_utilities', labelEn: 'Housing & Electricity', labelKn: 'ಮನೆ ಮತ್ತು ವಿದ್ಯುತ್', color: '#486457' },
    { id: 'healthcare', labelEn: 'Healthcare & Medicine', labelKn: 'ಆರೋಗ್ಯ ಮತ್ತು ಔಷಧ', color: '#C97A2B' },
    { id: 'education', labelEn: 'Children Education', labelKn: 'ಮಕ್ಕಳ ಶಿಕ್ಷಣ', color: '#3B7A8C' },
    { id: 'loan_emi', labelEn: 'Loan / SHG Repayment', labelKn: 'ಸಾಲ / ಸ್ವಸಹಾಯ ಕಂತು', color: '#BA1A1A' },
    { id: 'transport_fuel', labelEn: 'Transport & Fuel', labelKn: 'ಪ್ರಯಾಣ ಮತ್ತು ಇಂಧನ', color: '#7B8CDE' },
    { id: 'festivals_social', labelEn: 'Festivals & Family Events', labelKn: 'ಹಬ್ಬ ಮತ್ತು ಕುಟುಂಬ ಕಾರ್ಯ', color: '#9B6A9E' },
    { id: 'other_expense', labelEn: 'Other Household', labelKn: 'ಇತರೆ ಮನೆ ಖರ್ಚು', color: '#6E7B74' }
  ];

  const SEASON_TEMPLATES = {
    kharif_rabi: {
      id: 'kharif_rabi',
      labelEn: 'Kharif & Rabi Farming Household',
      labelKn: 'ಖಾರಿಫ್ ಮತ್ತು ರಬಿ ಕೃಷಿ ಕುಟುಂಬ',
      peakMonths: [2, 3, 9, 10], // Mar, Apr, Oct, Nov (0-indexed)
      leanMonths: [5, 6, 7],    // Jun, Jul, Aug
      monthlyBaselineExpense: 11000,
      monthlyBaselineIncome: {
        0: 10000, 1: 9500, 2: 24000, 3: 22000, 4: 9000, 5: 6500,
        6: 6000, 7: 7000, 8: 11000, 9: 28000, 10: 25000, 11: 12000
      }
    },
    dairy_wage: {
      id: 'dairy_wage',
      labelEn: 'Dairy + Seasonal Wage Earner',
      labelKn: 'ಹೈನುಗಾರಿಕೆ + ಋತುಮಾನದ ಕೂಲಿ',
      peakMonths: [0, 1, 10, 11],
      leanMonths: [4, 5, 6],
      monthlyBaselineExpense: 10500,
      monthlyBaselineIncome: {
        0: 16500, 1: 16000, 2: 12500, 3: 11000, 4: 8000, 5: 7500,
        6: 7500, 7: 10000, 8: 12000, 9: 14000, 10: 17000, 11: 17500
      }
    },
    monsoon_labour: {
      id: 'monsoon_labour',
      labelEn: 'Rain-Fed / Monsoon Dependent',
      labelKn: 'ಮಳೆ ಆಧಾರಿತ ಕೃಷಿ / ಕೂಲಿ',
      peakMonths: [8, 9, 10],
      leanMonths: [2, 3, 4, 5],
      monthlyBaselineExpense: 9500,
      monthlyBaselineIncome: {
        0: 11000, 1: 9500, 2: 6000, 3: 5500, 4: 5500, 5: 6500,
        6: 9000, 7: 11500, 8: 18500, 9: 22000, 10: 19500, 11: 12000
      }
    }
  };

  function roundMoney(value) {
    return Math.round((Number(value) || 0) * 100) / 100;
  }

  function formatINR(amount, includeSign) {
    const num = Number(amount) || 0;
    const absFormatted = Math.round(Math.abs(num)).toLocaleString('en-IN');
    if (num < 0) return `-₹${absFormatted}`;
    if (includeSign && num > 0) return `+₹${absFormatted}`;
    return `₹${absFormatted}`;
  }

  function getCategoryMeta(categoryId, type) {
    const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    return list.find(function (c) { return c.id === categoryId; }) || list[list.length - 1];
  }

  function validateTransaction(input) {
    const errors = [];
    if (!input || typeof input !== 'object') {
      return { valid: false, errors: ['Invalid entry payload.'] };
    }

    if (input.type !== 'income' && input.type !== 'expense') {
      errors.push('Entry type must be income or expense.');
    }

    const title = String(input.title || '').trim();
    if (title.length < 2 || title.length > 80) {
      errors.push('Description must be between 2 and 80 characters.');
    }

    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000) {
      errors.push('Amount must be a positive number up to ₹1,00,00,000.');
    }

    const validCategories = (input.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES)
      .map(function (c) { return c.id; });
    if (!validCategories.includes(input.category)) {
      errors.push('Please select a valid category.');
    }

    const dateStr = String(input.date || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      errors.push('Please enter a valid date (YYYY-MM-DD).');
    } else {
      const parsed = new Date(dateStr + 'T00:00:00');
      if (Number.isNaN(parsed.getTime())) {
        errors.push('Invalid calendar date.');
      }
    }

    const validFreq = ['regular', 'seasonal', 'one_time'];
    if (!validFreq.includes(input.frequency || 'regular')) {
      errors.push('Invalid frequency value.');
    }

    return { valid: errors.length === 0, errors: errors };
  }

  function filterTransactions(transactions, filters) {
    const opts = filters || {};
    return (transactions || []).filter(function (tx) {
      if (opts.yearMonth && opts.yearMonth !== 'ALL') {
        if (!tx.date || !tx.date.startsWith(opts.yearMonth)) return false;
      }
      if (opts.year && !tx.date.startsWith(String(opts.year) + '-')) {
        return false;
      }
      if (opts.type && opts.type !== 'all' && tx.type !== opts.type) {
        return false;
      }
      if (opts.category && opts.category !== 'all' && tx.category !== opts.category) {
        return false;
      }
      if (opts.search) {
        const q = opts.search.trim().toLowerCase();
        if (q && !String(tx.title || '').toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }

  function calculateMonthlySummary(transactions, yearMonth) {
    const scoped = filterTransactions(transactions, { yearMonth: yearMonth || 'ALL' });

    let totalIncome = 0;
    let totalExpense = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    let seasonalIncome = 0;

    scoped.forEach(function (tx) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'income') {
        totalIncome += amt;
        incomeCount += 1;
        if (tx.frequency === 'seasonal') {
          seasonalIncome += amt;
        }
      } else if (tx.type === 'expense') {
        totalExpense += amt;
        expenseCount += 1;
      }
    });

    totalIncome = roundMoney(totalIncome);
    totalExpense = roundMoney(totalExpense);
    const netBalance = roundMoney(totalIncome - totalExpense);

    let status = 'balanced';
    if (netBalance > 0) status = 'surplus';
    else if (netBalance < 0) status = 'deficit';

    const savingsRate = totalIncome > 0
      ? Math.round((netBalance / totalIncome) * 1000) / 10
      : 0;

    const expenseBreakdown = calculateCategoryBreakdown(scoped, 'ALL', 'expense');
    const topExpenseCategory = expenseBreakdown.length > 0 ? expenseBreakdown[0] : null;

    return {
      totalIncome: totalIncome,
      totalExpense: totalExpense,
      netBalance: netBalance,
      status: status,
      savingsRate: savingsRate,
      seasonalIncomeShare: totalIncome > 0 ? Math.round((seasonalIncome / totalIncome) * 100) : 0,
      incomeCount: incomeCount,
      expenseCount: expenseCount,
      topExpenseCategory: topExpenseCategory
    };
  }

  function calculateCategoryBreakdown(transactions, yearMonth, type) {
    const targetType = type || 'expense';
    const scoped = filterTransactions(transactions, {
      yearMonth: yearMonth || 'ALL',
      type: targetType
    });

    const totals = {};
    let grandTotal = 0;

    scoped.forEach(function (tx) {
      const amt = Number(tx.amount) || 0;
      grandTotal += amt;
      if (!totals[tx.category]) {
        totals[tx.category] = { amount: 0, count: 0 };
      }
      totals[tx.category].amount += amt;
      totals[tx.category].count += 1;
    });

    return Object.keys(totals)
      .map(function (catId) {
        const meta = getCategoryMeta(catId, targetType);
        const amount = roundMoney(totals[catId].amount);
        return {
          categoryId: catId,
          labelEn: meta.labelEn,
          labelKn: meta.labelKn,
          color: meta.color,
          amount: amount,
          count: totals[catId].count,
          percentage: grandTotal > 0 ? Math.round((amount / grandTotal) * 1000) / 10 : 0
        };
      })
      .sort(function (a, b) { return b.amount - a.amount; });
  }

  function calculateAnnualCashflow(transactions, year, seasonalConfig) {
    const targetYear = Number(year) || new Date().getFullYear();
    const cfg = seasonalConfig || {};
    const template = SEASON_TEMPLATES[cfg.templateId] || SEASON_TEMPLATES.kharif_rabi;
    const peakMonths = Array.isArray(cfg.peakMonths) ? cfg.peakMonths : template.peakMonths;
    const leanMonths = Array.isArray(cfg.leanMonths) ? cfg.leanMonths : template.leanMonths;
    const baseExpense = Number(cfg.monthlyBaselineExpense) > 0
      ? Number(cfg.monthlyBaselineExpense)
      : template.monthlyBaselineExpense;
    const incomeAdjustMultiplier = 1 + ((Number(cfg.incomeAdjustmentPercent) || 0) / 100);

    const months = [];
    for (let m = 0; m < 12; m++) {
      const mm = String(m + 1).padStart(2, '0');
      const ym = `${targetYear}-${mm}`;
      const monthTx = filterTransactions(transactions, { yearMonth: ym });

      let actualIncome = 0;
      let actualExpense = 0;
      monthTx.forEach(function (tx) {
        const amt = Number(tx.amount) || 0;
        if (tx.type === 'income') actualIncome += amt;
        else if (tx.type === 'expense') actualExpense += amt;
      });

      const hasActualData = monthTx.length > 0;
      const projectedIncome = roundMoney((template.monthlyBaselineIncome[m] || 10000) * incomeAdjustMultiplier);
      const projectedExpense = roundMoney(baseExpense);

      // Use actual recorded values when present for a month; otherwise use baseline projection
      // adjusted by the seasonal simulator when planning across all 12 months.
      const effectiveIncome = hasActualData
        ? roundMoney(actualIncome * incomeAdjustMultiplier)
        : projectedIncome;
      const effectiveExpense = hasActualData && actualExpense > 0
        ? roundMoney(actualExpense)
        : projectedExpense;

      const net = roundMoney(effectiveIncome - effectiveExpense);
      let seasonType = 'moderate';
      if (peakMonths.includes(m)) seasonType = 'peak';
      else if (leanMonths.includes(m)) seasonType = 'lean';

      months.push({
        monthIndex: m,
        yearMonth: ym,
        labelEn: MONTH_LABELS_EN[m],
        labelKn: MONTH_LABELS_KN[m],
        hasActualData: hasActualData,
        actualIncome: roundMoney(actualIncome),
        actualExpense: roundMoney(actualExpense),
        plannedIncome: effectiveIncome,
        plannedExpense: effectiveExpense,
        netBalance: net,
        seasonType: seasonType
      });
    }

    return months;
  }

  function calculateSeasonalPlan(annualCashflow, seasonalConfig) {
    const cfg = seasonalConfig || {};
    const saveRatePercent = Math.min(80, Math.max(0, Number(cfg.peakSaveRatePercent ?? 35)));

    let totalAnnualIncome = 0;
    let totalAnnualExpense = 0;
    let peakIncomeSum = 0;
    let peakSurplusSum = 0;
    let peakCount = 0;
    let leanIncomeSum = 0;
    let leanShortfallSum = 0;
    let leanCount = 0;
    let deficitMonthCount = 0;

    annualCashflow.forEach(function (m) {
      totalAnnualIncome += m.plannedIncome;
      totalAnnualExpense += m.plannedExpense;

      if (m.netBalance < 0) {
        deficitMonthCount += 1;
      }

      if (m.seasonType === 'peak') {
        peakIncomeSum += m.plannedIncome;
        if (m.netBalance > 0) {
          peakSurplusSum += m.netBalance;
        }
        peakCount += 1;
      } else if (m.seasonType === 'lean') {
        leanIncomeSum += m.plannedIncome;
        if (m.netBalance < 0) {
          leanShortfallSum += Math.abs(m.netBalance);
        }
        leanCount += 1;
      } else if (m.netBalance < 0) {
        leanShortfallSum += Math.abs(m.netBalance);
      }
    });

    const totalLeanShortfall = roundMoney(leanShortfallSum);
    const projectedReservePool = roundMoney(peakSurplusSum * (saveRatePercent / 100));
    const recommendedPeakMonthlySave = peakCount > 0
      ? roundMoney(totalLeanShortfall / peakCount)
      : 0;

    const coveragePercent = totalLeanShortfall > 0
      ? Math.min(100, Math.round((projectedReservePool / totalLeanShortfall) * 100))
      : 100;

    const avgLeanDeficit = leanCount > 0 && totalLeanShortfall > 0
      ? totalLeanShortfall / leanCount
      : 0;

    const leanMonthsCovered = avgLeanDeficit > 0
      ? Math.min(leanCount, Math.round((projectedReservePool / avgLeanDeficit) * 10) / 10)
      : leanCount;

    const netBufferAfterLean = roundMoney(projectedReservePool - totalLeanShortfall);

    return {
      totalAnnualIncome: roundMoney(totalAnnualIncome),
      totalAnnualExpense: roundMoney(totalAnnualExpense),
      annualNetBalance: roundMoney(totalAnnualIncome - totalAnnualExpense),
      averageMonthlyIncome: roundMoney(totalAnnualIncome / 12),
      averageMonthlyExpense: roundMoney(totalAnnualExpense / 12),
      peakAvgIncome: peakCount > 0 ? roundMoney(peakIncomeSum / peakCount) : 0,
      leanAvgIncome: leanCount > 0 ? roundMoney(leanIncomeSum / leanCount) : 0,
      peakCount: peakCount,
      leanCount: leanCount,
      deficitMonthCount: deficitMonthCount,
      totalLeanShortfall: totalLeanShortfall,
      peakSurplusSum: roundMoney(peakSurplusSum),
      saveRatePercent: saveRatePercent,
      projectedReservePool: projectedReservePool,
      recommendedPeakMonthlySave: recommendedPeakMonthlySave,
      coveragePercent: coveragePercent,
      leanMonthsCovered: leanMonthsCovered,
      netBufferAfterLean: netBufferAfterLean
    };
  }

  function generateFinancialAlerts(summary, seasonalPlan) {
    const alerts = [];

    if (summary.incomeCount === 0 && summary.expenseCount === 0) {
      alerts.push({
        tone: 'info',
        code: 'empty_month',
        params: {}
      });
    } else if (summary.status === 'deficit') {
      alerts.push({
        tone: 'danger',
        code: 'monthly_deficit',
        params: {
          deficit: formatINR(Math.abs(summary.netBalance)),
          topCategoryEn: summary.topExpenseCategory ? summary.topExpenseCategory.labelEn : 'expenses',
          topCategoryKn: summary.topExpenseCategory ? summary.topExpenseCategory.labelKn : 'ಖರ್ಚುಗಳು'
        }
      });
    } else if (summary.savingsRate < 10) {
      alerts.push({
        tone: 'warning',
        code: 'tight_margin',
        params: {
          surplus: formatINR(summary.netBalance),
          rate: summary.savingsRate
        }
      });
    } else {
      alerts.push({
        tone: 'success',
        code: 'healthy_surplus',
        params: {
          surplus: formatINR(summary.netBalance),
          suggestedSave: formatINR(Math.round(summary.netBalance * 0.4))
        }
      });
    }

    if (seasonalPlan.totalLeanShortfall > 0) {
      if (seasonalPlan.coveragePercent >= 100) {
        alerts.push({
          tone: 'success',
          code: 'seasonal_covered',
          params: {
            reserve: formatINR(seasonalPlan.projectedReservePool),
            shortfall: formatINR(seasonalPlan.totalLeanShortfall),
            perPeak: formatINR(seasonalPlan.recommendedPeakMonthlySave)
          }
        });
      } else {
        alerts.push({
          tone: 'warning',
          code: 'seasonal_gap',
          params: {
            gap: formatINR(Math.abs(seasonalPlan.netBufferAfterLean)),
            perPeak: formatINR(seasonalPlan.recommendedPeakMonthlySave),
            coverage: seasonalPlan.coveragePercent
          }
        });
      }
    }

    return alerts;
  }

  function buildSampleDataset(referenceYear) {
    const year = Number(referenceYear) || new Date().getFullYear();
    const txs = [
      { id: 1001, type: 'income', title: 'Rabi Pulses & Groundnut Sale', amount: 24500, category: 'crop_harvest', date: `${year}-03-14`, frequency: 'seasonal' },
      { id: 1002, type: 'expense', title: 'Monthly Ration & Groceries', amount: 4800, category: 'food_groceries', date: `${year}-03-05`, frequency: 'regular' },
      { id: 1003, type: 'expense', title: 'SHG Loan Installment', amount: 2500, category: 'loan_emi', date: `${year}-03-10`, frequency: 'regular' },
      { id: 1004, type: 'income', title: 'Dairy Cooperative Milk Payout', amount: 4600, category: 'dairy_livestock', date: `${year}-04-08`, frequency: 'regular' },
      { id: 1005, type: 'income', title: 'Summer Vegetable Harvest', amount: 18500, category: 'crop_harvest', date: `${year}-04-18`, frequency: 'seasonal' },
      { id: 1006, type: 'expense', title: 'Monthly Ration & Oil', amount: 4600, category: 'food_groceries', date: `${year}-04-04`, frequency: 'regular' },
      { id: 1007, type: 'expense', title: 'Clinic Checkup & Medicine', amount: 1850, category: 'healthcare', date: `${year}-04-21`, frequency: 'one_time' },
      { id: 1008, type: 'income', title: 'Dairy Milk Collection', amount: 4400, category: 'dairy_livestock', date: `${year}-06-10`, frequency: 'regular' },
      { id: 1009, type: 'income', title: 'MGNREGA / Farm Wage Days', amount: 3200, category: 'daily_wage', date: `${year}-06-22`, frequency: 'seasonal' },
      { id: 1010, type: 'expense', title: 'Kharif Seeds & Urea Fertilizer', amount: 6400, category: 'farming_inputs', date: `${year}-06-12`, frequency: 'seasonal' },
      { id: 1011, type: 'expense', title: 'School Books & Uniforms', amount: 3100, category: 'education', date: `${year}-06-15`, frequency: 'seasonal' },
      { id: 1012, type: 'expense', title: 'Monthly Groceries', amount: 4300, category: 'food_groceries', date: `${year}-06-03`, frequency: 'regular' },
      { id: 1013, type: 'income', title: 'Dairy Milk Collection', amount: 4500, category: 'dairy_livestock', date: `${year}-07-09`, frequency: 'regular' },
      { id: 1014, type: 'expense', title: 'Monthly Groceries & Gas', amount: 4500, category: 'food_groceries', date: `${year}-07-05`, frequency: 'regular' },
      { id: 1015, type: 'expense', title: 'Crop Pest Spray & Weeding', amount: 2800, category: 'farming_inputs', date: `${year}-07-19`, frequency: 'seasonal' },
      { id: 1016, type: 'expense', title: 'Electricity & Home Maintenance', amount: 1600, category: 'housing_utilities', date: `${year}-07-24`, frequency: 'regular' },
      { id: 1017, type: 'income', title: 'Kharif Paddy Main Harvest', amount: 29500, category: 'crop_harvest', date: `${year}-10-20`, frequency: 'seasonal' },
      { id: 1018, type: 'income', title: 'Dairy Milk Payout', amount: 4900, category: 'dairy_livestock', date: `${year}-10-10`, frequency: 'regular' },
      { id: 1019, type: 'income', title: 'PM-KISAN Installment', amount: 2000, category: 'govt_subsidy', date: `${year}-10-25`, frequency: 'seasonal' },
      { id: 1020, type: 'expense', title: 'Monthly Ration & Groceries', amount: 4900, category: 'food_groceries', date: `${year}-10-04`, frequency: 'regular' },
      { id: 1021, type: 'expense', title: 'Harvest Transport & Labour', amount: 3400, category: 'transport_fuel', date: `${year}-10-21`, frequency: 'seasonal' },
      { id: 1022, type: 'expense', title: 'Festival & Family Gifts', amount: 2600, category: 'festivals_social', date: `${year}-10-28`, frequency: 'seasonal' },
      { id: 1023, type: 'income', title: 'Post-Harvest Millet & Dairy', amount: 22000, category: 'crop_harvest', date: `${year}-11-16`, frequency: 'seasonal' },
      { id: 1024, type: 'expense', title: 'Monthly Groceries & Cooking Gas', amount: 4700, category: 'food_groceries', date: `${year}-11-05`, frequency: 'regular' },
      { id: 1025, type: 'expense', title: 'SHG Loan Repayment', amount: 2500, category: 'loan_emi', date: `${year}-11-11`, frequency: 'regular' },
      { id: 1026, type: 'income', title: 'Dairy & Tailoring Income', amount: 11200, category: 'small_business', date: `${year}-12-08`, frequency: 'regular' },
      { id: 1027, type: 'income', title: 'Winter Vegetable Sales', amount: 6800, category: 'crop_harvest', date: `${year}-12-10`, frequency: 'seasonal' },
      { id: 1028, type: 'expense', title: 'Monthly Ration & Groceries', amount: 4650, category: 'food_groceries', date: `${year}-12-03`, frequency: 'regular' },
      { id: 1029, type: 'expense', title: 'Electricity & Water Bill', amount: 1250, category: 'housing_utilities', date: `${year}-12-06`, frequency: 'regular' },
      { id: 1030, type: 'expense', title: 'Clinic Visit & Medicines', amount: 1400, category: 'healthcare', date: `${year}-12-09`, frequency: 'one_time' },
      { id: 1031, type: 'expense', title: 'SHG Monthly Savings & Loan EMI', amount: 2500, category: 'loan_emi', date: `${year}-12-10`, frequency: 'regular' }
    ];

    const seasonalConfig = {
      templateId: 'kharif_rabi',
      peakMonths: [2, 3, 9, 10],
      leanMonths: [5, 6, 7],
      monthlyBaselineExpense: 11000,
      peakSaveRatePercent: 40,
      incomeAdjustmentPercent: 0
    };

    return { transactions: txs, seasonalConfig: seasonalConfig };
  }

  function escapeCsvCell(value) {
    let str = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
      str = "'" + str;
    }
    if (/[",\n\r]/.test(str)) {
      str = '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function transactionsToCSV(transactions) {
    const header = ['Date', 'Type', 'Description', 'Category', 'Frequency', 'Amount (INR)'];
    const rows = [header.join(',')];
    (transactions || []).forEach(function (tx) {
      const cat = getCategoryMeta(tx.category, tx.type);
      rows.push([
        escapeCsvCell(tx.date),
        escapeCsvCell(tx.type),
        escapeCsvCell(tx.title),
        escapeCsvCell(cat.labelEn),
        escapeCsvCell(tx.frequency || 'regular'),
        escapeCsvCell(tx.amount)
      ].join(','));
    });
    return rows.join('\n');
  }

  return {
    MONTH_LABELS_EN: MONTH_LABELS_EN,
    MONTH_LABELS_KN: MONTH_LABELS_KN,
    INCOME_CATEGORIES: INCOME_CATEGORIES,
    EXPENSE_CATEGORIES: EXPENSE_CATEGORIES,
    SEASON_TEMPLATES: SEASON_TEMPLATES,
    formatINR: formatINR,
    getCategoryMeta: getCategoryMeta,
    validateTransaction: validateTransaction,
    filterTransactions: filterTransactions,
    calculateMonthlySummary: calculateMonthlySummary,
    calculateCategoryBreakdown: calculateCategoryBreakdown,
    calculateAnnualCashflow: calculateAnnualCashflow,
    calculateSeasonalPlan: calculateSeasonalPlan,
    generateFinancialAlerts: generateFinancialAlerts,
    buildSampleDataset: buildSampleDataset,
    transactionsToCSV: transactionsToCSV
  };
}));
