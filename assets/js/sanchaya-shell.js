/**
 * Sanchaya Smart — Unified Shell, Bilingual (EN/KN) State, Offline & PWA Controller
 *
 * Provides one consistent navigation bar, footer, mobile bottom nav, language
 * selector (persisted in localStorage across all modules), online/offline
 * indicator, PWA install prompt, and Service Worker registration.
 */
(function (root) {
  'use strict';

  const LANG_KEY = 'sanchaya_lang';
  const SAVED_SCHEMES_KEY = 'sanchaya_saved_schemes_v1';
  const LEARNED_TERMS_KEY = 'sanchaya_learned_terms_v1';

  const ROUTES = {
    home: '/index.html',
    schemes: '/SchemeFinder%20%26%20SpamDetector/index.html#schemes',
    scam: '/SchemeFinder%20%26%20SpamDetector/index.html#scam',
    savings: '/savings-jar/index.html',
    simulator: '/What-if%20Simulator/frontend/emergency_simulator.html',
    planner: '/income%20and%20expense/index.html',
    finance: '/Finance_explained/finance_explained_home.html'
  };

  const SHELL_I18N = {
    en: {
      brand: 'Sanchaya Smart',
      nav_home: 'Home',
      nav_schemes: 'Schemes',
      nav_scam: 'Spam Check',
      nav_savings: 'Savings Jar',
      nav_simulator: 'What-if',
      nav_planner: 'Seasonal Planner',
      nav_planner_short: 'Planner',
      nav_finance: 'Learn',
      online: 'Online',
      offline: 'Offline',
      offline_banner: 'You are offline. All calculators, lessons, saved goals and local data continue working.',
      install: 'Install App',
      installed_toast: 'Sanchaya Smart is installed for quick offline access.',
      back_online_toast: 'Back online! Syncing saved data...',
      now_offline_toast: 'Offline mode active. Changes are saved on your device.',
      footer_desc: 'A rural financial literacy platform helping Indian households discover schemes, avoid digital fraud, and plan savings with confidence.',
      footer_modules: 'Tools & Modules',
      footer_contact: 'Contact Us',
      footer_rights: '© 2026 Sanchaya Smart. All rights reserved.',
      footer_note: 'Works offline · English & Kannada'
    },
    kn: {
      brand: 'ಸಂಚಯ ಸ್ಮಾರ್ಟ್',
      nav_home: 'ಮುಖಪುಟ',
      nav_schemes: 'ಯೋಜನೆಗಳು',
      nav_scam: 'ವಂಚನೆ ತಡೆ',
      nav_savings: 'ಉಳಿತಾಯ ಜಾರ್',
      nav_simulator: 'ಸಿಮ್ಯುಲೇಟರ್',
      nav_planner: 'ಋತುಮಾನ ಯೋಜಕ',
      nav_planner_short: 'ಯೋಜಕ',
      nav_finance: 'ಕಲಿಕೆ',
      online: 'ಆನ್‌ಲೈನ್',
      offline: 'ಆಫ್‌ಲೈನ್',
      offline_banner: 'ನೀವು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದೀರಿ. ಎಲ್ಲಾ ಸಾಧನಗಳು, ಪಾಠಗಳು ಮತ್ತು ಉಳಿತಾಯದ ಡೇಟಾ ಇಲ್ಲಿಯೇ ಕೆಲಸ ಮಾಡುತ್ತವೆ.',
      install: 'ಆ್ಯಪ್ ಇನ್‌ಸ್ಟಾಲ್',
      installed_toast: 'ಆಫ್‌ಲೈನ್ ಬಳಕೆಗಾಗಿ ಸಂಚಯ ಸ್ಮಾರ್ಟ್ ಇನ್‌ಸ್ಟಾಲ್ ಆಗಿದೆ.',
      back_online_toast: 'ಮತ್ತೆ ಆನ್‌ಲೈನ್‌ಗೆ ಬಂದಿದ್ದೀರಿ! ಡೇಟಾ ಸಿಂಕ್ ಆಗುತ್ತಿದೆ...',
      now_offline_toast: 'ಆಫ್‌ಲೈನ್ ಮೋಡ್ ಸಕ್ರಿಯವಾಗಿದೆ. ಬದಲಾವಣೆಗಳು ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿ ಉಳಿಯುತ್ತವೆ.',
      footer_desc: 'ಭಾರತೀಯ ಗ್ರಾಮೀಣ ಕುಟುಂಬಗಳಿಗೆ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು, ವಂಚನೆ ತಡೆ ಮತ್ತು ಉಳಿತಾಯದ ಬಗ್ಗೆ ಸರಳ ಮಾರ್ಗದರ್ಶನ ನೀಡುವ ವೇದಿಕೆ.',
      footer_modules: 'ಸಾಧನಗಳು ಮತ್ತು ಸೇವೆಗಳು',
      footer_contact: 'ಸಂಪರ್ಕಿಸಿ',
      footer_rights: '© 2026 ಸಂಚಯ ಸ್ಮಾರ್ಟ್. ಎಲ್ಲಾ ಹಕ್ಕುಗಳನ್ನು ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ.',
      footer_note: 'ಆಫ್‌ಲೈನ್‌ನಲ್ಲೂ ಲಭ್ಯ · ಇಂಗ್ಲಿಷ್ ಮತ್ತು ಕನ್ನಡ'
    }
  };

  let deferredInstallPrompt = null;
  let toastTimer = null;

  function getLang() {
    try {
      const params = new URLSearchParams(window.location.search);
      const qLang = params.get('lang');
      if (qLang === 'kn' || qLang === 'en') {
        localStorage.setItem(LANG_KEY, qLang);
        return qLang;
      }
      const saved = localStorage.getItem(LANG_KEY);
      return saved === 'kn' ? 'kn' : 'en';
    } catch (e) {
      return 'en';
    }
  }

  function t(key, lang) {
    const l = lang || getLang();
    return (SHELL_I18N[l] && SHELL_I18N[l][key]) || SHELL_I18N.en[key] || key;
  }

  function detectActivePage() {
    if (document.body.dataset.ssPage) return document.body.dataset.ssPage;
    const path = decodeURIComponent(window.location.pathname).toLowerCase();
    const hash = window.location.hash.toLowerCase();
    if (path.includes('schemefinder')) return hash === '#scam' ? 'scam' : 'schemes';
    if (path.includes('savings-jar')) return 'savings';
    if (path.includes('what-if')) return 'simulator';
    if (path.includes('income and expense')) return 'planner';
    if (path.includes('finance_explained')) return 'finance';
    return 'home';
  }

  function showToast(message) {
    let el = document.getElementById('ss-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ss-toast';
      el.className = 'ss-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
    }, 3400);
  }

  function updateNetworkUI() {
    const online = navigator.onLine !== false;
    const lang = getLang();
    document.querySelectorAll('[data-ss-net-badge]').forEach(function (badge) {
      badge.classList.toggle('is-offline', !online);
      const label = badge.querySelector('.ss-net-text');
      if (label) label.textContent = online ? t('online', lang) : t('offline', lang);
    });
    const banner = document.getElementById('ss-offline-banner');
    if (banner) {
      banner.hidden = online;
      banner.textContent = t('offline_banner', lang);
    }
  }

  function applyShellLanguage(lang) {
    const l = lang === 'kn' ? 'kn' : 'en';
    document.documentElement.lang = l;

    document.querySelectorAll('[data-ss-i18n]').forEach(function (el) {
      const key = el.getAttribute('data-ss-i18n');
      el.textContent = t(key, l);
    });

    document.querySelectorAll('[data-ss-lang-btn]').forEach(function (btn) {
      const active = btn.getAttribute('data-ss-lang-btn') === l;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    document.querySelectorAll('[data-ss-lang-toggle]').forEach(function (btn) {
      btn.textContent = l === 'en' ? 'ಕನ್ನಡ' : 'EN';
    });

    updateNetworkUI();
  }

  function setLanguage(lang, opts) {
    const l = lang === 'kn' ? 'kn' : 'en';
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch (e) {}
    applyShellLanguage(l);
    if (!opts || !opts.silent) {
      window.dispatchEvent(new CustomEvent('sanchaya:langchange', { detail: { lang: l } }));
    }
  }

  function buildHeaderHTML(activePage) {
    const links = [
      { id: 'home', href: ROUTES.home, key: 'nav_home' },
      { id: 'schemes', href: ROUTES.schemes, key: 'nav_schemes' },
      { id: 'scam', href: ROUTES.scam, key: 'nav_scam' },
      { id: 'savings', href: ROUTES.savings, key: 'nav_savings' },
      { id: 'simulator', href: ROUTES.simulator, key: 'nav_simulator' },
      { id: 'planner', href: ROUTES.planner, key: 'nav_planner' },
      { id: 'finance', href: ROUTES.finance, key: 'nav_finance' }
    ];

    const navLinks = links.map(function (item) {
      const cls = 'ss-nav-link' + (activePage === item.id ? ' active' : '');
      return '<a href="' + item.href + '" class="' + cls + '" data-ss-nav="' + item.id + '" data-ss-i18n="' + item.key + '">' + t(item.key) + '</a>';
    }).join('');

    const drawerLinks = links.map(function (item) {
      const cls = 'ss-drawer-link' + (activePage === item.id ? ' active' : '');
      return '<a href="' + item.href + '" class="' + cls + '" data-ss-nav="' + item.id + '" data-ss-i18n="' + item.key + '">' + t(item.key) + '</a>';
    }).join('');

    return (
      '<a href="#main-content" class="ss-skip-link">Skip to main content</a>' +
      '<header class="ss-header">' +
        '<nav class="ss-nav-inner" aria-label="Primary Navigation">' +
          '<a href="' + ROUTES.home + '" class="ss-brand">' +
            '<span class="ss-brand-icon" aria-hidden="true">' +
              '<svg width="22" height="22" viewBox="0 0 24 24" fill="none">' +
                '<path d="M12 3C8.5 3 6 5.5 6 8.5C6 10.2 6.8 11.7 8 12.6V14C8 15.1 8.9 16 10 16H14C15.1 16 16 15.1 16 14V12.6C17.2 11.7 18 10.2 18 8.5C18 5.5 15.5 3 12 3Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
                '<path d="M9 19H15M12 7V11M10 9H14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
              '</svg>' +
            '</span>' +
            '<span class="ss-brand-text" data-ss-i18n="brand">' + t('brand') + '</span>' +
          '</a>' +
          '<div class="ss-nav-links">' + navLinks + '</div>' +
          '<div class="ss-nav-actions">' +
            '<span class="ss-net-badge" data-ss-net-badge role="status" aria-live="polite">' +
              '<span class="ss-net-dot" aria-hidden="true"></span>' +
              '<span class="ss-net-text">' + t('online') + '</span>' +
            '</span>' +
            '<div class="ss-lang-switch" role="group" aria-label="Language selector">' +
              '<button type="button" class="ss-lang-btn" data-ss-lang-btn="en" aria-pressed="true">EN</button>' +
              '<button type="button" class="ss-lang-btn" data-ss-lang-btn="kn" aria-pressed="false">ಕನ್ನಡ</button>' +
            '</div>' +
            '<button type="button" class="ss-install-btn" id="ss-install-btn" hidden data-ss-i18n="install">' + t('install') + '</button>' +
          '</div>' +
          '<div class="ss-mobile-controls">' +
            '<span class="ss-net-badge" data-ss-net-badge role="status" aria-label="Network status">' +
              '<span class="ss-net-dot" aria-hidden="true"></span>' +
            '</span>' +
            '<button type="button" class="ss-lang-btn active" data-ss-lang-toggle aria-label="Switch language">ಕನ್ನಡ</button>' +
            '<button type="button" class="ss-menu-btn" id="ss-menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="ss-drawer">' +
              '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6H20M4 12H20M4 18H20"/></svg>' +
            '</button>' +
          '</div>' +
        '</nav>' +
        '<div class="ss-drawer" id="ss-drawer">' +
          '<div class="ss-drawer-links">' +
            drawerLinks +
            '<button type="button" class="ss-install-btn" id="ss-install-btn-mob" hidden style="margin-top:8px;justify-content:center;" data-ss-i18n="install">' + t('install') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="ss-offline-banner" id="ss-offline-banner" role="status" hidden data-ss-i18n="offline_banner">' + t('offline_banner') + '</div>' +
      '</header>'
    );
  }

  function buildFooterHTML() {
    return (
      '<footer class="ss-footer">' +
        '<div class="ss-footer-inner">' +
          '<div class="ss-footer-grid">' +
            '<div>' +
              '<h3 data-ss-i18n="brand">' + t('brand') + '</h3>' +
              '<p data-ss-i18n="footer_desc">' + t('footer_desc') + '</p>' +
            '</div>' +
            '<div>' +
              '<h3 data-ss-i18n="footer_modules">' + t('footer_modules') + '</h3>' +
              '<ul>' +
                '<li><a href="' + ROUTES.schemes + '" data-ss-i18n="nav_schemes">' + t('nav_schemes') + '</a></li>' +
                '<li><a href="' + ROUTES.scam + '" data-ss-i18n="nav_scam">' + t('nav_scam') + '</a></li>' +
                '<li><a href="' + ROUTES.savings + '" data-ss-i18n="nav_savings">' + t('nav_savings') + '</a></li>' +
                '<li><a href="' + ROUTES.simulator + '" data-ss-i18n="nav_simulator">' + t('nav_simulator') + '</a></li>' +
                '<li><a href="' + ROUTES.planner + '" data-ss-i18n="nav_planner">' + t('nav_planner') + '</a></li>' +
                '<li><a href="' + ROUTES.finance + '" data-ss-i18n="nav_finance">' + t('nav_finance') + '</a></li>' +
              '</ul>' +
            '</div>' +
            '<div>' +
              '<h3 data-ss-i18n="footer_contact">' + t('footer_contact') + '</h3>' +
              '<ul>' +
                '<li>help@sanchayasmart.in</li>' +
                '<li>+91 80 4123 7890</li>' +
                '<li>Bengaluru, Karnataka, India</li>' +
              '</ul>' +
            '</div>' +
          '</div>' +
          '<div class="ss-footer-bottom">' +
            '<span data-ss-i18n="footer_rights">' + t('footer_rights') + '</span>' +
            '<span data-ss-i18n="footer_note">' + t('footer_note') + '</span>' +
          '</div>' +
        '</div>' +
      '</footer>'
    );
  }

  function buildBottomNavHTML(activePage) {
    const items = [
      { id: 'home', href: ROUTES.home, key: 'nav_home', icon: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>' },
      { id: 'schemes', href: ROUTES.schemes, key: 'nav_schemes', icon: '<path d="M3 21h18M4 10h16M12 3l9 7H3zM6 10v8M10 10v8M14 10v8M18 10v8"/>' },
      { id: 'savings', href: ROUTES.savings, key: 'nav_savings', icon: '<circle cx="12" cy="12" r="9"/><path d="M9 9h6M9 12h6M12 9v8"/>' },
      { id: 'simulator', href: ROUTES.simulator, key: 'nav_simulator', icon: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v4M12 16h.01"/>' },
      { id: 'planner', href: ROUTES.planner, key: 'nav_planner_short', icon: '<path d="M4 19h16M7 15v-4M12 15V7M17 15v-6"/>' },
      { id: 'finance', href: ROUTES.finance, key: 'nav_finance', icon: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 22.5zM20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5a2.5 2.5 0 0 1 2.5 2.5z"/>' }
    ];
    return (
      '<nav class="ss-bottom-nav" aria-label="Quick mobile navigation">' +
        items.map(function (it) {
          const active = activePage === it.id || (it.id === 'schemes' && activePage === 'scam');
          return '<a href="' + it.href + '" class="ss-bottom-link' + (active ? ' active' : '') + '" data-ss-nav="' + it.id + '">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + it.icon + '</svg>' +
            '<span data-ss-i18n="' + it.key + '">' + t(it.key) + '</span>' +
          '</a>';
        }).join('') +
      '</nav>'
    );
  }

  function triggerInstall() {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then(function () {
      deferredInstallPrompt = null;
      document.querySelectorAll('.ss-install-btn').forEach(function (b) { b.hidden = true; });
    }).catch(function () {});
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
  }

  function formatINR(amount) {
    const num = Number(amount) || 0;
    const sign = num < 0 ? '-' : '';
    return sign + '₹' + Math.round(Math.abs(num)).toLocaleString('en-IN');
  }

  function getSnapshot() {
    let goals = [];
    let plannerTx = [];
    let simulations = [];
    let savedSchemes = [];
    let learnedTerms = [];
    try { goals = JSON.parse(localStorage.getItem('goals') || '[]') || []; } catch (e) {}
    try { plannerTx = JSON.parse(localStorage.getItem('sanchaya_m3_transactions_v1') || '[]') || []; } catch (e) {}
    try { simulations = JSON.parse(localStorage.getItem('sanchaya_emergency_simulations_v1') || '[]') || []; } catch (e) {}
    try { savedSchemes = JSON.parse(localStorage.getItem(SAVED_SCHEMES_KEY) || '[]') || []; } catch (e) {}
    try { learnedTerms = JSON.parse(localStorage.getItem(LEARNED_TERMS_KEY) || '[]') || []; } catch (e) {}

    const totalSaved = goals.reduce(function (sum, g) { return sum + (Number(g.saved) || 0); }, 0);
    const totalIncome = plannerTx.filter(function (x) { return x.type === 'income'; }).reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);
    const totalExpense = plannerTx.filter(function (x) { return x.type === 'expense'; }).reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);

    return {
      goalCount: goals.length,
      totalSaved: totalSaved,
      completedGoals: goals.filter(function (g) { return (Number(g.saved) || 0) >= (Number(g.target) || 1); }).length,
      plannerNet: totalIncome - totalExpense,
      plannerTxCount: plannerTx.length,
      simulationCount: simulations.length,
      lastSimulation: simulations[0] || null,
      savedSchemeCount: savedSchemes.length,
      learnedTermCount: learnedTerms.length
    };
  }

  function mountShell() {
    const activePage = detectActivePage();
    document.body.classList.add('has-bottom-nav');

    const headerMount = document.getElementById('ss-header-mount');
    if (headerMount) {
      headerMount.innerHTML = buildHeaderHTML(activePage);
    }

    const footerMount = document.getElementById('ss-footer-mount');
    if (footerMount) {
      footerMount.innerHTML = buildFooterHTML() + buildBottomNavHTML(activePage);
    }

    // Bind language buttons
    document.querySelectorAll('[data-ss-lang-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setLanguage(btn.getAttribute('data-ss-lang-btn'));
      });
    });

    document.querySelectorAll('[data-ss-lang-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setLanguage(getLang() === 'en' ? 'kn' : 'en');
      });
    });

    // Mobile drawer
    const menuBtn = document.getElementById('ss-menu-btn');
    const drawer = document.getElementById('ss-drawer');
    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', function () {
        const isOpen = drawer.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', String(isOpen));
      });
      drawer.querySelectorAll('a').forEach(function (a) {
        a.addEventListener('click', function () {
          drawer.classList.remove('open');
          menuBtn.setAttribute('aria-expanded', 'false');
        });
      });
    }

    // Install prompt buttons
    document.querySelectorAll('.ss-install-btn').forEach(function (btn) {
      btn.addEventListener('click', triggerInstall);
    });

    // Sync active highlight on hash change (Schemes <-> Scam)
    window.addEventListener('hashchange', function () {
      const active = detectActivePage();
      document.querySelectorAll('[data-ss-nav]').forEach(function (link) {
        link.classList.toggle('active', link.getAttribute('data-ss-nav') === active);
      });
    });

    // Online / offline events
    window.addEventListener('online', function () {
      updateNetworkUI();
      showToast(t('back_online_toast'));
      window.dispatchEvent(new CustomEvent('sanchaya:online'));
    });

    window.addEventListener('offline', function () {
      updateNetworkUI();
      showToast(t('now_offline_toast'));
      window.dispatchEvent(new CustomEvent('sanchaya:offline'));
    });

    // Cross-tab language sync
    window.addEventListener('storage', function (e) {
      if (e.key === LANG_KEY && (e.newValue === 'en' || e.newValue === 'kn')) {
        applyShellLanguage(e.newValue);
        window.dispatchEvent(new CustomEvent('sanchaya:langchange', { detail: { lang: e.newValue } }));
      }
    });

    // PWA install events
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      document.querySelectorAll('.ss-install-btn').forEach(function (b) { b.hidden = false; });
    });

    window.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      document.querySelectorAll('.ss-install-btn').forEach(function (b) { b.hidden = true; });
      showToast(t('installed_toast'));
    });

    applyShellLanguage(getLang());
    registerServiceWorker();
  }

  root.SanchayaShell = {
    ROUTES: ROUTES,
    LANG_KEY: LANG_KEY,
    SAVED_SCHEMES_KEY: SAVED_SCHEMES_KEY,
    LEARNED_TERMS_KEY: LEARNED_TERMS_KEY,
    getLang: getLang,
    setLanguage: setLanguage,
    showToast: showToast,
    formatINR: formatINR,
    getSnapshot: getSnapshot,
    updateNetworkUI: updateNetworkUI,
    mountShell: mountShell
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountShell);
  } else {
    mountShell();
  }
})(window);
