/**
 * Sanchaya Smart — Member 4 UI Controller (HTML/CSS/Vanilla JS)
 */
(function () {
  'use strict';

  const Sim = window.SanchayaSimulator;
  const Charts = window.SanchayaCharts;

  const STORAGE_HISTORY_KEY = 'sanchaya_member4_history_v1';
  const API_BASE = window.location.protocol === 'file:' ? 'http://localhost:5001/api' : '/api';

  const state = {
    apiConnected: false,
    appliedAdjustmentIds: [],
    latestResult: null,
    history: [],
    activeProfileId: 'smallholder-farm',
    activePresetId: 'kharif-crop-failure',
  };

  const el = (id) => document.getElementById(id);

  function readFinancialInputs() {
    return {
      liquidSavings: Number(el('liquidSavings').value) || 0,
      goalJarSavings: Number(el('goalJarSavings').value) || 0,
      includeGoalJar: el('includeGoalJar').checked,
      monthlyRegularIncome: Number(el('monthlyRegularIncome').value) || 0,
      annualSeasonalIncome: Number(el('annualSeasonalIncome').value) || 0,
      monthlyEssentialExpenses: Number(el('monthlyEssentialExpenses').value) || 0,
      monthlyDiscretionaryExpenses: Number(el('monthlyDiscretionaryExpenses').value) || 0,
      monthlyGoalContribution: Number(el('monthlyGoalContribution').value) || 0,
    };
  }

  function writeFinancialInputs(fin) {
    el('liquidSavings').value = fin.liquidSavings;
    el('goalJarSavings').value = fin.goalJarSavings;
    el('includeGoalJar').checked = Boolean(fin.includeGoalJar);
    el('monthlyRegularIncome').value = fin.monthlyRegularIncome;
    el('annualSeasonalIncome').value = fin.annualSeasonalIncome;
    el('monthlyEssentialExpenses').value = fin.monthlyEssentialExpenses;
    el('monthlyDiscretionaryExpenses').value = fin.monthlyDiscretionaryExpenses;
    el('monthlyGoalContribution').value = fin.monthlyGoalContribution;
  }

  function readScenarioInputs() {
    return {
      horizonMonths: Number(el('horizonMonths').value) || 6,
      cropFailure: {
        enabled: el('cropEnabled').checked,
        incomeLossPercent: Number(el('cropLossPct').value) || 0,
        affectedMonths: Number(el('cropMonths').value) || 0,
        recoveryCost: Number(el('cropRecoveryCost').value) || 0,
        insuranceCoverage: Number(el('cropInsurance').value) || 0,
      },
      medicalEmergency: {
        enabled: el('medEnabled').checked,
        treatmentCost: Number(el('medCost').value) || 0,
        insuranceCoverage: Number(el('medInsurance').value) || 0,
        monthlyFollowUpCost: Number(el('medFollowUp').value) || 0,
        recoveryMonths: Number(el('medMonths').value) || 0,
        incomeReductionPercent: Number(el('medIncomeDrop').value) || 0,
      },
      unexpectedExpense: {
        enabled: el('unexpEnabled').checked,
        label: el('unexpLabel').value.trim() || 'Unexpected Expense',
        oneTimeCost: Number(el('unexpOneTime').value) || 0,
        recurringExtraMonthly: Number(el('unexpRecurring').value) || 0,
        durationMonths: Number(el('unexpMonths').value) || 0,
      },
    };
  }

  function writeScenarioInputs(params) {
    el('horizonMonths').value = params.horizonMonths || 6;

    const cf = params.cropFailure || {};
    el('cropEnabled').checked = Boolean(cf.enabled);
    el('cropLossPct').value = cf.incomeLossPercent ?? 0;
    el('cropMonths').value = cf.affectedMonths ?? 0;
    el('cropRecoveryCost').value = cf.recoveryCost ?? 0;
    el('cropInsurance').value = cf.insuranceCoverage ?? 0;

    const med = params.medicalEmergency || {};
    el('medEnabled').checked = Boolean(med.enabled);
    el('medCost').value = med.treatmentCost ?? 0;
    el('medInsurance').value = med.insuranceCoverage ?? 0;
    el('medFollowUp').value = med.monthlyFollowUpCost ?? 0;
    el('medMonths').value = med.recoveryMonths ?? 0;
    el('medIncomeDrop').value = med.incomeReductionPercent ?? 0;

    const unexp = params.unexpectedExpense || {};
    el('unexpEnabled').checked = Boolean(unexp.enabled);
    el('unexpLabel').value = unexp.label || '';
    el('unexpOneTime').value = unexp.oneTimeCost ?? 0;
    el('unexpRecurring').value = unexp.recurringExtraMonthly ?? 0;
    el('unexpMonths').value = unexp.durationMonths ?? 0;

    syncScenarioSectionVisibility();
  }

  function syncScenarioSectionVisibility() {
    [
      ['cropEnabled', 'cropSection', 'cropFields'],
      ['medEnabled', 'medSection', 'medFields'],
      ['unexpEnabled', 'unexpSection', 'unexpFields'],
    ].forEach(([chkId, secId, fieldsId]) => {
      const checked = el(chkId).checked;
      el(secId).classList.toggle('active', checked);
      el(fieldsId).classList.toggle('hidden', !checked);
    });
  }

  async function checkBackendHealth() {
    try {
      const res = await fetch(`${API_BASE}/health`, { method: 'GET' });
      state.apiConnected = res.ok;
    } catch {
      state.apiConnected = false;
    }
    const badge = el('modeBadge');
    if (state.apiConnected) {
      badge.className = 'pill pill-green';
      badge.textContent = 'Connected: Backend API + Local UI';
    } else {
      badge.className = 'pill pill-blue';
      badge.textContent = 'Standalone Browser Mode (Offline Engine + localStorage)';
    }
  }

  async function executeSimulation() {
    const payload = {
      financials: readFinancialInputs(),
      scenario: readScenarioInputs(),
      appliedAdjustmentIds: state.appliedAdjustmentIds,
    };

    let result;
    if (state.apiConnected) {
      try {
        const res = await fetch(`${API_BASE}/simulator/run`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          result = await res.json();
        }
      } catch {
        // Fallback to client-side engine below
      }
    }

    if (!result) {
      result = Sim.runSimulation(payload);
    }

    state.latestResult = result;
    renderSimulationResults(result);
    renderScenarioComparison(payload.financials);
  }

  function renderSimulationResults(res) {
    const s = res.summary;

    el('kpiShortfall').textContent = Sim.formatINR(s.peakShortfall);
    el('kpiShortfall').className = `kpi-value ${s.peakShortfall > 0 ? 'text-danger' : 'text-success'}`;
    el('kpiShortfallNote').textContent = s.shortfallReducedBy > 0
      ? `Reduced by ${Sim.formatINR(s.shortfallReducedBy)} (from ${Sim.formatINR(s.unadjustedPeakShortfall)})`
      : s.peakShortfall > 0
        ? `Shortfall begins in Month ${s.firstShortfallMonth}`
        : 'Savings cover full crisis without deficit';

    el('kpiRunway').textContent = s.savingsSufficient
      ? `${res.scenario.horizonMonths}+ mos`
      : `${s.runwayMonths} mos`;
    el('kpiRunwayNote').textContent = `Starting buffer: ${Sim.formatINR(s.startingSavings)}`;

    el('kpiImpact').textContent = Sim.formatINR(s.totalFinancialImpact);
    el('kpiImpactNote').textContent = `Income lost: ${Sim.formatINR(s.totalIncomeLost)} · Extra costs: ${Sim.formatINR(s.totalEmergencyCost)}`;

    const riskBadgeMap = {
      LOW: 'pill-green',
      MODERATE: 'pill-amber',
      HIGH: 'pill-amber',
      CRITICAL: 'pill-red',
    };
    el('kpiRisk').innerHTML = `<span class="pill ${riskBadgeMap[s.riskLevel] || 'pill-blue'}">${s.riskLevel} RISK</span>`;
    el('kpiRecoveryNote').textContent = s.recoveryMonths === 0
      ? 'No savings deficit to rebuild'
      : s.recoveryMonths === null
        ? 'Negative monthly surplus — cuts needed to recover'
        : `~${s.recoveryMonths} months post-crisis to rebuild buffer`;

    Charts.renderCashflowProjectionChart(el('cashflowChart'), res.timeline, res.adjustedTimeline);
    Charts.renderShortfallBreakdownChart(el('breakdownChart'), s);

    renderAdjustmentsList(res.adjustments, res.appliedAdjustmentIds);

    const activeTimeline = res.adjustedTimeline || res.timeline;
    el('timelineTableBody').innerHTML = activeTimeline
      .map((row) => `
        <tr>
          <td><strong>${row.label}</strong></td>
          <td class="num">${Sim.formatINR(row.shockedIncome)}</td>
          <td class="num">${Sim.formatINR(row.shockedExpenses)}</td>
          <td class="num">${Sim.formatINR(row.emergencyCost)}</td>
          <td class="num ${row.monthlyNetCashflow < 0 ? 'text-danger' : 'text-success'}">${Sim.formatINR(row.monthlyNetCashflow)}</td>
          <td class="num ${row.shockedClosingSavings < 0 ? 'text-danger' : ''}">${Sim.formatINR(row.shockedClosingSavings)}</td>
          <td class="num ${row.cumulativeShortfall > 0 ? 'text-danger' : ''}">${Sim.formatINR(row.cumulativeShortfall)}</td>
        </tr>
      `)
      .join('');
  }

  function renderAdjustmentsList(adjustments, appliedIds) {
    const container = el('adjustmentsList');
    if (!adjustments.length) {
      container.innerHTML = '<p class="card-subtitle">No adjustments required for this scenario.</p>';
      return;
    }

    container.innerHTML = adjustments
      .map((adj) => {
        const isSelected = appliedIds.includes(adj.id);
        const priorityClass = adj.priority === 'CRITICAL'
          ? 'pill-red'
          : adj.priority === 'HIGH'
            ? 'pill-amber'
            : 'pill-blue';

        const impactText = adj.monthlySavings > 0
          ? `+${Sim.formatINR(adj.monthlySavings)}/mo (${Sim.formatINR(adj.horizonImpact)} total)`
          : adj.extraBufferInjection > 0
            ? `+${Sim.formatINR(adj.extraBufferInjection)} buffer`
            : 'Advisory';

        return `
          <label class="adjustment-item ${isSelected ? 'selected' : ''}">
            ${adj.informationalOnly
              ? '<span style="margin-top:3px;">💡</span>'
              : `<input type="checkbox" data-adj-id="${adj.id}" ${isSelected ? 'checked' : ''} />`
            }
            <div class="adjustment-body">
              <div class="adjustment-top">
                <span class="adjustment-title">${adj.title}</span>
                <div style="display:flex;gap:6px;align-items:center;">
                  <span class="pill ${priorityClass}">${adj.priority}</span>
                  <span class="pill pill-green">${impactText}</span>
                </div>
              </div>
              <p class="adjustment-desc">${adj.description}</p>
            </div>
          </label>
        `;
      })
      .join('');

    container.querySelectorAll('input[data-adj-id]').forEach((checkbox) => {
      checkbox.addEventListener('change', (e) => {
        const id = e.target.getAttribute('data-adj-id');
        if (e.target.checked) {
          if (!state.appliedAdjustmentIds.includes(id)) state.appliedAdjustmentIds.push(id);
        } else {
          state.appliedAdjustmentIds = state.appliedAdjustmentIds.filter((x) => x !== id);
        }
        executeSimulation();
      });
    });
  }

  function renderScenarioComparison(financials) {
    const comparisons = Sim.compareScenarios(financials, Sim.EMERGENCY_PRESETS);
    el('comparisonTableBody').innerHTML = comparisons
      .map((c) => `
        <tr>
          <td><strong>${c.title}</strong></td>
          <td class="num">${Sim.formatINR(c.summary.totalIncomeLost)}</td>
          <td class="num">${Sim.formatINR(c.summary.totalEmergencyCost)}</td>
          <td class="num ${c.summary.peakShortfall > 0 ? 'text-danger' : 'text-success'}">${Sim.formatINR(c.summary.peakShortfall)}</td>
          <td class="num">${c.summary.savingsSufficient ? '6+ mos' : `${c.summary.runwayMonths} mos`}</td>
          <td><span class="pill ${c.summary.riskLevel === 'CRITICAL' ? 'pill-red' : c.summary.riskLevel === 'LOW' ? 'pill-green' : 'pill-amber'}">${c.summary.riskLevel}</span></td>
        </tr>
      `)
      .join('');
  }

  async function loadHistory() {
    if (state.apiConnected) {
      try {
        const res = await fetch(`${API_BASE}/simulator/history`);
        if (res.ok) {
          const data = await res.json();
          state.history = data.history || [];
          renderHistory();
          return;
        }
      } catch {
        // Fallback to localStorage
      }
    }
    try {
      state.history = JSON.parse(localStorage.getItem(STORAGE_HISTORY_KEY) || '[]');
    } catch {
      state.history = [];
    }
    renderHistory();
  }

  async function saveCurrentSimulation() {
    const label = el('saveLabel').value.trim() || 'Emergency Simulation';
    const payload = {
      label,
      financials: readFinancialInputs(),
      scenario: readScenarioInputs(),
      appliedAdjustmentIds: state.appliedAdjustmentIds,
    };

    if (state.apiConnected) {
      try {
        const res = await fetch(`${API_BASE}/simulator/history`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          el('saveLabel').value = '';
          await loadHistory();
          return;
        }
      } catch {
        // Fallback to localStorage
      }
    }

    const sim = Sim.runSimulation(payload);
    const entry = {
      id: `local-${Date.now()}`,
      createdAt: new Date().toISOString(),
      label,
      financials: sim.financials,
      scenario: sim.scenario,
      appliedAdjustmentIds: sim.appliedAdjustmentIds,
      summary: sim.summary,
    };
    state.history = [entry, ...state.history].slice(0, 20);
    localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(state.history));
    el('saveLabel').value = '';
    renderHistory();
  }

  async function deleteHistoryItem(id) {
    if (state.apiConnected && !String(id).startsWith('local-')) {
      try {
        await fetch(`${API_BASE}/simulator/history/${id}`, { method: 'DELETE' });
        await loadHistory();
        return;
      } catch {
        // Fallback below
      }
    }
    state.history = state.history.filter((h) => h.id !== id);
    localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(state.history));
    renderHistory();
  }

  function renderHistory() {
    const body = el('historyTableBody');
    if (!state.history.length) {
      body.innerHTML = '<tr><td colspan="6" style="color:var(--muted);">No saved simulation runs yet.</td></tr>';
      return;
    }

    body.innerHTML = state.history
      .map((item) => {
        const dt = new Date(item.createdAt).toLocaleString();
        return `
          <tr>
            <td><strong>${item.label}</strong><br><span style="font-size:0.75rem;color:var(--muted);">${dt}</span></td>
            <td class="num">${Sim.formatINR(item.summary.startingSavings)}</td>
            <td class="num">${Sim.formatINR(item.summary.totalFinancialImpact)}</td>
            <td class="num ${item.summary.peakShortfall > 0 ? 'text-danger' : 'text-success'}">${Sim.formatINR(item.summary.peakShortfall)}</td>
            <td><span class="pill ${item.summary.riskLevel === 'CRITICAL' ? 'pill-red' : item.summary.riskLevel === 'LOW' ? 'pill-green' : 'pill-amber'}">${item.summary.riskLevel}</span></td>
            <td class="num">
              <button class="btn btn-chip" data-load-id="${item.id}">Load</button>
              <button class="btn btn-danger-ghost" data-del-id="${item.id}">Delete</button>
            </td>
          </tr>
        `;
      })
      .join('');

    body.querySelectorAll('[data-load-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = state.history.find((h) => h.id === btn.getAttribute('data-load-id'));
        if (!item) return;
        writeFinancialInputs(item.financials);
        writeScenarioInputs(item.scenario);
        state.appliedAdjustmentIds = [...(item.appliedAdjustmentIds || [])];
        executeSimulation();
      });
    });

    body.querySelectorAll('[data-del-id]').forEach((btn) => {
      btn.addEventListener('click', () => deleteHistoryItem(btn.getAttribute('data-del-id')));
    });
  }

  function renderProfileAndPresetChips() {
    const profContainer = el('profileChips');
    profContainer.innerHTML = Sim.HOUSEHOLD_PROFILES.map((p) => `
      <button type="button" class="btn btn-chip ${p.id === state.activeProfileId ? 'active' : ''}" data-profile-id="${p.id}">
        ${p.name}
      </button>
    `).join('');

    profContainer.querySelectorAll('[data-profile-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-profile-id');
        const profile = Sim.HOUSEHOLD_PROFILES.find((p) => p.id === id);
        if (!profile) return;
        state.activeProfileId = id;
        state.appliedAdjustmentIds = [];
        writeFinancialInputs(profile.financials);
        renderProfileAndPresetChips();
        executeSimulation();
      });
    });

    const presetContainer = el('presetChips');
    presetContainer.innerHTML = Sim.EMERGENCY_PRESETS.map((p) => `
      <button type="button" class="btn btn-chip ${p.id === state.activePresetId ? 'active' : ''}" data-preset-id="${p.id}" title="${p.summary}">
        ${p.title}
      </button>
    `).join('');

    presetContainer.querySelectorAll('[data-preset-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-preset-id');
        const preset = Sim.EMERGENCY_PRESETS.find((p) => p.id === id);
        if (!preset) return;
        state.activePresetId = id;
        state.appliedAdjustmentIds = [];
        writeScenarioInputs(preset.params);
        renderProfileAndPresetChips();
        executeSimulation();
      });
    });
  }

  function bindInputEvents() {
    const inputIds = [
      'liquidSavings', 'goalJarSavings', 'includeGoalJar',
      'monthlyRegularIncome', 'annualSeasonalIncome',
      'monthlyEssentialExpenses', 'monthlyDiscretionaryExpenses', 'monthlyGoalContribution',
      'horizonMonths',
      'cropEnabled', 'cropLossPct', 'cropMonths', 'cropRecoveryCost', 'cropInsurance',
      'medEnabled', 'medCost', 'medInsurance', 'medFollowUp', 'medMonths', 'medIncomeDrop',
      'unexpEnabled', 'unexpLabel', 'unexpOneTime', 'unexpRecurring', 'unexpMonths',
    ];

    inputIds.forEach((id) => {
      el(id).addEventListener('input', () => {
        syncScenarioSectionVisibility();
        executeSimulation();
      });
      el(id).addEventListener('change', () => {
        syncScenarioSectionVisibility();
        executeSimulation();
      });
    });

    el('btnRunSim').addEventListener('click', executeSimulation);
    el('btnSaveSim').addEventListener('click', saveCurrentSimulation);
  }

  async function init() {
    renderProfileAndPresetChips();
    writeFinancialInputs(Sim.HOUSEHOLD_PROFILES[0].financials);
    writeScenarioInputs(Sim.EMERGENCY_PRESETS[0].params);
    bindInputEvents();

    await checkBackendHealth();
    await executeSimulation();
    await loadHistory();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
