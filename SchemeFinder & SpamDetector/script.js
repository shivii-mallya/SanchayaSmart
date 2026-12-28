/* ============================================================================
 * Scheme Finder & Spam Detector (Adapted from LabLens for Sanchaya Smart)
 * Preserves all eligibility matching and scam warning rules, adds EN/KN
 * bilingual UI, localStorage persistence, XSS escaping, and offline fallback.
 * ============================================================================ */

(function () {
  'use strict';

  const SCHEMES_CACHE_KEY = 'sanchaya_schemes_cache_v1';
  const PROFILE_CACHE_KEY = 'sanchaya_scheme_profile_v1';
  const SAVED_SCHEMES_KEY = 'sanchaya_saved_schemes_v1';
  const SCAM_HISTORY_KEY = 'sanchaya_scam_history_v1';

  // Optional links to related bilingual lessons inside Finance Explained
  const RELATED_TERMS = {
    pmfby: { id: 'pmfby', cat: 'insurance', en: 'Learn: Crop Insurance', kn: 'ಕಲಿಯಿರಿ: ಬೆಳೆ ವಿಮೆ' },
    pmjdy: { id: 'jan-dhan', cat: 'government', en: 'Learn: Jan Dhan', kn: 'ಕಲಿಯಿರಿ: ಜನ್ ಧನ್' },
    pmjjby: { id: 'life-insurance', cat: 'insurance', en: 'Learn: Life Insurance', kn: 'ಕಲಿಯಿರಿ: ಜೀವ ವಿಮೆ' },
    'pm-kisan': { id: 'dbt', cat: 'government', en: 'Learn: DBT Transfer', kn: 'ಕಲಿಯಿರಿ: DBT ವರ್ಗಾವಣೆ' }
  };

  const I18N = {
    en: {
      tab_schemes: 'Government Scheme Finder',
      tab_scam: 'Spam & Fraud Detector',
      schemes_eyebrow: '01 — SCHEME FINDER (ADAPTED FROM LABLENS)',
      schemes_title: 'Find schemes you may qualify for.',
      schemes_subtitle: 'Tell us a little about yourself. We compare your answers with available government scheme eligibility rules — online or offline.',
      saved_title: 'Your Saved Schemes',
      btn_clear: 'Clear',
      form_title: 'Tell us about yourself',
      form_subtitle: 'Your answers are saved locally only on your device to help find matching schemes.',
      lbl_age: 'Age',
      ph_age: 'Enter your age',
      lbl_state: 'State / UT',
      opt_select_state: 'Select your state',
      lbl_income: 'Annual household income',
      opt_select_income: 'Select income range',
      inc_below_1l: 'Below ₹1 lakh',
      inc_1_25: '₹1 – ₹2.5 lakh',
      inc_25_5: '₹2.5 – ₹5 lakh',
      inc_5_10: '₹5 – ₹10 lakh',
      inc_above_10: 'Above ₹10 lakh',
      lbl_occupation: 'Occupation',
      opt_select_occ: 'Select occupation',
      occ_farmer: 'Farmer',
      occ_student: 'Student',
      occ_self: 'Self-employed',
      occ_vendor: 'Street Vendor',
      occ_artisan: 'Artisan / Craftsperson',
      occ_private: 'Private employee',
      occ_govt: 'Government employee',
      occ_unemployed: 'Unemployed',
      occ_homemaker: 'Homemaker',
      occ_other: 'Other',
      lbl_category: 'Social category',
      opt_select_cat: 'Select category',
      cat_general: 'General',
      cat_prefer_not: 'Prefer not to say',
      lbl_gender: 'Gender',
      opt_select_gender: 'Select gender',
      gen_female: 'Female',
      gen_male: 'Male',
      btn_find_schemes: 'Find My Schemes →',
      btn_view_all: 'Browse All Schemes',
      results_title: 'Your Matching Schemes',
      results_all_title: 'All Available Schemes',
      results_subtitle: 'Based on the details you provided, these schemes may be relevant to you.',
      results_all_subtitle: 'Explore all government welfare schemes stored in Sanchaya Smart (available offline).',
      benefit_label: 'Potential benefits you may be eligible for',
      per_year: '/ year',
      why_qualify: 'Why you qualify',
      documents: 'Documents:',
      how_to_apply: 'How to apply:',
      important: 'Important:',
      official_website: 'Visit Official Website →',
      save_scheme: 'Save',
      saved_scheme: 'Saved ✓',
      no_matches: 'No schemes matched your current filters. Try browsing all schemes above.',
      reason_occ: 'Your occupation matches:',
      reason_max_age: 'Your age ({age}) is within the maximum limit of {max}.',
      reason_min_age: 'You meet the minimum age requirement of {min} years.',
      reason_gender: 'Your gender matches this scheme.',
      reason_income: 'Your household income falls within the applicable income range.',
      reason_general: 'Open to eligible citizens subject to scheme verification.',
      scam_eyebrow: '02 — SPAM & FRAUD DETECTOR (ADAPTED FROM LABLENS)',
      scam_title: 'Check a Suspicious Message',
      scam_subtitle: 'Paste an SMS, WhatsApp message, or social media message to check for common scam warning signs — works completely offline.',
      scam_label: 'Message text',
      scam_ph: 'Paste the suspicious message here...',
      scam_samples: 'Try sample:',
      sample_high: 'Fake PM Scheme SMS',
      sample_safe: 'Normal Reminder',
      btn_check_scam: 'Check Message →',
      scam_history_title: 'Recent Checks (Saved on Device)',
      scam_empty_title: 'Please enter a message',
      scam_empty_body: 'Paste the suspicious message above to check it.',
      verdict_danger: 'High Scam Risk',
      verdict_warning: 'Needs Verification',
      verdict_safe: 'No Obvious Red Flags',
      found_signs: 'We found the following warning signs:',
      no_signs: 'We did not detect the common warning signs checked by Sanchaya Smart.',
      safety_reminder_title: 'Safety reminder:',
      safety_reminder: 'Never share OTPs, passwords or PINs. Verify government schemes through official .gov.in websites before making payments or submitting personal information.',
      note_title: 'Note:',
      note_body: 'Adapted from LabLens: this screening checks common warning signs and does not confirm with certainty that a message is safe or fraudulent.',
      signs: {
        otp: 'The message asks for sensitive information such as an OTP, password or PIN.',
        payment: 'The message asks you to make a payment or transfer money.',
        urgency: 'The message uses urgent or threatening language to pressure you.',
        link: 'The message contains a link that is not from an official .gov.in government domain.',
        prize: 'The message makes an unrealistic prize, reward or money promise.',
        gov_claim: 'The message uses government-related claims that should be verified through an official government website.'
      }
    },
    kn: {
      tab_schemes: 'ಸರ್ಕಾರಿ ಯೋಜನೆ ಹುಡುಕಾಟ',
      tab_scam: 'ಸ್ಪ್ಯಾಮ್ ಮತ್ತು ವಂಚನೆ ಪತ್ತೆ',
      schemes_eyebrow: '01 — ಯೋಜನೆ ಹುಡುಕಾಟ (LABLENS ನಿಂದ ಅಳವಡಿಸಲಾಗಿದೆ)',
      schemes_title: 'ನಿಮಗೆ ಅರ್ಹವಾಗಬಹುದಾದ ಯೋಜನೆಗಳನ್ನು ಹುಡುಕಿ.',
      schemes_subtitle: 'ನಿಮ್ಮ ಬಗ್ಗೆ ಸರಳ ವಿವರಗಳನ್ನು ನೀಡಿ. ಆನ್‌ಲೈನ್ ಅಥವಾ ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಲಭ್ಯವಿರುವ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳೊಂದಿಗೆ ನಾವು ಹೋಲಿಸುತ್ತೇವೆ.',
      saved_title: 'ನೀವು ಉಳಿಸಿದ ಯೋಜನೆಗಳು',
      btn_clear: 'ಅಳಿಸಿ',
      form_title: 'ನಿಮ್ಮ ಬಗ್ಗೆ ತಿಳಿಸಿ',
      form_subtitle: 'ನಿಮ್ಮ ವಿವರಗಳನ್ನು ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿ ಮಾತ್ರ ಸುರಕ್ಷಿತವಾಗಿ ಉಳಿಸಲಾಗುತ್ತದೆ.',
      lbl_age: 'ವಯಸ್ಸು',
      ph_age: 'ನಿಮ್ಮ ವಯಸ್ಸು ನಮೂದಿಸಿ',
      lbl_state: 'ರಾಜ್ಯ / ಕೇಂದ್ರಾಡಳಿತ ಪ್ರದೇಶ',
      opt_select_state: 'ನಿಮ್ಮ ರಾಜ್ಯ ಆಯ್ಕೆಮಾಡಿ',
      lbl_income: 'ವಾರ್ಷಿಕ ಕುಟುಂಬದ ಆದಾಯ',
      opt_select_income: 'ಆದಾಯದ ಮಿತಿ ಆಯ್ಕೆಮಾಡಿ',
      inc_below_1l: '₹1 ಲಕ್ಷಕ್ಕಿಂತ ಕಡಿಮೆ',
      inc_1_25: '₹1 – ₹2.5 ಲಕ್ಷ',
      inc_25_5: '₹2.5 – ₹5 ಲಕ್ಷ',
      inc_5_10: '₹5 – ₹10 ಲಕ್ಷ',
      inc_above_10: '₹10 ಲಕ್ಷಕ್ಕಿಂತ ಹೆಚ್ಚು',
      lbl_occupation: 'ವೃತ್ತಿ',
      opt_select_occ: 'ವೃತ್ತಿ ಆಯ್ಕೆಮಾಡಿ',
      occ_farmer: 'ರೈತರು',
      occ_student: 'ವಿದ್ಯಾರ್ಥಿ',
      occ_self: 'ಸ್ವಯಂ ಉದ್ಯೋಗಿ',
      occ_vendor: 'ಬೀದಿ ವ್ಯಾಪಾರಿ',
      occ_artisan: 'ಕುಶಲಕರ್ಮಿ',
      occ_private: 'ಖಾಸಗಿ ಉದ್ಯೋಗಿ',
      occ_govt: 'ಸರ್ಕಾರಿ ಉದ್ಯೋಗಿ',
      occ_unemployed: 'ನಿರುದ್ಯೋಗಿ',
      occ_homemaker: 'ಗೃಹಿಣಿ',
      occ_other: 'ಇತರೆ',
      lbl_category: 'ಸಾಮಾಜಿಕ ವರ್ಗ',
      opt_select_cat: 'ವರ್ಗ ಆಯ್ಕೆಮಾಡಿ',
      cat_general: 'ಸಾಮಾನ್ಯ',
      cat_prefer_not: 'ಹೇಳಲು ಇಚ್ಛಿಸುವುದಿಲ್ಲ',
      lbl_gender: 'ಲಿಂಗ',
      opt_select_gender: 'ಲಿಂಗ ಆಯ್ಕೆಮಾಡಿ',
      gen_female: 'ಮಹಿಳೆ',
      gen_male: 'ಪುರುಷ',
      btn_find_schemes: 'ನನ್ನ ಯೋಜನೆಗಳನ್ನು ಹುಡುಕಿ →',
      btn_view_all: 'ಎಲ್ಲಾ ಯೋಜನೆಗಳನ್ನು ನೋಡಿ',
      results_title: 'ನಿಮಗೆ ಹೊಂದಿಕೆಯಾಗುವ ಯೋಜನೆಗಳು',
      results_all_title: 'ಲಭ್ಯವಿರುವ ಎಲ್ಲಾ ಯೋಜನೆಗಳು',
      results_subtitle: 'ನೀವು ನೀಡಿದ ವಿವರಗಳ ಆಧಾರದ ಮೇಲೆ ಈ ಯೋಜನೆಗಳು ನಿಮಗೆ ಉಪಯುಕ್ತವಾಗಬಹುದು.',
      results_all_subtitle: 'ಸಂಚಯ ಸ್ಮಾರ್ಟ್‌ನಲ್ಲಿ ಉಳಿಸಿರುವ ಎಲ್ಲಾ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು (ಆಫ್‌ಲೈನ್‌ನಲ್ಲೂ ಲಭ್ಯ).',
      benefit_label: 'ನೀವು ಪಡೆಯಬಹುದಾದ ಸಂಭಾವ್ಯ ವಾರ್ಷಿಕ ಲಾಭ',
      per_year: '/ ವರ್ಷಕ್ಕೆ',
      why_qualify: 'ನೀವು ಏಕೆ ಅರ್ಹರು',
      documents: 'ಅಗತ್ಯ ದಾಖಲೆಗಳು:',
      how_to_apply: 'ಅರ್ಜಿ ಸಲ್ಲಿಸುವ ವಿಧಾನ:',
      important: 'ಪ್ರಮುಖ ಸೂಚನೆ:',
      official_website: 'ಅಧಿಕೃತ ವೆಬ್‌ಸೈಟ್ ನೋಡಿ →',
      save_scheme: 'ಉಳಿಸಿ',
      saved_scheme: 'ಉಳಿಸಲಾಗಿದೆ ✓',
      no_matches: 'ನಿಮ್ಮ ವಿವರಗಳಿಗೆ ಹೊಂದಿಕೆಯಾಗುವ ಯೋಜನೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ಎಲ್ಲಾ ಯೋಜನೆಗಳನ್ನು ನೋಡಿ.',
      reason_occ: 'ನಿಮ್ಮ ವೃತ್ತಿ ಹೊಂದಿಕೆಯಾಗುತ್ತದೆ:',
      reason_max_age: 'ನಿಮ್ಮ ವಯಸ್ಸು ({age}) ಗರಿಷ್ಠ ಮಿತಿ {max} ಒಳಗಿದೆ.',
      reason_min_age: 'ನೀವು ಕನಿಷ್ಠ ವಯಸ್ಸು {min} ವರ್ಷಗಳ ಅರ್ಹತೆಯನ್ನು ಹೊಂದಿದ್ದೀರಿ.',
      reason_gender: 'ನಿಮ್ಮ ಲಿಂಗ ಈ ಯೋಜನೆಗೆ ಹೊಂದಿಕೆಯಾಗುತ್ತದೆ.',
      reason_income: 'ನಿಮ್ಮ ಕುಟುಂಬದ ಆದಾಯ ಈ ಯೋಜನೆಯ ಮಿತಿಯೊಳಗಿದೆ.',
      reason_general: 'ನಿಯಮಗಳ ಪರಿಶೀಲನೆಗೆ ಒಳಪಟ್ಟು ಅರ್ಹ ನಾಗರಿಕರಿಗೆ ಲಭ್ಯ.',
      scam_eyebrow: '02 — ಸ್ಪ್ಯಾಮ್ ಮತ್ತು ವಂಚನೆ ಪತ್ತೆ (LABLENS ನಿಂದ ಅಳವಡಿಸಲಾಗಿದೆ)',
      scam_title: 'ಅನುಮಾನಾಸ್ಪದ ಸಂದೇಶವನ್ನು ಪರಿಶೀಲಿಸಿ',
      scam_subtitle: 'SMS, WhatsApp ಅಥವಾ ಇತರ ಸಂದೇಶಗಳಲ್ಲಿ ಮೋಸದ ಚಿಹ್ನೆಗಳಿವೆಯೇ ಎಂದು ಇಂಟರ್ನೆಟ್ ಇಲ್ಲದೆಯೇ ಪರೀಕ್ಷಿಸಿ.',
      scam_label: 'ಸಂದೇಶದ ಪಠ್ಯ',
      scam_ph: 'ಅನುಮಾನಾಸ್ಪದ ಸಂದೇಶವನ್ನು ಇಲ್ಲಿ ಪೇಸ್ಟ್ ಮಾಡಿ...',
      scam_samples: 'ಮಾದರಿ ಪರೀಕ್ಷಿಸಿ:',
      sample_high: 'ನಕಲಿ PM ಯೋಜನೆ SMS',
      sample_safe: 'ಸಾಮಾನ್ಯ ಜ್ಞಾಪನೆ',
      btn_check_scam: 'ಸಂದೇಶ ಪರೀಕ್ಷಿಸಿ →',
      scam_history_title: 'ಇತ್ತೀಚಿನ ಪರೀಕ್ಷೆಗಳು (ಫೋನ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ)',
      scam_empty_title: 'ದಯವಿಟ್ಟು ಸಂದೇಶವನ್ನು ನಮೂದಿಸಿ',
      scam_empty_body: 'ಪರೀಕ್ಷಿಸಲು ಅನುಮಾನಾಸ್ಪದ ಸಂದೇಶವನ್ನು ಮೇಲೆ ಪೇಸ್ಟ್ ಮಾಡಿ.',
      verdict_danger: 'ಹೆಚ್ಚಿನ ವಂಚನೆ ಅಪಾಯ',
      verdict_warning: 'ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿದೆ',
      verdict_safe: 'ಸ್ಪಷ್ಟ ಅಪಾಯ ಚಿಹ್ನೆಗಳಿಲ್ಲ',
      found_signs: 'ಈ ಕೆಳಗಿನ ಎಚ್ಚರಿಕೆ ಚಿಹ್ನೆಗಳು ಕಂಡುಬಂದಿವೆ:',
      no_signs: 'ಸಂಚಯ ಸ್ಮಾರ್ಟ್ ಪರಿಶೀಲಿಸುವ ಸಾಮಾನ್ಯ ವಂಚನೆ ಚಿಹ್ನೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.',
      safety_reminder_title: 'ಸುರಕ್ಷತಾ ಸಲಹೆ:',
      safety_reminder: 'OTP, ಪಾಸ್‌ವರ್ಡ್ ಅಥವಾ ಪಿನ್ ಅನ್ನು ಯಾರಿಗೂ ಹೇಳಬೇಡಿ. ಹಣ ಪಾವತಿಸುವ ಮೊದಲು ಅಧಿಕೃತ .gov.in ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.',
      note_title: 'ಗಮನಿಸಿ:',
      note_body: 'LabLens ನಿಂದ ಅಳವಡಿಸಲಾಗಿದೆ: ಇದು ಸಾಮಾನ್ಯ ವಂಚನೆ ಚಿಹ್ನೆಗಳನ್ನು ಮಾತ್ರ ಪರೀಕ್ಷಿಸುತ್ತದೆ.',
      signs: {
        otp: 'ಸಂದೇಶವು OTP, ಪಾಸ್‌ವರ್ಡ್ ಅಥವಾ ಪಿನ್‌ನಂತಹ ರಹಸ್ಯ ಮಾಹಿತಿಯನ್ನು ಕೇಳುತ್ತಿದೆ.',
        payment: 'ಸಂದೇಶವು ಹಣ ಪಾವತಿಸಲು ಅಥವಾ ವರ್ಗಾವಣೆ ಮಾಡಲು ಕೇಳುತ್ತಿದೆ.',
        urgency: 'ಸಂದೇಶವು ಆತುರ ಅಥವಾ ಬೆದರಿಕೆಯ ಭಾಷೆಯನ್ನು ಬಳಸಿ ಒತ್ತಡ ಹೇರುತ್ತಿದೆ.',
        link: 'ಸಂದೇಶದಲ್ಲಿರುವ ಲಿಂಕ್ ಅಧಿಕೃತ .gov.in ಸರ್ಕಾರಿ ವೆಬ್‌ಸೈಟ್‌ಗೆ ಸೇರಿಲ್ಲ.',
        prize: 'ಸಂದೇಶವು ಬಹುಮಾನ ಅಥವಾ ಉಚಿತ ಹಣದ ಅವಾಸ್ತವಿಕ ಭರವಸೆ ನೀಡುತ್ತಿದೆ.',
        gov_claim: 'ಸಂದೇಶವು ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಬಗ್ಗೆ ಹೇಳುತ್ತಿದೆ — ಅಧಿಕೃತ ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.'
      }
    }
  };

  let schemes = [];
  let lastMatches = [];
  let lastUser = null;
  let lastBrowseAll = false;
  let lastScamAnalysis = null;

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

  function getSavedSchemes() {
    try {
      const list = JSON.parse(localStorage.getItem(SAVED_SCHEMES_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function setSavedSchemes(list) {
    try {
      localStorage.setItem(SAVED_SCHEMES_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  function toggleSaveScheme(schemeId) {
    let saved = getSavedSchemes();
    if (saved.includes(schemeId)) {
      saved = saved.filter(function (id) { return id !== schemeId; });
    } else {
      saved.push(schemeId);
    }
    setSavedSchemes(saved);
    renderSavedSchemesPanel();
    if (lastMatches.length || lastBrowseAll) {
      renderSchemeResults(lastMatches, lastUser, lastBrowseAll);
    }
  }

  function renderSavedSchemesPanel() {
    const panel = document.getElementById('saved-schemes-panel');
    const listEl = document.getElementById('saved-schemes-list');
    const savedIds = getSavedSchemes();
    if (!panel || !listEl) return;

    if (savedIds.length === 0 || schemes.length === 0) {
      panel.classList.add('hidden');
      return;
    }

    const matched = savedIds.map(function (id) {
      return schemes.find(function (s) { return s.id === id; });
    }).filter(Boolean);

    if (matched.length === 0) {
      panel.classList.add('hidden');
      return;
    }

    panel.classList.remove('hidden');
    listEl.innerHTML = matched.map(function (s) {
      return '<span class="saved-chip">' +
        escapeHtml(s.name) +
        '<button type="button" aria-label="Remove ' + escapeHtml(s.name) + '" data-remove-id="' + escapeHtml(s.id) + '">&times;</button>' +
      '</span>';
    }).join('');

    listEl.querySelectorAll('[data-remove-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        toggleSaveScheme(btn.getAttribute('data-remove-id'));
      });
    });
  }

  // Preserved LabLens view switching (exposed globally for inline handlers)
  window.showView = function showView(viewName) {
    const target = viewName === 'scam' ? 'scam' : 'schemes';
    document.querySelectorAll('.app-view').forEach(function (v) { v.classList.add('hidden'); });
    document.getElementById(target + '-view').classList.remove('hidden');

    const tabSchemes = document.getElementById('tab-schemes');
    const tabScam = document.getElementById('tab-scam');
    if (tabSchemes && tabScam) {
      tabSchemes.classList.toggle('active', target === 'schemes');
      tabSchemes.setAttribute('aria-selected', String(target === 'schemes'));
      tabScam.classList.toggle('active', target === 'scam');
      tabScam.setAttribute('aria-selected', String(target === 'scam'));
    }

    if (window.location.hash !== '#' + target) {
      history.replaceState(null, '', '#' + target);
    }

    document.querySelectorAll('[data-ss-nav]').forEach(function (link) {
      const navId = link.getAttribute('data-ss-nav');
      link.classList.toggle('active', navId === target);
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Load schemes: API -> local schemes.json -> cached localStorage
  function loadSchemes() {
    // Hydrate from cache immediately for instant offline feel
    try {
      const cached = JSON.parse(localStorage.getItem(SCHEMES_CACHE_KEY) || 'null');
      if (Array.isArray(cached) && cached.length > 0) {
        schemes = cached;
        renderSavedSchemesPanel();
      }
    } catch (e) {}

    return fetch('/api/schemes')
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('API unavailable')); })
      .then(function (data) {
        if (data && Array.isArray(data.schemes)) {
          schemes = data.schemes;
          localStorage.setItem(SCHEMES_CACHE_KEY, JSON.stringify(schemes));
          renderSavedSchemesPanel();
          return schemes;
        }
        throw new Error('Invalid API shape');
      })
      .catch(function () {
        return fetch('schemes.json')
          .then(function (r) { return r.json(); })
          .then(function (data) {
            if (Array.isArray(data)) {
              schemes = data;
              try { localStorage.setItem(SCHEMES_CACHE_KEY, JSON.stringify(schemes)); } catch (e) {}
              renderSavedSchemesPanel();
            }
            return schemes;
          })
          .catch(function () {
            return schemes;
          });
      });
  }

  // Preserved LabLens eligibility matching logic
  function findMatchingSchemes(user) {
    return schemes.filter(function (scheme) {
      const e = scheme.eligibility || {};
      if (e.occupation && !e.occupation.includes(user.occupation)) return false;
      if (e.maxAge && user.age > e.maxAge) return false;
      if (e.minAge && user.age < e.minAge) return false;
      if (e.gender && !e.gender.includes(user.gender)) return false;
      if (e.incomeBands && !e.incomeBands.includes(user.income)) return false;
      return true;
    });
  }

  function renderSchemeResults(matches, user, browseAll) {
    lastMatches = matches;
    lastUser = user;
    lastBrowseAll = Boolean(browseAll);

    const lang = getLang();
    const resultsSection = document.getElementById('results-section');
    const resultsContainer = document.getElementById('results-container');
    const heading = document.getElementById('results-heading');
    const subtitle = document.getElementById('results-subtitle');
    const benefitSummary = document.getElementById('benefit-summary');

    heading.textContent = browseAll ? t('results_all_title') : t('results_title');
    subtitle.textContent = browseAll ? t('results_all_subtitle') : t('results_subtitle');

    const totalBenefit = matches.reduce(function (sum, s) {
      return sum + (Number(s.benefitAmount) || 0);
    }, 0);

    if (totalBenefit > 0) {
      benefitSummary.innerHTML =
        '<span>' + escapeHtml(t('benefit_label')) + '</span>' +
        '<strong>₹' + totalBenefit.toLocaleString('en-IN') + ' ' + escapeHtml(t('per_year')) + '</strong>';
      benefitSummary.classList.remove('hidden');
    } else {
      benefitSummary.innerHTML = '';
      benefitSummary.classList.add('hidden');
    }

    const savedIds = getSavedSchemes();
    resultsContainer.innerHTML = '';

    if (matches.length === 0) {
      resultsContainer.innerHTML = '<div class="empty-msg">' + escapeHtml(t('no_matches')) + '</div>';
      resultsSection.classList.remove('hidden');
      return;
    }

    matches.forEach(function (scheme) {
      const reasons = [];
      const e = scheme.eligibility || {};
      if (!browseAll && user) {
        if (e.occupation) reasons.push(t('reason_occ') + ' ' + user.occupation);
        if (e.maxAge) reasons.push(t('reason_max_age').replace('{age}', user.age).replace('{max}', e.maxAge));
        if (e.minAge) reasons.push(t('reason_min_age').replace('{min}', e.minAge));
        if (e.gender) reasons.push(t('reason_gender'));
        if (e.incomeBands) reasons.push(t('reason_income'));
      }
      if (reasons.length === 0) reasons.push(t('reason_general'));

      const isSaved = savedIds.includes(scheme.id);
      const related = RELATED_TERMS[scheme.id];
      const learnLinkHtml = related
        ? '<a class="learn-pill-link" href="/Finance_explained/finance_explained_explanation.html?term=' +
          related.id + '&cat=' + related.cat + '&lang=' + lang + '">' +
          escapeHtml(related[lang]) + '</a>'
        : '';

      const card = document.createElement('article');
      card.className = 'scheme-card';
      card.innerHTML =
        '<div class="scheme-card-head">' +
          '<h3>' + escapeHtml(scheme.name) + '</h3>' +
          '<button type="button" class="save-scheme-btn' + (isSaved ? ' saved' : '') + '" data-save-id="' + escapeHtml(scheme.id) + '">' +
            escapeHtml(isSaved ? t('saved_scheme') : t('save_scheme')) +
          '</button>' +
        '</div>' +
        '<p>' + escapeHtml(scheme.benefit) + '</p>' +
        '<div class="why-qualify">' +
          '<strong>' + escapeHtml(t('why_qualify')) + '</strong>' +
          '<ul>' + reasons.map(function (r) { return '<li>' + escapeHtml(r) + '</li>'; }).join('') + '</ul>' +
        '</div>' +
        '<p><strong>' + escapeHtml(t('documents')) + '</strong> ' + escapeHtml((scheme.documents || []).join(', ')) + '</p>' +
        '<p><strong>' + escapeHtml(t('how_to_apply')) + '</strong> ' + escapeHtml(scheme.howToApply || '') + '</p>' +
        '<div class="verification-note"><strong>' + escapeHtml(t('important')) + '</strong> ' + escapeHtml(scheme.verificationNote || '') + '</div>' +
        '<div class="scheme-links">' +
          '<a href="' + escapeHtml(scheme.officialWebsite) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(t('official_website')) + '</a>' +
          learnLinkHtml +
        '</div>';

      card.querySelector('[data-save-id]').addEventListener('click', function () {
        toggleSaveScheme(scheme.id);
      });

      resultsContainer.appendChild(card);
    });

    resultsSection.classList.remove('hidden');
  }

  // Preserved LabLens scam warning detection logic
  function analyzeMessage(rawText) {
    const message = rawText.toLowerCase();
    const warningCodes = [];

    if (
      message.includes('otp') ||
      message.includes('one time password') ||
      message.includes('password') ||
      message.includes('pin')
    ) {
      warningCodes.push('otp');
    }

    if (
      message.includes('pay') ||
      message.includes('payment') ||
      message.includes('send money') ||
      message.includes('transfer') ||
      message.includes('fee') ||
      message.includes('processing charge')
    ) {
      warningCodes.push('payment');
    }

    if (
      message.includes('urgent') ||
      message.includes('immediately') ||
      message.includes('act now') ||
      message.includes('within 24 hours') ||
      message.includes('account will be blocked') ||
      message.includes('account will be closed')
    ) {
      warningCodes.push('urgency');
    }

    const links = message.match(/https?:\/\/[^\s]+/g);
    if (links) {
      let suspiciousLink = false;
      links.forEach(function (link) {
        try {
          const url = new URL(link);
          const hostname = url.hostname.toLowerCase();
          if (!hostname.endsWith('.gov.in') && hostname !== 'gov.in') {
            suspiciousLink = true;
          }
        } catch (err) {
          suspiciousLink = true;
        }
      });
      if (suspiciousLink) {
        warningCodes.push('link');
      }
    }

    if (
      message.includes('you won') ||
      message.includes('you have won') ||
      message.includes('free money') ||
      message.includes('guaranteed cash') ||
      message.includes('claim your prize') ||
      message.includes('lucky winner')
    ) {
      warningCodes.push('prize');
    }

    if (
      message.includes('government scheme') ||
      message.includes('government grant') ||
      message.includes('pm scheme') ||
      message.includes('ministry') ||
      message.includes('aadhaar update')
    ) {
      warningCodes.push('gov_claim');
    }

    let level = 'safe';
    if (warningCodes.length >= 3) level = 'danger';
    else if (warningCodes.length >= 1) level = 'warning';

    return { level: level, warningCodes: warningCodes };
  }

  function renderScamResult(analysis) {
    lastScamAnalysis = analysis;
    const result = document.getElementById('scam-result');
    const lang = getLang();
    const signsDict = (I18N[lang] && I18N[lang].signs) || I18N.en.signs;

    if (!analysis) {
      result.innerHTML =
        '<div class="scam-result warning">' +
          '<h3>' + escapeHtml(t('scam_empty_title')) + '</h3>' +
          '<p>' + escapeHtml(t('scam_empty_body')) + '</p>' +
        '</div>';
      result.classList.remove('hidden');
      return;
    }

    const verdictKey = analysis.level === 'danger' ? 'verdict_danger' : analysis.level === 'warning' ? 'verdict_warning' : 'verdict_safe';
    const signsList = analysis.warningCodes.map(function (c) {
      return '<li>' + escapeHtml(signsDict[c] || c) + '</li>';
    }).join('');

    result.innerHTML =
      '<div class="scam-result ' + analysis.level + '">' +
        '<h3>' + escapeHtml(t(verdictKey)) + '</h3>' +
        '<p>' + escapeHtml(analysis.warningCodes.length > 0 ? t('found_signs') : t('no_signs')) + '</p>' +
        (signsList ? '<ul>' + signsList + '</ul>' : '') +
        '<div class="scam-advice">' +
          '<strong>' + escapeHtml(t('safety_reminder_title')) + '</strong> ' + escapeHtml(t('safety_reminder')) +
          '<br><br>' +
          '<strong>' + escapeHtml(t('note_title')) + '</strong> ' + escapeHtml(t('note_body')) +
        '</div>' +
      '</div>';
    result.classList.remove('hidden');
  }

  function getScamHistory() {
    try {
      const list = JSON.parse(localStorage.getItem(SCAM_HISTORY_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function saveScamHistoryEntry(snippet, level) {
    const history = getScamHistory();
    history.unshift({
      snippet: snippet.trim().slice(0, 90),
      level: level,
      at: new Date().toLocaleDateString('en-IN')
    });
    try {
      localStorage.setItem(SCAM_HISTORY_KEY, JSON.stringify(history.slice(0, 6)));
    } catch (e) {}
    renderScamHistory();
  }

  function renderScamHistory() {
    const section = document.getElementById('scam-history-section');
    const listEl = document.getElementById('scam-history-list');
    const history = getScamHistory();
    if (!section || !listEl) return;

    if (history.length === 0) {
      section.classList.add('hidden');
      return;
    }

    section.classList.remove('hidden');
    listEl.innerHTML = history.map(function (item) {
      const verdictKey = item.level === 'danger' ? 'verdict_danger' : item.level === 'warning' ? 'verdict_warning' : 'verdict_safe';
      return '<div class="scam-history-item">' +
        '<span class="scam-history-snippet">' + escapeHtml(item.snippet) + '</span>' +
        '<span class="risk-tag ' + escapeHtml(item.level) + '">' + escapeHtml(t(verdictKey)) + '</span>' +
      '</div>';
    }).join('');
  }

  function saveProfile(user) {
    try {
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(user));
    } catch (e) {}
  }

  function restoreProfile() {
    try {
      const p = JSON.parse(localStorage.getItem(PROFILE_CACHE_KEY) || 'null');
      if (!p) return null;
      if (p.age) document.getElementById('age').value = p.age;
      if (p.state) document.getElementById('state').value = p.state;
      if (p.income) document.getElementById('income').value = p.income;
      if (p.occupation) document.getElementById('occupation').value = p.occupation;
      if (p.category) document.getElementById('category').value = p.category;
      if (p.gender) document.getElementById('gender').value = p.gender;
      return p;
    } catch (e) {
      return null;
    }
  }

  function applyLanguage() {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const key = el.getAttribute('data-i18n');
      el.textContent = t(key);
    });
    const ageInput = document.getElementById('age');
    if (ageInput) ageInput.placeholder = t('ph_age');
    const scamInput = document.getElementById('scam-message');
    if (scamInput) scamInput.placeholder = t('scam_ph');

    if (lastMatches.length || lastBrowseAll) {
      renderSchemeResults(lastMatches, lastUser, lastBrowseAll);
    }
    if (lastScamAnalysis) {
      renderScamResult(lastScamAnalysis);
    }
    renderScamHistory();
  }

  function init() {
    const initialView = window.location.hash === '#scam' ? 'scam' : 'schemes';
    window.showView(initialView);

    const savedProfile = restoreProfile();
    renderScamHistory();

    loadSchemes().then(function () {
      if (savedProfile && savedProfile.age && savedProfile.occupation) {
        renderSchemeResults(findMatchingSchemes(savedProfile), savedProfile, false);
      }
    });

    document.getElementById('eligibility-form').addEventListener('submit', function (event) {
      event.preventDefault();
      const user = {
        age: Number(document.getElementById('age').value),
        state: document.getElementById('state').value,
        income: document.getElementById('income').value,
        occupation: document.getElementById('occupation').value,
        category: document.getElementById('category').value,
        gender: document.getElementById('gender').value
      };
      saveProfile(user);
      renderSchemeResults(findMatchingSchemes(user), user, false);
    });

    document.getElementById('show-all-schemes-btn').addEventListener('click', function () {
      renderSchemeResults(schemes.slice(), null, true);
    });

    document.getElementById('clear-saved-schemes-btn').addEventListener('click', function () {
      setSavedSchemes([]);
      renderSavedSchemesPanel();
      if (lastMatches.length || lastBrowseAll) {
        renderSchemeResults(lastMatches, lastUser, lastBrowseAll);
      }
    });

    document.getElementById('check-scam-btn').addEventListener('click', function () {
      const raw = document.getElementById('scam-message').value;
      if (raw.trim() === '') {
        renderScamResult(null);
        return;
      }
      const analysis = analyzeMessage(raw);
      renderScamResult(analysis);
      saveScamHistoryEntry(raw, analysis.level);
    });

    document.getElementById('clear-scam-btn').addEventListener('click', function () {
      document.getElementById('scam-message').value = '';
      document.getElementById('scam-result').classList.add('hidden');
      lastScamAnalysis = null;
    });

    document.getElementById('clear-scam-history-btn').addEventListener('click', function () {
      try { localStorage.removeItem(SCAM_HISTORY_KEY); } catch (e) {}
      renderScamHistory();
    });

    document.querySelectorAll('[data-sample]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const type = btn.getAttribute('data-sample');
        const box = document.getElementById('scam-message');
        if (type === 'high') {
          box.value = 'URGENT: You won ₹25,000 under PM Scheme! Share your OTP and pay ₹199 processing charge immediately at http://claim-free-pm-cash.xyz';
        } else {
          box.value = 'Reminder: Your cooperative dairy milk payout statement is ready at the village branch. Please bring your passbook during working hours.';
        }
        const analysis = analyzeMessage(box.value);
        renderScamResult(analysis);
        saveScamHistoryEntry(box.value, analysis.level);
      });
    });

    window.addEventListener('hashchange', function () {
      if (window.location.hash === '#scam') window.showView('scam');
      else if (window.location.hash === '#schemes') window.showView('schemes');
    });

    window.addEventListener('sanchaya:langchange', applyLanguage);
    applyLanguage();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
