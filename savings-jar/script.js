/* ============================================================================
 * Goal Savings Jar — Bilingual (EN/KN), Offline-First with SQLite Sync
 * Preserves existing localStorage keys ("goals", "history") for seamless upgrade.
 * ============================================================================ */

(function () {
  'use strict';

  const GOALS_KEY = 'goals';
  const HISTORY_KEY = 'history';
  const QUEUE_KEY = 'sanchaya_savings_sync_queue_v1';
  const API_BASE = '/api/savings';

  const I18N = {
    en: {
      title: 'My Goal Savings Jar',
      subtitle: 'Save little by little, achieve big dreams! Your goals survive refreshes and work offline.',
      sync_live: 'Synced with Database',
      sync_local: 'Saved Locally (Offline-Ready)',
      sync_pending: 'Offline — Changes Queued',
      total_savings: 'Total Savings',
      total_goals: 'Total Goals',
      completed_goals: 'Completed Goals',
      create_heading: 'Create a Savings Goal',
      add_heading: 'Add Savings Contribution',
      lbl_goal_name: 'Goal Name',
      ph_goal_name: 'e.g., Emergency Fund or School Fees',
      lbl_target: 'Target Amount (₹)',
      ph_target: 'e.g., 10000',
      lbl_date: 'Target Date',
      btn_create_goal: 'Create Goal',
      lbl_select_goal: 'Select Savings Goal',
      opt_select_goal: 'Select a savings goal',
      lbl_amount: 'Amount to Save (₹)',
      ph_amount: 'e.g., 500',
      btn_add_money: 'Add Money',
      my_goals_heading: 'My Savings Goals',
      history_heading: 'Contribution History',
      no_goals: 'No savings goals yet. Create your first goal above!',
      no_history: 'No contributions recorded yet.',
      target: 'Target',
      saved: 'Saved',
      remaining: 'Remaining',
      due: 'Target Date',
      completed_badge: 'Completed',
      pct_suffix: '% completed',
      btn_edit: 'Edit',
      btn_delete: 'Delete',
      btn_cancel: 'Cancel',
      btn_save: 'Save Changes',
      edit_modal_title: 'Edit Savings Goal',
      err_goal_fields: 'Please enter a goal name, a positive target amount, and a valid target date.',
      err_contrib: 'Please select a savings goal and enter a positive amount.',
      msg_goal_created: 'Savings goal created!',
      msg_contrib_added: 'Contribution added to your savings jar!',
      msg_goal_updated: 'Goal updated successfully.',
      msg_goal_deleted: 'Goal deleted.',
      confirm_delete: 'Delete this savings goal and its progress?'
    },
    kn: {
      title: 'ನನ್ನ ಗುರಿ ಉಳಿತಾಯ ಜಾರ್',
      subtitle: 'ಸ್ವಲ್ಪ ಸ್ವಲ್ಪ ಉಳಿಸಿ, ದೊಡ್ಡ ಕನಸುಗಳನ್ನು ನನಸಾಗಿಸಿ! ಆಫ್‌ಲೈನ್‌ನಲ್ಲೂ ನಿಮ್ಮ ಉಳಿತಾಯ ಸುರಕ್ಷಿತವಾಗಿರುತ್ತದೆ.',
      sync_live: 'ಡೇಟಾಬೇಸ್‌ನೊಂದಿಗೆ ಸಿಂಕ್ ಆಗಿದೆ',
      sync_local: 'ಫೋನ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ (ಆಫ್‌ಲೈನ್ ಸಿದ್ಧ)',
      sync_pending: 'ಆಫ್‌ಲೈನ್ — ಬದಲಾವಣೆಗಳು ಕ್ಯೂನಲ್ಲಿವೆ',
      total_savings: 'ಒಟ್ಟು ಉಳಿತಾಯ',
      total_goals: 'ಒಟ್ಟು ಗುರಿಗಳು',
      completed_goals: 'ಪೂರ್ಣಗೊಂಡ ಗುರಿಗಳು',
      create_heading: 'ಉಳಿತಾಯ ಗುರಿಯನ್ನು ರಚಿಸಿ',
      add_heading: 'ಉಳಿತಾಯ ಹಣವನ್ನು ಸೇರಿಸಿ',
      lbl_goal_name: 'ಗುರಿಯ ಹೆಸರು',
      ph_goal_name: 'ಉದಾ: ತುರ್ತು ನಿಧಿ ಅಥವಾ ಶಾಲಾ ಶುಲ್ಕ',
      lbl_target: 'ಗುರಿ ಮೊತ್ತ (₹)',
      ph_target: 'ಉದಾ: 10000',
      lbl_date: 'ಗುರಿ ದಿನಾಂಕ',
      btn_create_goal: 'ಗುರಿ ರಚಿಸಿ',
      lbl_select_goal: 'ಉಳಿತಾಯ ಗುರಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
      opt_select_goal: 'ಒಂದು ಗುರಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
      lbl_amount: 'ಉಳಿಸುವ ಮೊತ್ತ (₹)',
      ph_amount: 'ಉದಾ: 500',
      btn_add_money: 'ಹಣ ಸೇರಿಸಿ',
      my_goals_heading: 'ನನ್ನ ಉಳಿತಾಯ ಗುರಿಗಳು',
      history_heading: 'ಉಳಿತಾಯ ದಾಖಲೆ ಇತಿಹಾಸ',
      no_goals: 'ಇನ್ನೂ ಯಾವುದೇ ಉಳಿತಾಯ ಗುರಿಗಳಿಲ್ಲ. ಮೇಲೆ ನಿಮ್ಮ ಮೊದಲ ಗುರಿಯನ್ನು ರಚಿಸಿ!',
      no_history: 'ಇನ್ನೂ ಯಾವುದೇ ಉಳಿತಾಯ ದಾಖಲೆಗಳಿಲ್ಲ.',
      target: 'ಗುರಿ',
      saved: 'ಉಳಿಸಿದ ಹಣ',
      remaining: 'ಬಾಕಿ',
      due: 'ಗುರಿ ದಿನಾಂಕ',
      completed_badge: 'ಪೂರ್ಣಗೊಂಡಿದೆ',
      pct_suffix: '% ಪೂರ್ಣವಾಗಿದೆ',
      btn_edit: 'ತಿದ್ದು',
      btn_delete: 'ಅಳಿಸು',
      btn_cancel: 'ರದ್ದುಮಾಡಿ',
      btn_save: 'ಬದಲಾವಣೆ ಉಳಿಸಿ',
      edit_modal_title: 'ಉಳಿತಾಯ ಗುರಿಯನ್ನು ತಿದ್ದುಪಡಿ ಮಾಡಿ',
      err_goal_fields: 'ದಯವಿಟ್ಟು ಗುರಿಯ ಹೆಸರು, ಧನಾತ್ಮಕ ಮೊತ್ತ ಮತ್ತು ಸರಿಯಾದ ದಿನಾಂಕವನ್ನು ನಮೂದಿಸಿ.',
      err_contrib: 'ದಯವಿಟ್ಟು ಗುರಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ಧನಾತ್ಮಕ ಮೊತ್ತವನ್ನು ನಮೂದಿಸಿ.',
      msg_goal_created: 'ಉಳಿತಾಯ ಗುರಿಯನ್ನು ರಚಿಸಲಾಗಿದೆ!',
      msg_contrib_added: 'ನಿಮ್ಮ ಉಳಿತಾಯ ಜಾರ್‌ಗೆ ಹಣ ಸೇರಿಸಲಾಗಿದೆ!',
      msg_goal_updated: 'ಗುರಿಯನ್ನು ನವೀಕರಿಸಲಾಗಿದೆ.',
      msg_goal_deleted: 'ಗುರಿಯನ್ನು ಅಳಿಸಲಾಗಿದೆ.',
      confirm_delete: 'ಈ ಉಳಿತಾಯ ಗುರಿಯನ್ನು ಅಳಿಸಲು ಖಚಿತವೇ?'
    }
  };

  let goals = [];
  let history = [];
  let syncQueue = [];
  let serverAvailable = false;
  let feedbackTimer = null;

  function getLang() {
    return (window.SanchayaShell && window.SanchayaShell.getLang()) || 'en';
  }

  function t(key) {
    const lang = getLang();
    return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmt(n) {
    return '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
  }

  function loadLocal() {
    try { goals = JSON.parse(localStorage.getItem(GOALS_KEY) || '[]') || []; } catch (e) { goals = []; }
    try { history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]') || []; } catch (e) { history = []; }
    try { syncQueue = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]') || []; } catch (e) { syncQueue = []; }
    // Normalize any legacy records
    goals = goals.map(function (g) {
      return {
        id: Number(g.id || g.goal_id || Date.now()),
        name: String(g.name || g.goal_name || 'Savings Goal'),
        target: Number(g.target || g.target_amount || 0),
        saved: Number(g.saved || 0),
        date: String(g.date || g.target_date || '')
      };
    });
  }

  function saveLocal() {
    try {
      localStorage.setItem(GOALS_KEY, JSON.stringify(goals));
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
      localStorage.setItem(QUEUE_KEY, JSON.stringify(syncQueue));
    } catch (e) {}
  }

  function updateSyncBadge() {
    const pill = document.getElementById('sync-status-pill');
    if (!pill) return;
    if (syncQueue.length > 0 && !serverAvailable) {
      pill.textContent = t('sync_pending') + ' (' + syncQueue.length + ')';
    } else if (serverAvailable) {
      pill.textContent = t('sync_live');
    } else {
      pill.textContent = t('sync_local');
    }
  }

  function showFeedback(message, isError) {
    const el = document.getElementById('jar-feedback');
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('is-error', Boolean(isError));
    el.classList.remove('hidden');
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(function () {
      el.classList.add('hidden');
    }, 3600);
  }

  async function apiRequest(path, options) {
    if (navigator.onLine === false || window.location.protocol === 'file:') {
      throw new Error('OFFLINE');
    }
    const res = await fetch(API_BASE + path, Object.assign({
      headers: { 'Content-Type': 'application/json' }
    }, options || {}));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  async function flushQueue() {
    if (!syncQueue.length) return;
    const remaining = [];
    for (const op of syncQueue) {
      try {
        if (op.type === 'create') {
          await apiRequest('/goals', {
            method: 'POST',
            body: JSON.stringify({
              id: op.goal.id,
              goal_name: op.goal.name,
              target_amount: op.goal.target,
              target_date: op.goal.date,
              saved: op.goal.saved || 0
            })
          });
        } else if (op.type === 'contrib') {
          await apiRequest('/goals/' + op.goalId + '/contributions', {
            method: 'POST',
            body: JSON.stringify({
              amount: op.amount,
              contribution_date: op.date
            })
          });
        } else if (op.type === 'update') {
          await apiRequest('/goals/' + op.goal.id, {
            method: 'PUT',
            body: JSON.stringify({
              goal_name: op.goal.name,
              target_amount: op.goal.target,
              target_date: op.goal.date
            })
          });
        } else if (op.type === 'delete') {
          await apiRequest('/goals/' + op.goalId, { method: 'DELETE' });
        }
      } catch (e) {
        remaining.push(op);
      }
    }
    syncQueue = remaining;
    saveLocal();
  }

  async function syncWithServer() {
    try {
      await flushQueue();
      const data = await apiRequest('/goals', { method: 'GET' });
      serverAvailable = data && data.storage === 'sqlite';
      if (serverAvailable) {
        if (data.goals.length === 0 && goals.length > 0) {
          // One-time migration: push existing localStorage goals into SQLite
          for (const g of goals) {
            await apiRequest('/goals', {
              method: 'POST',
              body: JSON.stringify({
                id: g.id,
                goal_name: g.name,
                target_amount: g.target,
                target_date: g.date,
                saved: g.saved || 0
              })
            }).catch(function () {});
          }
          const refreshed = await apiRequest('/goals', { method: 'GET' });
          goals = refreshed.goals || goals;
          history = refreshed.history || history;
        } else {
          goals = data.goals || [];
          history = data.history || [];
        }
        saveLocal();
        renderAll();
      }
    } catch (e) {
      serverAvailable = false;
    }
    updateSyncBadge();
  }

  function updateJarVisual(totalSaved, totalTarget) {
    const pct = totalTarget > 0 ? Math.min(100, (totalSaved / totalTarget) * 100) : 0;
    const maxHeight = 118;
    const fillHeight = (pct / 100) * maxHeight;
    const fillRect = document.getElementById('jar-fill-rect');
    const pctText = document.getElementById('jar-pct-text');
    if (fillRect) {
      fillRect.setAttribute('y', String(145 - fillHeight));
      fillRect.setAttribute('height', String(fillHeight));
    }
    if (pctText) {
      pctText.textContent = Math.round(pct) + '%';
      pctText.setAttribute('fill', pct > 52 ? '#FFFFFF' : '#173A32');
    }
  }

  function renderAll() {
    const list = document.getElementById('goalsList');
    const select = document.getElementById('goalSelect');
    const prevSelected = select.value;

    list.innerHTML = '';
    select.innerHTML = '<option value="">' + escapeHtml(t('opt_select_goal')) + '</option>';

    let totalSaved = 0;
    let totalTarget = 0;
    let completed = 0;

    if (goals.length === 0) {
      list.innerHTML = '<p class="empty-state">' + escapeHtml(t('no_goals')) + '</p>';
    }

    goals.forEach(function (goal) {
      totalSaved += goal.saved;
      totalTarget += goal.target;
      const isDone = goal.saved >= goal.target && goal.target > 0;
      if (isDone) completed++;

      const progress = goal.target > 0 ? Math.min((goal.saved / goal.target) * 100, 100) : 0;
      const remaining = Math.max(goal.target - goal.saved, 0);

      const card = document.createElement('article');
      card.className = 'goal-card' + (isDone ? ' is-complete' : '');
      card.innerHTML =
        '<div class="goal-head">' +
          '<h3>' + escapeHtml(goal.name) + '</h3>' +
          (isDone ? '<span class="goal-badge">' + escapeHtml(t('completed_badge')) + '</span>' : '') +
        '</div>' +
        '<div class="goal-meta">' +
          '<span>' + escapeHtml(t('target')) + ': <strong>' + fmt(goal.target) + '</strong></span>' +
          '<span>' + escapeHtml(t('saved')) + ': <strong>' + fmt(goal.saved) + '</strong></span>' +
          '<span>' + escapeHtml(t('remaining')) + ': <strong>' + fmt(remaining) + '</strong></span>' +
          '<span>' + escapeHtml(t('due')) + ': <strong>' + escapeHtml(goal.date) + '</strong></span>' +
        '</div>' +
        '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(progress) + '">' +
          '<div class="progress-bar" style="width:' + progress.toFixed(1) + '%"></div>' +
        '</div>' +
        '<p class="goal-pct">' + progress.toFixed(1) + escapeHtml(t('pct_suffix')) + '</p>' +
        '<div class="goal-actions">' +
          '<button type="button" class="jar-btn jar-btn-secondary jar-btn-sm" data-edit="' + goal.id + '">' + escapeHtml(t('btn_edit')) + '</button>' +
          '<button type="button" class="jar-btn jar-btn-danger jar-btn-sm" data-delete="' + goal.id + '">' + escapeHtml(t('btn_delete')) + '</button>' +
        '</div>';

      card.querySelector('[data-edit]').addEventListener('click', function () {
        openEditModal(goal);
      });
      card.querySelector('[data-delete]').addEventListener('click', function () {
        deleteGoal(goal.id);
      });

      list.appendChild(card);

      const opt = document.createElement('option');
      opt.value = String(goal.id);
      opt.textContent = goal.name;
      select.appendChild(opt);
    });

    if (prevSelected && goals.some(function (g) { return String(g.id) === prevSelected; })) {
      select.value = prevSelected;
    }

    document.getElementById('total').textContent = fmt(totalSaved);
    document.getElementById('goalCount').textContent = String(goals.length);
    document.getElementById('completedGoals').textContent = String(completed);
    updateJarVisual(totalSaved, totalTarget);

    renderHistory();
    updateSyncBadge();
  }

  function renderHistory() {
    const historyList = document.getElementById('history');
    historyList.innerHTML = '';

    if (history.length === 0) {
      historyList.innerHTML = '<p class="empty-state">' + escapeHtml(t('no_history')) + '</p>';
      return;
    }

    history.slice(0, 30).forEach(function (item) {
      const row = document.createElement('div');
      row.className = 'history-item';
      row.innerHTML =
        '<div><span>' + escapeHtml(item.name || item.goal_name || '') + '</span><small>' + escapeHtml(item.date || item.contribution_date || '') + '</small></div>' +
        '<strong>+' + fmt(item.amount) + '</strong>';
      historyList.appendChild(row);
    });
  }

  async function handleCreateGoal(e) {
    e.preventDefault();
    const name = document.getElementById('goalName').value.trim();
    const target = Number(document.getElementById('goal').value);
    const date = document.getElementById('goalDate').value;

    if (!name || !Number.isFinite(target) || target <= 0 || !date) {
      showFeedback(t('err_goal_fields'), true);
      return;
    }

    const newGoal = { id: Date.now(), name: name, target: target, saved: 0, date: date };
    goals.unshift(newGoal);
    saveLocal();
    renderAll();

    document.getElementById('goalName').value = '';
    document.getElementById('goal').value = '';
    showFeedback(t('msg_goal_created'), false);

    try {
      await apiRequest('/goals', {
        method: 'POST',
        body: JSON.stringify({
          id: newGoal.id,
          goal_name: newGoal.name,
          target_amount: newGoal.target,
          target_date: newGoal.date,
          saved: 0
        })
      });
      serverAvailable = true;
    } catch (err) {
      serverAvailable = false;
      syncQueue.push({ type: 'create', goal: newGoal });
      saveLocal();
    }
    updateSyncBadge();
  }

  async function handleAddMoney(e) {
    e.preventDefault();
    const goalId = Number(document.getElementById('goalSelect').value);
    const amount = Number(document.getElementById('amount').value);
    const goal = goals.find(function (g) { return g.id === goalId; });

    if (!goal || !Number.isFinite(amount) || amount <= 0) {
      showFeedback(t('err_contrib'), true);
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    goal.saved = Math.round((goal.saved + amount) * 100) / 100;
    history.unshift({ id: Date.now(), goal_id: goalId, name: goal.name, amount: amount, date: today });
    saveLocal();
    renderAll();

    document.getElementById('amount').value = '';
    showFeedback(t('msg_contrib_added'), false);

    try {
      await apiRequest('/goals/' + goalId + '/contributions', {
        method: 'POST',
        body: JSON.stringify({ amount: amount, contribution_date: today })
      });
      serverAvailable = true;
    } catch (err) {
      serverAvailable = false;
      syncQueue.push({ type: 'contrib', goalId: goalId, amount: amount, date: today });
      saveLocal();
    }
    updateSyncBadge();
  }

  function openEditModal(goal) {
    document.getElementById('edit-goal-id').value = String(goal.id);
    document.getElementById('edit-goal-name').value = goal.name;
    document.getElementById('edit-goal-target').value = goal.target;
    document.getElementById('edit-goal-date').value = goal.date;
    document.getElementById('edit-goal-modal').classList.remove('hidden');
  }

  function closeEditModal() {
    document.getElementById('edit-goal-modal').classList.add('hidden');
  }

  async function handleEditSave(e) {
    e.preventDefault();
    const id = Number(document.getElementById('edit-goal-id').value);
    const name = document.getElementById('edit-goal-name').value.trim();
    const target = Number(document.getElementById('edit-goal-target').value);
    const date = document.getElementById('edit-goal-date').value;

    if (!name || !Number.isFinite(target) || target <= 0 || !date) {
      showFeedback(t('err_goal_fields'), true);
      return;
    }

    const goal = goals.find(function (g) { return g.id === id; });
    if (!goal) return;
    goal.name = name;
    goal.target = target;
    goal.date = date;
    saveLocal();
    closeEditModal();
    renderAll();
    showFeedback(t('msg_goal_updated'), false);

    try {
      await apiRequest('/goals/' + id, {
        method: 'PUT',
        body: JSON.stringify({ goal_name: name, target_amount: target, target_date: date })
      });
      serverAvailable = true;
    } catch (err) {
      serverAvailable = false;
      syncQueue.push({ type: 'update', goal: Object.assign({}, goal) });
      saveLocal();
    }
    updateSyncBadge();
  }

  async function deleteGoal(id) {
    if (!window.confirm(t('confirm_delete'))) return;
    goals = goals.filter(function (g) { return g.id !== id; });
    history = history.filter(function (h) { return Number(h.goal_id) !== id; });
    saveLocal();
    renderAll();
    showFeedback(t('msg_goal_deleted'), false);

    try {
      await apiRequest('/goals/' + id, { method: 'DELETE' });
      serverAvailable = true;
    } catch (err) {
      serverAvailable = false;
      syncQueue.push({ type: 'delete', goalId: id });
      saveLocal();
    }
    updateSyncBadge();
  }

  function applyLanguage() {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const k = el.getAttribute('data-i18n');
      if (k) el.textContent = t(k);
    });
    document.getElementById('goalName').placeholder = t('ph_goal_name');
    document.getElementById('goal').placeholder = t('ph_target');
    document.getElementById('amount').placeholder = t('ph_amount');
    renderAll();
  }

  function applyQueryPrefill() {
    try {
      const params = new URLSearchParams(window.location.search);
      const qName = params.get('name');
      const qTarget = params.get('target');
      if (qName) document.getElementById('goalName').value = qName;
      if (qTarget && Number(qTarget) > 0) document.getElementById('goal').value = Math.round(Number(qTarget));
    } catch (e) {}
  }

  function init() {
    loadLocal();
    const defaultDate = new Date();
    defaultDate.setMonth(defaultDate.getMonth() + 6);
    document.getElementById('goalDate').value = defaultDate.toISOString().slice(0, 10);
    applyQueryPrefill();

    document.getElementById('create-goal-form').addEventListener('submit', handleCreateGoal);
    document.getElementById('add-money-form').addEventListener('submit', handleAddMoney);
    document.getElementById('edit-goal-form').addEventListener('submit', handleEditSave);
    document.getElementById('cancel-edit-modal').addEventListener('click', closeEditModal);
    document.getElementById('edit-goal-modal').addEventListener('click', function (e) {
      if (e.target.id === 'edit-goal-modal') closeEditModal();
    });

    document.querySelectorAll('[data-amt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.getElementById('amount').value = btn.getAttribute('data-amt');
      });
    });

    window.addEventListener('sanchaya:langchange', applyLanguage);
    window.addEventListener('sanchaya:online', syncWithServer);

    applyLanguage();
    syncWithServer();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
