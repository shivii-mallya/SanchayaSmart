/**
 * Sanchaya Smart — Bilingual Bridge for What-if Emergency Simulator
 * Independent of the Seasonal Income & Expense Planner.
 * Syncs EN/KN labels with SanchayaShell and keeps `emergency_simulator.js` intact.
 */
(function () {
  'use strict';

  const SIM_I18N = {
    en: {
      eyebrow: 'Sanchaya Smart · Rural Financial Resilience',
      title: 'What-if Emergency Simulator',
      snapshot_heading: 'Household Financial Snapshot',
      scenario_heading: '1. Choose an Emergency Scenario',
      inputs_heading: '2. Household Finances & Scenario Details',
      visual_heading: 'Before vs. After Financial Breakdown',
      suggestions_heading: 'Actionable Budget Adjustments',
      history_heading: 'Saved Simulation History',
      btn_reset: 'Reset',
      plan_ahead: 'Plan ahead:',
      cross_note: 'Use the monthly target above inside Goal Savings Jar to build a dedicated emergency reserve.',
      btn_create_jar_goal: 'Create Emergency Goal in Savings Jar →'
    },
    kn: {
      eyebrow: 'ಸಂಚಯ ಸ್ಮಾರ್ಟ್ · ಗ್ರಾಮೀಣ ಆರ್ಥಿಕ ಸಿದ್ಧತೆ',
      title: 'ತುರ್ತು ಪರಿಸ್ಥಿತಿ ಸಿಮ್ಯುಲೇಟರ್',
      snapshot_heading: 'ಕುಟುಂಬದ ಆರ್ಥಿಕ ವಿವರ',
      scenario_heading: '1. ತುರ್ತು ಪರಿಸ್ಥಿತಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
      inputs_heading: '2. ಕುಟುಂಬದ ಆದಾಯ, ಖರ್ಚು ಮತ್ತು ವಿವರಗಳು',
      visual_heading: 'ಮೊದಲು ಮತ್ತು ನಂತರದ ಆರ್ಥಿಕ ಹೋಲಿಕೆ',
      suggestions_heading: 'ಬಜೆಟ್ ಸರಿಹೊಂದಿಸುವ ಸಲಹೆಗಳು',
      history_heading: 'ಉಳಿಸಿದ ಸಿಮ್ಯುಲೇಶನ್ ಇತಿಹಾಸ',
      btn_reset: 'ಮರುಹೊಂದಿಸಿ',
      plan_ahead: 'ಮುಂಚಿತವಾಗಿ ಯೋಜಿಸಿ:',
      cross_note: 'ಪ್ರತ್ಯೇಕ ತುರ್ತು ನಿಧಿಯನ್ನು ಕಟ್ಟಲು ಮೇಲಿನ ಮಾಸಿಕ ಗುರಿಯನ್ನು ಉಳಿತಾಯ ಜಾರ್‌ನಲ್ಲಿ ರಚಿಸಿ.',
      btn_create_jar_goal: 'ಉಳಿತಾಯ ಜಾರ್‌ನಲ್ಲಿ ತುರ್ತು ಗುರಿ ರಚಿಸಿ →'
    }
  };

  function applyLang(lang) {
    const d = SIM_I18N[lang] || SIM_I18N.en;
    document.querySelectorAll('[data-sim-i18n]').forEach(function (el) {
      const k = el.getAttribute('data-sim-i18n');
      if (d[k]) el.textContent = d[k];
    });
    const set = function (id, key) {
      const el = document.getElementById(id);
      if (el && d[key]) el.textContent = d[key];
    };
    set('scenario-heading', 'scenario_heading');
    set('inputs-heading', 'inputs_heading');
    set('visual-heading', 'visual_heading');
    set('suggestions-heading', 'suggestions_heading');
    set('history-heading', 'history_heading');
    set('btn-reset', 'btn_reset');
  }

  function updateJarLink() {
    const link = document.getElementById('link-send-to-jar');
    const netEl = document.getElementById('net-outcome-amount');
    if (!link || !netEl) return;
    const raw = (netEl.textContent || '').replace(/[^\d.-]/g, '');
    const val = Math.abs(Number(raw)) || 0;
    const target = val > 0 ? Math.round(val) : 15000;
    const labelEl = document.getElementById('sim_label');
    const name = (labelEl && labelEl.value.trim()) ? 'Buffer: ' + labelEl.value.trim() : 'Emergency Safety Net';
    link.href = '/savings-jar/index.html?name=' + encodeURIComponent(name) + '&target=' + encodeURIComponent(String(target));
  }

  document.addEventListener('DOMContentLoaded', function () {
    const netEl = document.getElementById('net-outcome-amount');
    if (netEl && window.MutationObserver) {
      const obs = new MutationObserver(updateJarLink);
      obs.observe(netEl, { childList: true, characterData: true, subtree: true });
    }
    updateJarLink();

    const lang = (window.SanchayaShell && window.SanchayaShell.getLang()) || 'en';
    applyLang(lang);
    window.addEventListener('sanchaya:langchange', function (e) {
      applyLang(e.detail.lang);
    });
  });
})();
