(function () {
  'use strict';

  const L = window.PlannerLogic;
  if (!L) {
    console.error('PlannerLogic failed to load.');
    return;
  }

  const STORAGE_TX_KEY = 'sanchaya_m3_transactions_v1';
  const STORAGE_CFG_KEY = 'sanchaya_m3_seasonal_v1';
  const CURRENT_YEAR = new Date().getFullYear();

  const I18N = {
    en: {
      nav_home: 'Home',
      nav_features: 'Our Features',
      nav_planner: 'Seasonal Planner',
      hero_badge: 'Household Cash-Flow & Seasonal Planner',
      page_title: 'Seasonal Income & Expense Planner',
      page_subtitle: 'Track household income and expenses, see where your money goes, and build a steady buffer from harvest peaks for lean months.',
      label_view_period: 'Viewing Period',
      btn_sample: 'Load Sample Data',
      btn_export: 'Export CSV',
      btn_print: 'Print Summary',
      kpi_income: 'Total Income',
      kpi_expense: 'Total Expenses',
      kpi_net: 'Surplus / Deficit',
      kpi_savings_rate: 'Savings Rate',
      form_title: 'Record Income or Expense',
      form_title_edit: 'Update Recorded Entry',
      type_income: '+ Household Income',
      type_expense: '- Household Expense',
      label_desc: 'Description',
      label_amount: 'Amount (₹)',
      label_date: 'Date',
      label_category: 'Category',
      label_frequency: 'Income / Expense Pattern',
      btn_save_entry: 'Save Entry',
      btn_update_entry: 'Update Entry',
      btn_cancel: 'Cancel',
      cat_title: 'Expense Categorisation',
      cat_subtitle: 'Breakdown of household & farming spending for the selected period',
      donut_total: 'Total Spent',
      chart_annual_title: '12-Month Seasonal Income vs Expense Trend',
      chart_annual_subtitle: 'Compare harvest peaks and lean months against steady household expenses. Hover or tap bars for monthly figures.',
      legend_income: 'Income',
      legend_expense: 'Expense',
      legend_peak: 'Peak Month',
      legend_lean: 'Lean Month',
      seasonal_badge: 'Seasonal Resilience Tool',
      seasonal_title: 'Plan for Seasonal Income Variations',
      seasonal_subtitle: 'Calculate how much to save during harvest or peak months so your family covers lean months without borrowing.',
      label_profile: 'Household Income Pattern',
      label_baseline_expense: 'Essential Monthly Expense (₹)',
      label_save_rate: 'Save from Peak Surplus:',
      label_income_shift: 'What-If Income Change:',
      strip_hint: 'Tap any month below to cycle between Peak, Moderate, and Lean season:',
      stat_peak_avg: 'Avg Peak Month Income',
      stat_lean_avg: 'Avg Lean Month Income',
      stat_lean_shortfall: 'Total Lean-Season Shortfall',
      stat_peak_target: 'Recommended Save / Peak Month',
      meter_title: 'Lean-Season Buffer Coverage',
      ledger_title: 'Recorded Income & Expenses',
      btn_clear_all: 'Clear All',
      col_date: 'Date',
      col_desc: 'Description',
      col_category: 'Category',
      col_pattern: 'Pattern',
      col_amount: 'Amount',
      col_actions: 'Actions',
      empty_ledger: 'No entries match your filters. Add an income or expense above, or click "Load Sample Data".',
      status_surplus: 'Surplus',
      status_deficit: 'Deficit',
      status_balanced: 'Balanced',
      season_peak: 'Peak',
      season_moderate: 'Moderate',
      season_lean: 'Lean',
      all_periods: 'Full Year (All Recorded Months)',
      all_types: 'All Types',
      income_only: 'Income Only',
      expense_only: 'Expenses Only',
      all_categories: 'All Categories'
    },
    kn: {
      nav_home: 'ಮುಖಪುಟ',
      nav_features: 'ನಮ್ಮ ಸೇವೆಗಳು',
      nav_planner: 'ಋತುಮಾನದ ಯೋಜಕ',
      hero_badge: 'ಮನೆ ಆದಾಯ ಮತ್ತು ಋತುಮಾನದ ಯೋಜನೆ',
      page_title: 'ಋತುಮಾನದ ಆದಾಯ ಮತ್ತು ಖರ್ಚು ಯೋಜಕ',
      page_subtitle: 'ಮನೆಯ ಆದಾಯ ಮತ್ತು ಖರ್ಚುಗಳನ್ನು ದಾಖಲಿಸಿ, ಖರ್ಚಿನ ವಿವರಗಳನ್ನು ನೋಡಿ ಮತ್ತು ಕೊಯ್ಲು ಸಮಯದ ಉಳಿತಾಯದಿಂದ ಕಡಿಮೆ ಆದಾಯದ ತಿಂಗಳುಗಳಿಗೆ ಸಿದ್ಧರಾಗಿ.',
      label_view_period: 'ಅವಧಿಯನ್ನು ಆರಿಸಿ',
      btn_sample: 'ಮಾದರಿ ಡೇಟಾ ತುಂಬಿ',
      btn_export: 'CSV ಡೌನ್‌ಲೋಡ್',
      btn_print: 'ಸಾರಾಂಶ ಮುದ್ರಿಸಿ',
      kpi_income: 'ಒಟ್ಟು ಆದಾಯ',
      kpi_expense: 'ಒಟ್ಟು ಖರ್ಚು',
      kpi_net: 'ಉಳಿತಾಯ / ಕೊರತೆ',
      kpi_savings_rate: 'ಉಳಿತಾಯ ದರ',
      form_title: 'ಆದಾಯ ಅಥವಾ ಖರ್ಚು ದಾಖಲಿಸಿ',
      form_title_edit: 'ದಾಖಲೆಯನ್ನು ತಿದ್ದುಪಡಿ ಮಾಡಿ',
      type_income: '+ ಮನೆ ಆದಾಯ',
      type_expense: '- ಮನೆ ಖರ್ಚು',
      label_desc: 'ವಿವರಣೆ',
      label_amount: 'ಮೊತ್ತ (₹)',
      label_date: 'ದಿನಾಂಕ',
      label_category: 'ವರ್ಗ',
      label_frequency: 'ಆದಾಯ / ಖರ್ಚಿನ ಮಾದರಿ',
      btn_save_entry: 'ದಾಖಲೆ ಉಳಿಸಿ',
      btn_update_entry: 'ದಾಖಲೆ ನವೀಕರಿಸಿ',
      btn_cancel: 'ರದ್ದುಮಾಡಿ',
      cat_title: 'ಖರ್ಚಿನ ವರ್ಗೀಕರಣ',
      cat_subtitle: 'ಆಯ್ಕೆ ಮಾಡಿದ ಅವಧಿಯ ಮನೆ ಮತ್ತು ಕೃಷಿ ಖರ್ಚುಗಳ ವಿವರ',
      donut_total: 'ಒಟ್ಟು ಖರ್ಚು',
      chart_annual_title: '12 ತಿಂಗಳ ಆದಾಯ ಮತ್ತು ಖರ್ಚಿನ ಪ್ರವೃತ್ತಿ',
      chart_annual_subtitle: 'ಕೊಯ್ಲು ತಿಂಗಳುಗಳು ಮತ್ತು ಕಡಿಮೆ ಆದಾಯದ ತಿಂಗಳುಗಳನ್ನು ಮನೆ ಖರ್ಚಿನೊಂದಿಗೆ ಹೋಲಿಸಿ ನೋಡಿ.',
      legend_income: 'ಆದಾಯ',
      legend_expense: 'ಖರ್ಚು',
      legend_peak: 'ಹೆಚ್ಚಿನ ಆದಾಯ ತಿಂಗಳು',
      legend_lean: 'ಕಡಿಮೆ ಆದಾಯ ತಿಂಗಳು',
      seasonal_badge: 'ಋತುಮಾನದ ಆರ್ಥಿಕ ಸಿದ್ಧತೆ',
      seasonal_title: 'ಋತುಮಾನದ ಆದಾಯ ಬದಲಾವಣೆಗೆ ಯೋಜನೆ',
      seasonal_subtitle: 'ಸಾಲ ಮಾಡದೆ ಕಡಿಮೆ ಆದಾಯದ ತಿಂಗಳುಗಳನ್ನು ನಿಭಾಯಿಸಲು ಕೊಯ್ಲು ತಿಂಗಳುಗಳಲ್ಲಿ ಎಷ್ಟು ಉಳಿಸಬೇಕು ಎಂದು ಲೆಕ್ಕ ಹಾಕಿ.',
      label_profile: 'ಕುಟುಂಬದ ಆದಾಯ ಮಾದರಿ',
      label_baseline_expense: 'ಮಾಸಿಕ ಅಗತ್ಯ ಖರ್ಚು (₹)',
      label_save_rate: 'ಹೆಚ್ಚುವರಿ ಆದಾಯದಿಂದ ಉಳಿತಾಯ:',
      label_income_shift: 'ಆದಾಯ ಬದಲಾವಣೆ ಅಂದಾಜು:',
      strip_hint: 'ತಿಂಗಳ ಮೇಲೆ ಒತ್ತಿ Peak, Moderate, ಅಥವಾ Lean ಎಂದು ಬದಲಿಸಿ:',
      stat_peak_avg: 'ಹೆಚ್ಚು ಆದಾಯ ತಿಂಗಳ ಸರಾಸರಿ',
      stat_lean_avg: 'ಕಡಿಮೆ ಆದಾಯ ತಿಂಗಳ ಸರಾಸರಿ',
      stat_lean_shortfall: 'ಒಟ್ಟು ಕಡಿಮೆ ಆದಾಯ ಕೊರತೆ',
      stat_peak_target: 'ಪ್ರತಿ ಕೊಯ್ಲು ತಿಂಗಳ ಉಳಿತಾಯ ಗುರಿ',
      meter_title: 'ಕಡಿಮೆ ಆದಾಯದ ತಿಂಗಳುಗಳ ರಕ್ಷಣಾ ನಿಧಿ',
      ledger_title: 'ದಾಖಲಾದ ಆದಾಯ ಮತ್ತು ಖರ್ಚುಗಳು',
      btn_clear_all: 'ಎಲ್ಲಾ ಅಳಿಸಿ',
      col_date: 'ದಿನಾಂಕ',
      col_desc: 'ವಿವರಣೆ',
      col_category: 'ವರ್ಗ',
      col_pattern: 'ಮಾದರಿ',
      col_amount: 'ಮೊತ್ತ',
      col_actions: 'ಕ್ರಿಯೆಗಳು',
      empty_ledger: 'ಯಾವುದೇ ದಾಖಲೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ಮೇಲೆ ಹೊಸ ಆದಾಯ ಅಥವಾ ಖರ್ಚು ಸೇರಿಸಿ.',
      status_surplus: 'ಉಳಿತಾಯ',
      status_deficit: 'ಕೊರತೆ',
      status_balanced: 'ಸಮತೋಲಿತ',
      season_peak: 'ಹೆಚ್ಚು',
      season_moderate: 'ಸಾಮಾನ್ಯ',
      season_lean: 'ಕಡಿಮೆ',
      all_periods: 'ಪೂರ್ಣ ವರ್ಷ (ಎಲ್ಲಾ ದಾಖಲಾದ ತಿಂಗಳುಗಳು)',
      all_types: 'ಎಲ್ಲಾ ವಿಧಗಳು',
      income_only: 'ಆದಾಯ ಮಾತ್ರ',
      expense_only: 'ಖರ್ಚು ಮಾತ್ರ',
      all_categories: 'ಎಲ್ಲಾ ವರ್ಗಗಳು'
    }
  };

  let state = {
    lang: 'en',
    entryType: 'income',
    selectedPeriod: 'ALL',
    transactions: [],
    seasonalConfig: null
  };

  const dom = {
    periodFilter: document.getElementById('periodFilter'),
    loadSampleBtn: document.getElementById('loadSampleBtn'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    printSummaryBtn: document.getElementById('printSummaryBtn'),
    alertsContainer: document.getElementById('alertsContainer'),
    kpiTotalIncome: document.getElementById('kpiTotalIncome'),
    kpiIncomeMeta: document.getElementById('kpiIncomeMeta'),
    kpiTotalExpense: document.getElementById('kpiTotalExpense'),
    kpiExpenseMeta: document.getElementById('kpiExpenseMeta'),
    kpiNetBalance: document.getElementById('kpiNetBalance'),
    kpiStatusBadge: document.getElementById('kpiStatusBadge'),
    kpiNetMeta: document.getElementById('kpiNetMeta'),
    kpiSavingsRate: document.getElementById('kpiSavingsRate'),
    kpiSeasonalShare: document.getElementById('kpiSeasonalShare'),
    entryForm: document.getElementById('entryForm'),
    formHeading: document.getElementById('formHeading'),
    editingBadge: document.getElementById('editingBadge'),
    editingId: document.getElementById('editingId'),
    typeIncomeBtn: document.getElementById('typeIncomeBtn'),
    typeExpenseBtn: document.getElementById('typeExpenseBtn'),
    entryTitle: document.getElementById('entryTitle'),
    entryAmount: document.getElementById('entryAmount'),
    entryDate: document.getElementById('entryDate'),
    entryCategory: document.getElementById('entryCategory'),
    entryFrequency: document.getElementById('entryFrequency'),
    formErrorBox: document.getElementById('formErrorBox'),
    submitEntryBtn: document.getElementById('submitEntryBtn'),
    cancelEditBtn: document.getElementById('cancelEditBtn'),
    topCategoryPill: document.getElementById('topCategoryPill'),
    expenseDonutSvg: document.getElementById('expenseDonutSvg'),
    donutCenterValue: document.getElementById('donutCenterValue'),
    categoryBreakdownList: document.getElementById('categoryBreakdownList'),
    annualTrendSvg: document.getElementById('annualTrendSvg'),
    chartTooltip: document.getElementById('chartTooltip'),
    seasonTemplateSelect: document.getElementById('seasonTemplateSelect'),
    baselineExpenseInput: document.getElementById('baselineExpenseInput'),
    peakSaveSlider: document.getElementById('peakSaveSlider'),
    peakSaveRateValue: document.getElementById('peakSaveRateValue'),
    incomeAdjustSlider: document.getElementById('incomeAdjustSlider'),
    incomeAdjustValue: document.getElementById('incomeAdjustValue'),
    seasonMonthStrip: document.getElementById('seasonMonthStrip'),
    statPeakAvg: document.getElementById('statPeakAvg'),
    statLeanAvg: document.getElementById('statLeanAvg'),
    statLeanShortfall: document.getElementById('statLeanShortfall'),
    statPeakTarget: document.getElementById('statPeakTarget'),
    meterSummaryText: document.getElementById('meterSummaryText'),
    meterPercentText: document.getElementById('meterPercentText'),
    bufferProgressTrack: document.getElementById('bufferProgressTrack'),
    bufferProgressFill: document.getElementById('bufferProgressFill'),
    ledgerCountText: document.getElementById('ledgerCountText'),
    searchInput: document.getElementById('searchInput'),
    typeFilter: document.getElementById('typeFilter'),
    categoryFilter: document.getElementById('categoryFilter'),
    ledgerTableBody: document.getElementById('ledgerTableBody'),
    emptyLedgerState: document.getElementById('emptyLedgerState'),
    clearAllBtn: document.getElementById('clearAllBtn'),
    langEn: document.getElementById('lang-en'),
    langKn: document.getElementById('lang-kn'),
    langEnMob: document.getElementById('lang-en-mobile'),
    langKnMob: document.getElementById('lang-kn-mobile'),
    mobileMenuBtn: document.getElementById('mobile-menu-btn'),
    mobileDrawer: document.getElementById('mobile-drawer')
  };

  function t(key) {
    return (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str ?? '');
    return div.innerHTML;
  }

  function loadInitialState() {
    const sample = L.buildSampleDataset(CURRENT_YEAR);
    try {
      const savedTx = localStorage.getItem(STORAGE_TX_KEY);
      const savedCfg = localStorage.getItem(STORAGE_CFG_KEY);

      state.transactions = savedTx !== null ? JSON.parse(savedTx) : sample.transactions;
      state.seasonalConfig = savedCfg !== null ? JSON.parse(savedCfg) : sample.seasonalConfig;

      if (!Array.isArray(state.transactions)) state.transactions = sample.transactions;
      if (!state.seasonalConfig || typeof state.seasonalConfig !== 'object') {
        state.seasonalConfig = sample.seasonalConfig;
      }
    } catch (err) {
      state.transactions = sample.transactions;
      state.seasonalConfig = sample.seasonalConfig;
    }
  }

  // ---- Backend sync (Flask). Safe to keep: if the server is missing, the page still works with localStorage. ----
  const API_STATE = '/api/planner/state';
  let syncTimer = null;

  function syncToServer() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      fetch(API_STATE, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactions: state.transactions, seasonalConfig: state.seasonalConfig })
      }).catch(function () { /* offline or no backend: ignore */ });
    }, 400);
  }

  function hydrateFromServer() {
    fetch(API_STATE)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) return;
        if (!d.hasData) { syncToServer(); return; }   // first run: save the current data to the server
        state.transactions = d.transactions;
        if (d.seasonalConfig) state.seasonalConfig = d.seasonalConfig;
        populatePeriodDropdown();
        renderAll();
      })
      .catch(function () { /* no backend: keep localStorage data */ });
  }

  function persistState() {
    syncToServer();
    try {
      localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(state.transactions));
      localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(state.seasonalConfig));
    } catch (err) {
      // Ignore storage quota issues in restricted browsing modes
    }
  }

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function populateFormCategories() {
    const list = state.entryType === 'income' ? L.INCOME_CATEGORIES : L.EXPENSE_CATEGORIES;
    const prev = dom.entryCategory.value;
    dom.entryCategory.innerHTML = '';

    list.forEach(function (cat) {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = state.lang === 'kn' ? cat.labelKn : cat.labelEn;
      dom.entryCategory.appendChild(opt);
    });

    if (list.some(function (c) { return c.id === prev; })) {
      dom.entryCategory.value = prev;
    }
  }

  function populateFilterCategories() {
    const prev = dom.categoryFilter.value || 'all';
    dom.categoryFilter.innerHTML = '';

    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = t('all_categories');
    dom.categoryFilter.appendChild(allOpt);

    const allCats = L.INCOME_CATEGORIES.concat(L.EXPENSE_CATEGORIES);
    allCats.forEach(function (cat) {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = state.lang === 'kn' ? cat.labelKn : cat.labelEn;
      dom.categoryFilter.appendChild(opt);
    });

    dom.categoryFilter.value = prev;
  }

  function populatePeriodDropdown() {
    const monthsSet = new Set();
    const todayYm = getTodayISO().slice(0, 7);
    monthsSet.add(todayYm);

    state.transactions.forEach(function (tx) {
      if (tx.date && tx.date.length >= 7) {
        monthsSet.add(tx.date.slice(0, 7));
      }
    });

    const sorted = Array.from(monthsSet).sort().reverse();
    const prev = state.selectedPeriod;
    dom.periodFilter.innerHTML = '';

    const allOpt = document.createElement('option');
    allOpt.value = 'ALL';
    allOpt.textContent = t('all_periods');
    dom.periodFilter.appendChild(allOpt);

    const monthLabels = state.lang === 'kn' ? L.MONTH_LABELS_KN : L.MONTH_LABELS_EN;
    sorted.forEach(function (ym) {
      const parts = ym.split('-');
      const mIdx = Number(parts[1]) - 1;
      const opt = document.createElement('option');
      opt.value = ym;
      opt.textContent = `${monthLabels[mIdx] || parts[1]} ${parts[0]}`;
      dom.periodFilter.appendChild(opt);
    });

    if (prev === 'ALL' || sorted.includes(prev)) {
      dom.periodFilter.value = prev;
    } else {
      state.selectedPeriod = 'ALL';
      dom.periodFilter.value = 'ALL';
    }
  }

  function setEntryType(type) {
    state.entryType = type === 'expense' ? 'expense' : 'income';
    dom.typeIncomeBtn.classList.toggle('active', state.entryType === 'income');
    dom.typeExpenseBtn.classList.toggle('active', state.entryType === 'expense');
    populateFormCategories();
  }

  function renderSummaryAndAlerts(summary, seasonalPlan) {
    dom.kpiTotalIncome.textContent = L.formatINR(summary.totalIncome);
    dom.kpiIncomeMeta.textContent = state.lang === 'kn'
      ? `${summary.incomeCount} ಆದಾಯ ದಾಖಲೆಗಳು`
      : `${summary.incomeCount} income ${summary.incomeCount === 1 ? 'entry' : 'entries'}`;

    dom.kpiTotalExpense.textContent = L.formatINR(summary.totalExpense);
    dom.kpiExpenseMeta.textContent = state.lang === 'kn'
      ? `${summary.expenseCount} ಖರ್ಚು ದಾಖಲೆಗಳು`
      : `${summary.expenseCount} expense ${summary.expenseCount === 1 ? 'entry' : 'entries'}`;

    dom.kpiNetBalance.textContent = L.formatINR(summary.netBalance, summary.netBalance > 0);
    dom.kpiNetBalance.className = 'kpi-value tabular-nums ' + (
      summary.status === 'deficit' ? 'text-danger' : summary.status === 'surplus' ? 'text-primary' : ''
    );

    dom.kpiStatusBadge.className = 'status-pill status-' + summary.status;
    dom.kpiStatusBadge.textContent = t('status_' + summary.status);

    dom.kpiNetMeta.textContent = summary.status === 'deficit'
      ? (state.lang === 'kn' ? 'ಖರ್ಚು ಆದಾಯಕ್ಕಿಂತ ಹೆಚ್ಚಾಗಿದೆ' : 'Expenses exceed income')
      : summary.status === 'surplus'
        ? (state.lang === 'kn' ? 'ಉಳಿತಾಯಕ್ಕೆ ಲಭ್ಯವಿರುವ ಹಣ' : 'Available to save for lean months')
        : (state.lang === 'kn' ? 'ಆದಾಯ ಮತ್ತು ಖರ್ಚು ಸಮನಾಗಿದೆ' : 'Income equals expenses');

    dom.kpiSavingsRate.textContent = `${summary.savingsRate}%`;
    dom.kpiSeasonalShare.textContent = state.lang === 'kn'
      ? `${summary.seasonalIncomeShare}% ಋತುಮಾನದ ಆದಾಯ`
      : `${summary.seasonalIncomeShare}% seasonal income`;

    // Alerts
    const alerts = L.generateFinancialAlerts(summary, seasonalPlan);
    dom.alertsContainer.innerHTML = '';
    alerts.forEach(function (alertItem) {
      const box = document.createElement('div');
      box.className = `alert alert-${alertItem.tone}`;
      const copy = formatAlertCopy(alertItem);
      box.innerHTML = `<div><strong>${escapeHtml(copy.title)}</strong><span>${escapeHtml(copy.body)}</span></div>`;
      dom.alertsContainer.appendChild(box);
    });
  }

  function formatAlertCopy(alertItem) {
    const p = alertItem.params || {};
    const kn = state.lang === 'kn';

    switch (alertItem.code) {
      case 'empty_month':
        return {
          title: kn ? 'ಈ ಅವಧಿಗೆ ಯಾವುದೇ ದಾಖಲೆಗಳಿಲ್ಲ' : 'No Entries Recorded for This Period',
          body: kn
            ? 'ತಿಂಗಳ ಉಳಿತಾಯ ಅಥವಾ ಕೊರತೆಯನ್ನು ನೋಡಲು ಆದಾಯ ಮತ್ತು ಖರ್ಚುಗಳನ್ನು ಸೇರಿಸಿ.'
            : 'Record household income or expenses below to calculate your surplus or deficit.'
        };
      case 'monthly_deficit':
        return {
          title: kn ? `ಮಾಸಿಕ ಕೊರತೆ ಎಚ್ಚರಿಕೆ (${p.deficit})` : `Monthly Deficit Alert (${p.deficit} Shortfall)`,
          body: kn
            ? `ಈ ಅವಧಿಯಲ್ಲಿ ನಿಮ್ಮ ಖರ್ಚು ಆದಾಯಕ್ಕಿಂತ ${p.deficit} ಹೆಚ್ಚಾಗಿದೆ. ಹೆಚ್ಚು ಖರ್ಚು: ${p.topCategoryKn}.`
            : `Spending exceeded income by ${p.deficit}. Highest spending category: ${p.topCategoryEn}. Consider trimming non-essential costs or using your seasonal reserve.`
        };
      case 'tight_margin':
        return {
          title: kn ? `ಕಡಿಮೆ ಉಳಿತಾಯ ಅಂತರ (${p.rate}%)` : `Tight Monthly Margin (${p.rate}% Saved)`,
          body: kn
            ? `ನಿಮ್ಮ ಉಳಿತಾಯ ${p.surplus} ಮಾತ್ರ. ಅನಿರೀಕ್ಷಿತ ಖರ್ಚುಗಳಿಗೆ ಹೆಚ್ಚುವರಿ ಬಫರ್ ಇರಿಸಿಕೊಳ್ಳಿ.`
            : `Your surplus is ${p.surplus} (${p.rate}% of income). Aim to build a small reserve before lean months begin.`
        };
      case 'healthy_surplus':
        return {
          title: kn ? `ಉತ್ತಮ ಮಾಸಿಕ ಉಳಿತಾಯ (${p.surplus})` : `Healthy Monthly Surplus (${p.surplus})`,
          body: kn
            ? `ಈ ಉಳಿತಾಯದಲ್ಲಿ ಕನಿಷ್ಠ ${p.suggestedSave} ಅನ್ನು ಕಡಿಮೆ ಆದಾಯದ ತಿಂಗಳುಗಳಿಗಾಗಿ ಪ್ರತ್ಯೇಕವಾಗಿ ಇಡಿ.`
            : `Great cash flow! Consider setting aside ${p.suggestedSave} (40% of surplus) into your Seasonal Reserve.`
        };
      case 'seasonal_covered':
        return {
          title: kn ? 'ಋತುಮಾನದ ರಕ್ಷಣಾ ನಿಧಿ ಸಿದ್ಧವಾಗಿದೆ' : 'Seasonal Lean-Month Buffer On Track',
          body: kn
            ? `ಕೊಯ್ಲು ತಿಂಗಳುಗಳಲ್ಲಿ ಪ್ರತಿ ತಿಂಗಳು ${p.perPeak} ಉಳಿಸಿದರೆ ${p.shortfall} ಕೊರತೆಯನ್ನು ಸಂಪೂರ್ಣವಾಗಿ ನಿಭಾಯಿಸಬಹುದು.`
            : `Saving ${p.perPeak}/month in peak months builds ${p.reserve}, fully covering your ${p.shortfall} lean-season shortfall.`
        };
      case 'seasonal_gap':
      default:
        return {
          title: kn ? `ಋತುಮಾನದ ಉಳಿತಾಯ ಕೊರತೆ (${p.coverage}% ಮಾತ್ರ ಭರ್ತಿ)` : `Seasonal Buffer Gap (${p.coverage}% Covered)`,
          body: kn
            ? `ಕಡಿಮೆ ಆದಾಯದ ತಿಂಗಳುಗಳನ್ನು ಸಂಪೂರ್ಣವಾಗಿ ನಿಭಾಯಿಸಲು ಇನ್ನೂ ${p.gap} ಬೇಕು. ಕೊಯ್ಲು ತಿಂಗಳಲ್ಲಿ ಪ್ರತಿ ತಿಂಗಳು ${p.perPeak} ಉಳಿಸಲು ಗುರಿ ಇಡಿ.`
            : `Projected peak savings leave a ${p.gap} gap for lean months. Aim to save ${p.perPeak} per peak month or raise your peak save rate slider.`
        };
    }
  }

  function renderExpenseDonut(breakdown, totalExpense) {
    dom.donutCenterValue.textContent = L.formatINR(totalExpense);

    if (breakdown.length > 0) {
      const top = breakdown[0];
      const topLabel = state.lang === 'kn' ? top.labelKn : top.labelEn;
      dom.topCategoryPill.textContent = `${state.lang === 'kn' ? 'ಗರಿಷ್ಠ' : 'Top'}: ${topLabel} (${top.percentage}%)`;
    } else {
      dom.topCategoryPill.textContent = state.lang === 'kn' ? 'ಗರಿಷ್ಠ: —' : 'Top: —';
    }

    const svg = dom.expenseDonutSvg;
    svg.innerHTML = '';

    const cx = 110;
    const cy = 110;
    const r = 74;
    const circ = 2 * Math.PI * r;

    // Base ring
    const baseCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    baseCircle.setAttribute('cx', cx);
    baseCircle.setAttribute('cy', cy);
    baseCircle.setAttribute('r', r);
    baseCircle.setAttribute('fill', 'none');
    baseCircle.setAttribute('stroke', '#E8EFE8');
    baseCircle.setAttribute('stroke-width', '28');
    svg.appendChild(baseCircle);

    if (totalExpense > 0 && breakdown.length > 0) {
      let offset = 0;
      breakdown.forEach(function (item) {
        const sliceLen = (item.amount / totalExpense) * circ;
        const seg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        seg.setAttribute('cx', cx);
        seg.setAttribute('cy', cy);
        seg.setAttribute('r', r);
        seg.setAttribute('fill', 'none');
        seg.setAttribute('stroke', item.color);
        seg.setAttribute('stroke-width', '28');
        seg.setAttribute('stroke-dasharray', `${sliceLen} ${circ}`);
        seg.setAttribute('stroke-dashoffset', String(-offset));
        seg.setAttribute('transform', `rotate(-90 ${cx} ${cy})`);

        const titleEl = document.createElementNS('http://www.w3.org/2000/svg', 'title');
        const label = state.lang === 'kn' ? item.labelKn : item.labelEn;
        titleEl.textContent = `${label}: ${L.formatINR(item.amount)} (${item.percentage}%)`;
        seg.appendChild(titleEl);

        svg.appendChild(seg);
        offset += sliceLen;
      });
    }

    // Breakdown list
    dom.categoryBreakdownList.innerHTML = '';
    if (breakdown.length === 0) {
      const p = document.createElement('p');
      p.className = 'section-sub';
      p.textContent = state.lang === 'kn'
        ? 'ಈ ಅವಧಿಯಲ್ಲಿ ಯಾವುದೇ ಖರ್ಚು ದಾಖಲಾಗಿಲ್ಲ.'
        : 'No expenses recorded in this period yet.';
      dom.categoryBreakdownList.appendChild(p);
      return;
    }

    breakdown.forEach(function (item) {
      const label = state.lang === 'kn' ? item.labelKn : item.labelEn;
      const row = document.createElement('div');
      row.className = 'cat-row';
      row.innerHTML = `
        <div class="cat-row-top">
          <span class="cat-name-wrap">
            <span class="cat-dot" style="background:${item.color}"></span>
            <span>${escapeHtml(label)}</span>
          </span>
          <span class="tabular-nums"><strong>${escapeHtml(L.formatINR(item.amount))}</strong> (${item.percentage}%)</span>
        </div>
        <div class="cat-bar-track">
          <div class="cat-bar-fill" style="width:${item.percentage}%; background:${item.color}"></div>
        </div>
      `;
      dom.categoryBreakdownList.appendChild(row);
    });
  }

  function renderAnnualTrendChart(annualCashflow) {
    const svg = dom.annualTrendSvg;
    svg.innerHTML = '';

    const W = 880;
    const H = 300;
    const padL = 62;
    const padR = 20;
    const padT = 20;
    const padB = 42;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    let maxVal = 10000;
    annualCashflow.forEach(function (m) {
      maxVal = Math.max(maxVal, m.plannedIncome, m.plannedExpense);
    });
    const niceMax = Math.ceil(maxVal / 5000) * 5000;

    // Horizontal Grid & Y Labels
    const gridSteps = 4;
    for (let i = 0; i <= gridSteps; i++) {
      const val = (niceMax / gridSteps) * i;
      const y = padT + plotH - (val / niceMax) * plotH;

      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', padL);
      line.setAttribute('x2', W - padR);
      line.setAttribute('y1', y);
      line.setAttribute('y2', y);
      line.setAttribute('stroke', i === 0 ? '#9DB0A5' : '#E8EFE8');
      line.setAttribute('stroke-width', '1');
      svg.appendChild(line);

      const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      label.setAttribute('x', padL - 8);
      label.setAttribute('y', y + 4);
      label.setAttribute('text-anchor', 'end');
      label.setAttribute('font-size', '11');
      label.setAttribute('fill', '#3F4944');
      label.textContent = val >= 1000 ? `₹${Math.round(val / 1000)}k` : `₹${val}`;
      svg.appendChild(label);
    }

    const colW = plotW / 12;
    const barW = Math.min(20, colW * 0.3);

    annualCashflow.forEach(function (m, idx) {
      const colX = padL + idx * colW;
      const centerX = colX + colW / 2;

      // Season column shading
      if (m.seasonType === 'peak' || m.seasonType === 'lean') {
        const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        bg.setAttribute('x', colX + 3);
        bg.setAttribute('y', padT);
        bg.setAttribute('width', colW - 6);
        bg.setAttribute('height', plotH);
        bg.setAttribute('rx', '6');
        bg.setAttribute('fill', m.seasonType === 'peak' ? '#E8EFE8' : '#FEF2F2');
        bg.setAttribute('opacity', '0.75');
        svg.appendChild(bg);
      }

      const incH = (m.plannedIncome / niceMax) * plotH;
      const expH = (m.plannedExpense / niceMax) * plotH;

      // Income Bar
      const incRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      incRect.setAttribute('x', centerX - barW - 2);
      incRect.setAttribute('y', padT + plotH - incH);
      incRect.setAttribute('width', barW);
      incRect.setAttribute('height', Math.max(2, incH));
      incRect.setAttribute('rx', '4');
      incRect.setAttribute('fill', '#176B50');
      svg.appendChild(incRect);

      // Expense Bar
      const expRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      expRect.setAttribute('x', centerX + 2);
      expRect.setAttribute('y', padT + plotH - expH);
      expRect.setAttribute('width', barW);
      expRect.setAttribute('height', Math.max(2, expH));
      expRect.setAttribute('rx', '4');
      expRect.setAttribute('fill', '#D97706');
      svg.appendChild(expRect);

      // Month Label
      const xText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      xText.setAttribute('x', centerX);
      xText.setAttribute('y', H - 16);
      xText.setAttribute('text-anchor', 'middle');
      xText.setAttribute('font-size', '12');
      xText.setAttribute('font-weight', '600');
      xText.setAttribute('fill', '#173A32');
      xText.textContent = state.lang === 'kn' ? m.labelKn : m.labelEn;
      svg.appendChild(xText);

      // Interactive hover overlay per column
      const hitArea = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      hitArea.setAttribute('x', colX);
      hitArea.setAttribute('y', padT);
      hitArea.setAttribute('width', colW);
      hitArea.setAttribute('height', plotH + 20);
      hitArea.setAttribute('fill', 'transparent');
      hitArea.style.cursor = 'pointer';

      const showTip = function () {
        const mName = state.lang === 'kn' ? m.labelKn : m.labelEn;
        const sourceTag = m.hasActualData
          ? (state.lang === 'kn' ? 'ದಾಖಲಾದ ಮೊತ್ತ' : 'Recorded actuals')
          : (state.lang === 'kn' ? 'ಯೋಜಿತ ಅಂದಾಜು' : 'Baseline plan');
        dom.chartTooltip.innerHTML = `
          <strong>${escapeHtml(mName)} ${CURRENT_YEAR} (${escapeHtml(sourceTag)})</strong><br>
          ${t('legend_income')}: ${escapeHtml(L.formatINR(m.plannedIncome))}<br>
          ${t('legend_expense')}: ${escapeHtml(L.formatINR(m.plannedExpense))}<br>
          ${t('kpi_net')}: ${escapeHtml(L.formatINR(m.netBalance, m.netBalance > 0))}
        `;
        dom.chartTooltip.classList.remove('hidden');
      };

      hitArea.addEventListener('mouseenter', showTip);
      hitArea.addEventListener('click', showTip);
      hitArea.addEventListener('mouseleave', function () {
        dom.chartTooltip.classList.add('hidden');
      });

      svg.appendChild(hitArea);
    });
  }

  function renderSeasonalPlanner(annualCashflow, seasonalPlan) {
    const cfg = state.seasonalConfig;

    dom.seasonTemplateSelect.value = cfg.templateId || 'kharif_rabi';
    dom.baselineExpenseInput.value = cfg.monthlyBaselineExpense || 11000;
    dom.peakSaveSlider.value = cfg.peakSaveRatePercent ?? 40;
    dom.peakSaveRateValue.textContent = `${dom.peakSaveSlider.value}%`;
    dom.incomeAdjustSlider.value = cfg.incomeAdjustmentPercent ?? 0;
    const adj = Number(dom.incomeAdjustSlider.value);
    dom.incomeAdjustValue.textContent = adj > 0 ? `+${adj}%` : `${adj}%`;

    // Render 12-month clickable season strip
    dom.seasonMonthStrip.innerHTML = '';
    annualCashflow.forEach(function (m) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `month-chip season-${m.seasonType}`;
      btn.setAttribute('data-month-idx', String(m.monthIndex));
      const mLabel = state.lang === 'kn' ? m.labelKn : m.labelEn;
      const tagLabel = t('season_' + m.seasonType);
      btn.innerHTML = `
        <span class="month-chip-name">${escapeHtml(mLabel)}</span>
        <span class="month-chip-tag">${escapeHtml(tagLabel)}</span>
      `;
      btn.addEventListener('click', function () {
        cycleMonthSeason(m.monthIndex);
      });
      dom.seasonMonthStrip.appendChild(btn);
    });

    dom.statPeakAvg.textContent = L.formatINR(seasonalPlan.peakAvgIncome);
    dom.statLeanAvg.textContent = L.formatINR(seasonalPlan.leanAvgIncome);
    dom.statLeanShortfall.textContent = L.formatINR(seasonalPlan.totalLeanShortfall);
    dom.statPeakTarget.textContent = L.formatINR(seasonalPlan.recommendedPeakMonthlySave);

    const cov = seasonalPlan.coveragePercent;
    dom.meterPercentText.textContent = `${cov}%`;
    dom.bufferProgressTrack.setAttribute('aria-valuenow', String(cov));
    dom.bufferProgressFill.style.width = `${cov}%`;
    dom.bufferProgressFill.style.backgroundColor =
      cov >= 100 ? '#176B50' : cov >= 60 ? '#D97706' : '#BA1A1A';

    if (seasonalPlan.totalLeanShortfall === 0) {
      dom.meterSummaryText.textContent = state.lang === 'kn'
        ? 'ನಿಮ್ಮ ಆದಾಯವು ಎಲ್ಲಾ ತಿಂಗಳ ಅಗತ್ಯ ಖರ್ಚುಗಳನ್ನು ಸುಲಭವಾಗಿ ಭರಿಸುತ್ತದೆ.'
        : 'Your projected monthly income covers essential expenses across all 12 months with zero shortfall.';
    } else {
      dom.meterSummaryText.textContent = state.lang === 'kn'
        ? `ಉಳಿತಾಯ ನಿಧಿ: ${L.formatINR(seasonalPlan.projectedReservePool)} (${seasonalPlan.leanMonthsCovered} / ${seasonalPlan.leanCount} ಕಡಿಮೆ ಆದಾಯದ ತಿಂಗಳುಗಳಿಗೆ ಸಾಕು)`
        : `Projected peak reserve: ${L.formatINR(seasonalPlan.projectedReservePool)} — covers ${seasonalPlan.leanMonthsCovered} of ${seasonalPlan.leanCount} lean months (shortfall: ${L.formatINR(seasonalPlan.totalLeanShortfall)}).`;
    }
  }

  function cycleMonthSeason(monthIndex) {
    const cfg = state.seasonalConfig;
    const isPeak = cfg.peakMonths.includes(monthIndex);
    const isLean = cfg.leanMonths.includes(monthIndex);

    cfg.peakMonths = cfg.peakMonths.filter(function (i) { return i !== monthIndex; });
    cfg.leanMonths = cfg.leanMonths.filter(function (i) { return i !== monthIndex; });

    if (!isPeak && !isLean) {
      cfg.peakMonths.push(monthIndex);
    } else if (isPeak) {
      cfg.leanMonths.push(monthIndex);
    }
    // If it was lean, leaving both arrays returns it to moderate

    persistState();
    renderAll();
  }

  function renderLedger() {
    const filtered = L.filterTransactions(state.transactions, {
      yearMonth: state.selectedPeriod,
      type: dom.typeFilter.value,
      category: dom.categoryFilter.value,
      search: dom.searchInput.value
    }).sort(function (a, b) {
      return b.date.localeCompare(a.date) || b.id - a.id;
    });

    dom.ledgerCountText.textContent = state.lang === 'kn'
      ? `${filtered.length} ದಾಖಲೆಗಳು`
      : `${filtered.length} ${filtered.length === 1 ? 'entry' : 'entries'} shown`;

    dom.ledgerTableBody.innerHTML = '';

    if (filtered.length === 0) {
      dom.emptyLedgerState.classList.remove('hidden');
      return;
    }

    dom.emptyLedgerState.classList.add('hidden');

    filtered.forEach(function (tx) {
      const cat = L.getCategoryMeta(tx.category, tx.type);
      const catLabel = state.lang === 'kn' ? cat.labelKn : cat.labelEn;
      const tr = document.createElement('tr');

      const freqLabels = {
        regular: state.lang === 'kn' ? 'ನಿಯಮಿತ' : 'Regular',
        seasonal: state.lang === 'kn' ? 'ಋತುಮಾನ' : 'Seasonal',
        one_time: state.lang === 'kn' ? 'ಒಮ್ಮೆ' : 'One-time'
      };

      tr.innerHTML = `
        <td class="tabular-nums">${escapeHtml(tx.date)}</td>
        <td>
          <strong>${escapeHtml(tx.title)}</strong>
          <div><span class="badge-type badge-${tx.type}">${tx.type === 'income' ? (state.lang === 'kn' ? 'ಆದಾಯ' : 'Income') : (state.lang === 'kn' ? 'ಖರ್ಚು' : 'Expense')}</span></div>
        </td>
        <td>${escapeHtml(catLabel)}</td>
        <td>${escapeHtml(freqLabels[tx.frequency || 'regular'] || 'Regular')}</td>
        <td class="text-right tabular-nums ${tx.type === 'income' ? 'amt-income' : 'amt-expense'}">
          ${tx.type === 'income' ? '+' : '-'}${escapeHtml(L.formatINR(tx.amount))}
        </td>
        <td class="text-right">
          <div class="row-actions">
            <button type="button" class="btn btn-secondary btn-sm edit-row-btn">${state.lang === 'kn' ? 'ತಿದ್ದು' : 'Edit'}</button>
            <button type="button" class="btn btn-danger-outline btn-sm delete-row-btn">${state.lang === 'kn' ? 'ಅಳಿಸು' : 'Delete'}</button>
          </div>
        </td>
      `;

      tr.querySelector('.edit-row-btn').addEventListener('click', function () {
        startEditEntry(tx.id);
      });
      tr.querySelector('.delete-row-btn').addEventListener('click', function () {
        deleteEntry(tx.id);
      });

      dom.ledgerTableBody.appendChild(tr);
    });
  }

  function startEditEntry(id) {
    const tx = state.transactions.find(function (item) { return item.id === id; });
    if (!tx) return;

    dom.editingId.value = String(tx.id);
    setEntryType(tx.type);
    dom.entryTitle.value = tx.title;
    dom.entryAmount.value = tx.amount;
    dom.entryDate.value = tx.date;
    dom.entryCategory.value = tx.category;
    dom.entryFrequency.value = tx.frequency || 'regular';

    dom.formHeading.textContent = t('form_title_edit');
    dom.submitEntryBtn.textContent = t('btn_update_entry');
    dom.editingBadge.classList.remove('hidden');
    dom.cancelEditBtn.classList.remove('hidden');
    dom.formErrorBox.classList.add('hidden');
    dom.entryTitle.focus();
  }

  function resetForm() {
    dom.editingId.value = '';
    dom.entryTitle.value = '';
    dom.entryAmount.value = '';
    dom.entryDate.value = getTodayISO();
    dom.entryFrequency.value = 'regular';
    dom.formHeading.textContent = t('form_title');
    dom.submitEntryBtn.textContent = t('btn_save_entry');
    dom.editingBadge.classList.add('hidden');
    dom.cancelEditBtn.classList.add('hidden');
    dom.formErrorBox.classList.add('hidden');
  }

  function deleteEntry(id) {
    const msg = state.lang === 'kn'
      ? 'ಈ ದಾಖಲೆಯನ್ನು ಅಳಿಸಲು ಖಚಿತವೇ?'
      : 'Delete this recorded entry?';
    if (!window.confirm(msg)) return;

    state.transactions = state.transactions.filter(function (tx) { return tx.id !== id; });
    if (Number(dom.editingId.value) === id) {
      resetForm();
    }
    persistState();
    populatePeriodDropdown();
    renderAll();
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    dom.formErrorBox.classList.add('hidden');

    const payload = {
      type: state.entryType,
      title: dom.entryTitle.value.trim(),
      amount: Number(dom.entryAmount.value),
      category: dom.entryCategory.value,
      date: dom.entryDate.value,
      frequency: dom.entryFrequency.value
    };

    const check = L.validateTransaction(payload);
    if (!check.valid) {
      dom.formErrorBox.textContent = check.errors.join(' ');
      dom.formErrorBox.classList.remove('hidden');
      return;
    }

    const editId = Number(dom.editingId.value);
    if (editId) {
      const idx = state.transactions.findIndex(function (tx) { return tx.id === editId; });
      if (idx !== -1) {
        state.transactions[idx] = Object.assign({ id: editId }, payload);
      }
    } else {
      state.transactions.unshift(Object.assign({ id: Date.now() }, payload));
    }

    persistState();
    resetForm();
    populatePeriodDropdown();
    renderAll();
  }

  function applyLanguage(lang) {
    state.lang = lang === 'kn' ? 'kn' : 'en';
    document.documentElement.lang = state.lang;

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });

    [dom.langEn, dom.langEnMob].forEach(function (b) {
      if (b) {
        b.classList.toggle('active', state.lang === 'en');
        b.setAttribute('aria-pressed', String(state.lang === 'en'));
      }
    });
    [dom.langKn, dom.langKnMob].forEach(function (b) {
      if (b) {
        b.classList.toggle('active', state.lang === 'kn');
        b.setAttribute('aria-pressed', String(state.lang === 'kn'));
      }
    });

    // Update filter option text
    if (dom.typeFilter && dom.typeFilter.options.length >= 3) {
      dom.typeFilter.options[0].textContent = t('all_types');
      dom.typeFilter.options[1].textContent = t('income_only');
      dom.typeFilter.options[2].textContent = t('expense_only');
    }

    populateFormCategories();
    populateFilterCategories();
    populatePeriodDropdown();
    renderAll();
  }

  function renderAll() {
    const summary = L.calculateMonthlySummary(state.transactions, state.selectedPeriod);
    const expenseBreakdown = L.calculateCategoryBreakdown(state.transactions, state.selectedPeriod, 'expense');
    const annualCashflow = L.calculateAnnualCashflow(state.transactions, CURRENT_YEAR, state.seasonalConfig);
    const seasonalPlan = L.calculateSeasonalPlan(annualCashflow, state.seasonalConfig);

    renderSummaryAndAlerts(summary, seasonalPlan);
    renderExpenseDonut(expenseBreakdown, summary.totalExpense);
    renderAnnualTrendChart(annualCashflow);
    renderSeasonalPlanner(annualCashflow, seasonalPlan);
    renderLedger();
  }

  function bindEvents() {
    dom.typeIncomeBtn.addEventListener('click', function () { setEntryType('income'); });
    dom.typeExpenseBtn.addEventListener('click', function () { setEntryType('expense'); });
    dom.entryForm.addEventListener('submit', handleFormSubmit);
    dom.cancelEditBtn.addEventListener('click', resetForm);

    dom.periodFilter.addEventListener('change', function () {
      state.selectedPeriod = dom.periodFilter.value;
      renderAll();
    });

    dom.searchInput.addEventListener('input', renderLedger);
    dom.typeFilter.addEventListener('change', renderLedger);
    dom.categoryFilter.addEventListener('change', renderLedger);

    dom.seasonTemplateSelect.addEventListener('change', function () {
      const tpl = L.SEASON_TEMPLATES[dom.seasonTemplateSelect.value];
      if (!tpl) return;
      state.seasonalConfig.templateId = tpl.id;
      state.seasonalConfig.peakMonths = tpl.peakMonths.slice();
      state.seasonalConfig.leanMonths = tpl.leanMonths.slice();
      state.seasonalConfig.monthlyBaselineExpense = tpl.monthlyBaselineExpense;
      persistState();
      renderAll();
    });

    dom.baselineExpenseInput.addEventListener('input', function () {
      const val = Number(dom.baselineExpenseInput.value);
      if (val > 0) {
        state.seasonalConfig.monthlyBaselineExpense = val;
        persistState();
        renderAll();
      }
    });

    dom.peakSaveSlider.addEventListener('input', function () {
      state.seasonalConfig.peakSaveRatePercent = Number(dom.peakSaveSlider.value);
      persistState();
      renderAll();
    });

    dom.incomeAdjustSlider.addEventListener('input', function () {
      state.seasonalConfig.incomeAdjustmentPercent = Number(dom.incomeAdjustSlider.value);
      persistState();
      renderAll();
    });

    dom.loadSampleBtn.addEventListener('click', function () {
      const sample = L.buildSampleDataset(CURRENT_YEAR);
      state.transactions = sample.transactions;
      state.seasonalConfig = sample.seasonalConfig;
      state.selectedPeriod = 'ALL';
      persistState();
      populatePeriodDropdown();
      renderAll();
    });

    dom.clearAllBtn.addEventListener('click', function () {
      const msg = state.lang === 'kn'
        ? 'ಎಲ್ಲಾ ದಾಖಲಾದ ಆದಾಯ ಮತ್ತು ಖರ್ಚುಗಳನ್ನು ಅಳಿಸಲು ಖಚಿತವೇ?'
        : 'Clear all recorded income and expense entries?';
      if (!window.confirm(msg)) return;
      state.transactions = [];
      resetForm();
      persistState();
      populatePeriodDropdown();
      renderAll();
    });

    dom.exportCsvBtn.addEventListener('click', function () {
      const csv = L.transactionsToCSV(state.transactions);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `sanchaya-smart-planner-${CURRENT_YEAR}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    });

    dom.printSummaryBtn.addEventListener('click', function () {
      window.print();
    });

    [dom.langEn, dom.langEnMob].forEach(function (b) {
      if (b) b.addEventListener('click', function () { applyLanguage('en'); });
    });
    [dom.langKn, dom.langKnMob].forEach(function (b) {
      if (b) b.addEventListener('click', function () { applyLanguage('kn'); });
    });

    if (dom.mobileMenuBtn && dom.mobileDrawer) {
      dom.mobileMenuBtn.addEventListener('click', function () {
        const isHidden = dom.mobileDrawer.classList.toggle('hidden');
        dom.mobileMenuBtn.setAttribute('aria-expanded', String(!isHidden));
      });
    }
  }

  function init() {
    loadInitialState();
    dom.entryDate.value = getTodayISO();
    setEntryType('income');
    populateFilterCategories();
    populatePeriodDropdown();
    bindEvents();
    const initialLang = (window.SanchayaShell && window.SanchayaShell.getLang()) || 'en';
    applyLanguage(initialLang);
    window.addEventListener('sanchaya:langchange', function (e) {
      applyLanguage(e.detail.lang);
    });
    window.addEventListener('sanchaya:online', function () {
      syncToServer();
    });
    hydrateFromServer();
  }

  init();
})();
