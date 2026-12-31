/* ==========================================================================
   app.js — Calisthenics Telegram Mini App (Persian / English)
   - Telegram WebApp integration (ready, expand, themeParams, HapticFeedback,
     BackButton, initDataUnsafe.user.first_name, CloudStorage sync)
   - 5 tabs: امروز Today | برنامه Plan & Roadmap | رکوردها Records | استریک Streak | مراقبت Care
   - v1.1 onboarding: body profile (gender/age/height/weight + BMI), 5 core tests,
     schedule + optional 6-zone injury care; biometric scoring; 6-zone safe swaps
   - rest timer, daily streak + 28-day heatmap
   - localStorage first + safe Telegram CloudStorage sync wrapper
   ========================================================================== */
(function () {
  'use strict';

  var BY = window.CAL_EX_BY_ID;
  var EX = window.CAL_EXERCISES;
  var P = window.CalProgram;
  var Anim = window.CalAnim;
  var CATS = window.CAL_CATEGORIES;

  /* --------------------------------- icons --------------------------------- */
  var ICON = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M8 5.2v13.6L19 12z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M8.5 5v14M15.5 5v14"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
    lock: '<svg class="tce-lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17z"/></svg>'
  };

  /* -------------------------------- utilities ------------------------------- */
  function fa(v) { return String(v).replace(/[0-9]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[+d]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function dateKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayKey() { return dateKey(new Date()); }
  function parseKey(k) { var a = k.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function addDays(k, n) { var d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); }
  var WD_FA = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
  var WD_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
  function faDow(k) { return (parseKey(k).getDay() + 1) % 7; } // 0 = شنبه ... 6 = جمعه
  function isoWeekKey(k) {
    var d = parseKey(k);
    var t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var dayNum = (t.getDay() + 6) % 7; // Mon=0
    t.setDate(t.getDate() - dayNum + 3); // Thursday of the ISO week
    var firstThu = new Date(t.getFullYear(), 0, 4);
    var fday = (firstThu.getDay() + 6) % 7;
    firstThu.setDate(firstThu.getDate() - fday + 3);
    var week = 1 + Math.round((t - firstThu) / (7 * 86400000));
    return t.getFullYear() + '-W' + pad2(week);
  }
  function fmtTime(ms) {
    var total = Math.max(0, Math.ceil(ms / 1000));
    var m = Math.floor(total / 60), s = total % 60;
    return fa(m + ':' + (s < 10 ? '0' : '') + s);
  }

  /* ----------------------------- Telegram WebApp ---------------------------- */
  function tgTry(fn, fallback) {
    try { var r = fn(); return r === undefined ? fallback : r; } catch (e) { return fallback; }
  }
  function getTG() {
    return (window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;
  }
  var tg = getTG();
  function haptic(kind) {
    tgTry(function () {
      var T = getTG(); if (!T || !T.HapticFeedback) return;
      if (kind === 'success') T.HapticFeedback.notificationOccurred('success');
      else if (kind === 'error') T.HapticFeedback.notificationOccurred('error');
      else if (kind === 'warning') T.HapticFeedback.notificationOccurred('warning');
      else if (kind === 'select') T.HapticFeedback.selectionChanged();
      else T.HapticFeedback.impactOccurred(kind || 'light');
    });
  }
  function applyTelegramChrome() {
    var T = getTG();
    if (!T) return;
    tgTry(function () { T.ready && T.ready(); });
    tgTry(function () { T.expand && T.expand(); });
    tgTry(function () { T.setHeaderColor && T.setHeaderColor('#080E14'); });
    tgTry(function () { T.setBackgroundColor && T.setBackgroundColor('#080E14'); });
    // subtle themeParams adaptation: only adopt a dark bg_color if Telegram provides one
    tgTry(function () {
      var bg = T.themeParams && T.themeParams.bg_color;
      if (bg && /^#([0-9a-f]{6})$/i.test(bg)) {
        var r = parseInt(bg.slice(1, 3), 16), g = parseInt(bg.slice(3, 5), 16), b = parseInt(bg.slice(5, 7), 16);
        var lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum < 0.2) {
          document.documentElement.style.setProperty('--bg', bg);
          document.body.style.background = 'radial-gradient(620px 430px at 88% -8%, rgba(25,226,139,0.13), transparent 62%), radial-gradient(520px 380px at 4% 2%, rgba(25,226,139,0.05), transparent 60%), ' + bg;
        }
      }
    });
    tgTry(function () {
      T.BackButton && T.BackButton.onClick(function () { handleBack(); });
    });
    tgTry(function () {
      T.onEvent && T.onEvent('themeChanged', applyTelegramChrome);
    });
  }
  function userName() {
    var T = getTG();
    var u = tgTry(function () { return T && T.initDataUnsafe && T.initDataUnsafe.user; }, null);
    return (u && u.first_name) ? String(u.first_name) : '';
  }

  /* ------------------------------ state & storage --------------------------- */
  var KEY = 'calisthenics_tg_v1';
  var DEFAULT_SETTINGS = { autoRest: true, sound: true, supersets: true };
  var FEAT = window.CalFeatures;
  var CLOUD_CHUNK = 3400, CLOUD_MAX_CHUNKS = 30;

  function defaultState() {
    return {
      v: 3, profile: null, plan: null, logs: {}, settings: Object.assign({}, DEFAULT_SETTINGS), freezes: [], onboardedAt: null,
      records: {}, exNotes: {}, adaptive: {},
      deload: { active: false, startedAt: null, lastDeloadAt: null },
      customRoutines: [], activeRoutine: null, activeRoutineDay: null
    };
  }
  function planOpts(st) {
    st = st || state || {};
    return { deload: !!(st.deload && st.deload.active), adaptive: st.adaptive || {}, supersets: true };
  }
  function normSet(s) {
    var load = (s.load === 'kg' || s.load === 'band') ? s.load : 'bw';
    var v = (s.v === null || s.v === undefined || s.v === '' || isNaN(+s.v)) ? null : Math.max(0, Math.round(+s.v));
    var rpe = (s.rpe !== null && s.rpe !== undefined && +s.rpe >= 6 && +s.rpe <= 10) ? Math.round(+s.rpe) : null;
    return {
      type: (s.type === 'warm' || s.type === 'fail') ? s.type : 'main',
      v: v,
      load: load,
      kg: load === 'kg' ? Math.max(0, Math.round(+s.kg || 0)) : 0,
      band: load === 'band' ? (['light', 'medium', 'heavy'].indexOf(s.band) !== -1 ? s.band : 'medium') : null,
      rpe: rpe,
      at: s.at || null,
      legacy: !!s.legacy
    };
  }
  function normalizeLogs(logs) {
    var out = {};
    if (!logs || typeof logs !== 'object') return out;
    Object.keys(logs).forEach(function (k) {
      var lg = logs[k]; if (!lg || typeof lg !== 'object') return;
      var o = Object.assign({}, lg);
      o.counts = (lg.counts && typeof lg.counts === 'object') ? Object.assign({}, lg.counts) : {};
      o.sets = (lg.sets && typeof lg.sets === 'object') ? {} : {};
      Object.keys(o.counts).forEach(function (id) { o.counts[id] = Math.max(0, Math.round(+o.counts[id] || 0)); });
      var srcSets = (lg.sets && typeof lg.sets === 'object') ? lg.sets : {};
      Object.keys(srcSets).forEach(function (id) {
        if (!Array.isArray(srcSets[id])) return;
        o.sets[id] = srcSets[id].filter(function (s) { return s && typeof s === 'object'; }).map(normSet);
        o.counts[id] = o.sets[id].length;
      });
      // v1.0–v1.2 migration: counts exist but no per-set detail → synthesize honest 'legacy' rows (value unknown)
      Object.keys(o.counts).forEach(function (id) {
        var n = o.counts[id];
        if (!Array.isArray(o.sets[id])) o.sets[id] = [];
        while (o.sets[id].length < n) o.sets[id].push({ type: 'main', v: null, load: 'bw', kg: 0, band: null, rpe: null, at: null, legacy: true });
        if (o.sets[id].length > n) o.counts[id] = o.sets[id].length;
      });
      out[k] = o;
    });
    return out;
  }
  function normalizeRoutine(r) {
    var items = [];
    (r.items || []).forEach(function (it) {
      if (!it || !BY[it.id]) return;
      if (items.some(function (x) { return x.id === it.id; })) return;
      var ex = BY[it.id];
      var o = { id: it.id, sets: clamp(Math.round(+it.sets || 3), 1, 10), rest: clamp(Math.round(+it.rest || ex.rest_s || 60), 10, 600) };
      if (ex.is_hold || (it.hold !== undefined && it.hold !== null)) o.hold = clamp(Math.round(+it.hold || 15), 1, 600);
      else o.reps = clamp(Math.round(+it.reps || 8), 1, 200);
      if (it.ss === 'A' || it.ss === 'B') o.ss = it.ss;
      items.push(o);
    });
    return { id: String(r.id), name: String(r.name || 'روتین دلخواه').slice(0, 60), createdAt: r.createdAt || Date.now(), updatedAt: r.updatedAt || null, items: items.slice(0, 20) };
  }
  function normalizeState(s) {
    var d = defaultState();
    if (!s || typeof s !== 'object') return d;
    var prof = s.profile ? P.normalizeProfile(s.profile) : null;
    var logs = normalizeLogs(s.logs);
    var settings = Object.assign({}, DEFAULT_SETTINGS, s.settings || {});
    var deload = Object.assign({ active: false, startedAt: null, lastDeloadAt: null }, s.deload || {});
    if (!deload.lastDeloadAt) deload.lastDeloadAt = s.onboardedAt || null;
    var st = {
      v: 3,
      profile: prof,
      plan: null,
      logs: logs,
      settings: settings,
      freezes: Array.isArray(s.freezes) ? s.freezes.slice() : [],
      onboardedAt: s.onboardedAt || null,
      records: (s.records && typeof s.records === 'object') ? s.records : {},
      exNotes: (s.exNotes && typeof s.exNotes === 'object') ? s.exNotes : {},
      adaptive: (s.adaptive && typeof s.adaptive === 'object') ? s.adaptive : {},
      deload: deload,
      customRoutines: Array.isArray(s.customRoutines) ? s.customRoutines.filter(function (r) { return r && r.id && Array.isArray(r.items); }).map(normalizeRoutine) : [],
      activeRoutine: s.activeRoutine || null,
      activeRoutineDay: s.activeRoutineDay || null
    };
    if (st.activeRoutine && !st.customRoutines.some(function (r) { return r.id === st.activeRoutine; })) { st.activeRoutine = null; st.activeRoutineDay = null; }
    var planFresh = !!(s.plan && s.plan.v === '1.4' && s.plan.care && (!!s.plan.deload === !!st.deload.active));
    st.plan = planFresh ? s.plan : (prof ? P.generate(prof, planOpts(st)) : null);
    return st;
  }
  function loadLocalState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        var norm = normalizeState(parsed);
        if (parsed && (parsed.v !== 3 || (parsed.profile && parsed.profile.v !== '1.4'))) {
          try { localStorage.setItem(KEY, JSON.stringify(norm)); } catch (e2) {}
        }
        return norm;
      }
    } catch (e) {}
    return null;
  }
  function cloudOk(T) {
    if (!T || !T.CloudStorage) return false;
    try {
      if (T.isVersionAtLeast && !T.isVersionAtLeast('6.9')) return false;
      if (T.platform === 'unknown') return false;
    } catch (e) { return false; }
    return true;
  }
  var cloudTimer = null;
  function cloudSync(json) {
    tgTry(function () {
      var T = getTG(); if (!cloudOk(T)) return;
      var n = Math.max(1, Math.ceil(json.length / CLOUD_CHUNK));
      if (n > CLOUD_MAX_CHUNKS) return; // too large for CloudStorage — full history stays safe in localStorage
      T.CloudStorage.setItem(KEY + ':n', String(n), function () {});
      for (var i = 0; i < n; i++) {
        T.CloudStorage.setItem(KEY + ':' + i, json.slice(i * CLOUD_CHUNK, (i + 1) * CLOUD_CHUNK), function () {});
      }
      for (var j = n; j < CLOUD_MAX_CHUNKS; j++) T.CloudStorage.removeItem(KEY + ':' + j, function () {});
    });
  }
  function saveState() {
    var json = JSON.stringify(state);
    try { localStorage.setItem(KEY, json); } catch (e) {}
    if (cloudTimer) clearTimeout(cloudTimer);
    cloudTimer = setTimeout(function () { cloudSync(json); }, 900);
  }
  function applyCloudJson(val) {
    try {
      var cloud = normalizeState(JSON.parse(val));
      if (cloud.profile && !state.profile) {
        state = cloud;
        FEAT.seedRecords(state);
        try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
        ui.selectedDay = faDow(todayKey());
        renderAll();
      }
    } catch (e) {}
  }
  function tryCloudHydrate() {
    tgTry(function () {
      var T = getTG();
      if (!cloudOk(T)) return;
      T.CloudStorage.getItem(KEY + ':n', function (err, nStr) {
        var n = err ? 0 : parseInt(nStr || '0', 10);
        if (n > 0 && n <= CLOUD_MAX_CHUNKS) {
          var parts = new Array(n), left = n, failed = false;
          for (var i = 0; i < n; i++) (function (idx) {
            T.CloudStorage.getItem(KEY + ':' + idx, function (e2, v) {
              if (e2 || v === null || v === undefined) failed = true; else parts[idx] = v;
              left--;
              if (left === 0 && !failed) applyCloudJson(parts.join(''));
            });
          })(i);
        } else {
          T.CloudStorage.getItem(KEY, function (e3, v) { if (!e3 && v) applyCloudJson(v); });
        }
      });
    });
  }

  var state = loadLocalState() || defaultState();
  function regeneratePlan() { if (state.profile) state.plan = P.generate(state.profile, planOpts(state)); }
  if (state.profile && !state.plan) regeneratePlan();
  if (state.profile) FEAT.seedRecords(state);

  var ui = {
    tab: 'today',
    selectedDay: null,
    planOpenDay: null,
    tierOpen: null,
    resetConfirm: false,
    advOpen: false,
    sheet: null,
    onb: null,
    // v1.3
    expand: {},
    drafts: {},
    // v1.4
    todayOpen: null,
    todayFilter: 'all',
    focus: null,
    focusPop: null,
    focusPaused: false,
    timerTab: null,
    planSeg: 'weekly',
    skillOpen: null,
    routineDraft: null,
    routineSearch: '',
    routineDel: null,
    chartEx: null,
    feedback: null,
    backupExport: null,
    importCandidate: null,
    shareData: null
  };

  /* --------------------------------- audio ---------------------------------- */
  var audioCtx = null;
  function ensureAudio() {
    try {
      if (!audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) {}
  }
  function chime() {
    if (!state.settings.sound) return;
    try {
      ensureAudio();
      if (!audioCtx) return;
      var t = audioCtx.currentTime;
      [880, 1174.7, 1568].forEach(function (f, i) {
        var o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        var st = t + i * 0.17;
        g.gain.setValueAtTime(0.0001, st);
        g.gain.exponentialRampToValueAtTime(0.22, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 0.34);
        o.connect(g); g.connect(audioCtx.destination);
        o.start(st); o.stop(st + 0.38);
      });
    } catch (e) {}
  }
  function beep(freq, dur, vol) {
    if (!state.settings.sound) return;
    try {
      ensureAudio();
      if (!audioCtx) return;
      var t = audioCtx.currentTime;
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = freq || 880;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.12));
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t); o.stop(t + (dur || 0.12) + 0.02);
    } catch (e) {}
  }

  /* ---------------------------------- timer --------------------------------- */
  var timer = { active: false, running: false, finished: false, totalMs: 0, remainingMs: 0, endAt: 0, preset: 60, next: null };
  var TBAR_R = 17, TMOD_R = 94;
  var TBAR_C = 2 * Math.PI * TBAR_R, TMOD_C = 2 * Math.PI * TMOD_R;

  function startTimer(sec, next) {
    sec = clamp(Math.round(sec || 60), 5, 600);
    if (suite.active) {
      suite.active = false; suite.running = false; suite.finished = false; suite.mode = null; suite.onDone = null; suite.cdLeft = 0;
      renderSuiteBar();
    }
    timer.active = true; timer.running = true; timer.finished = false;
    timer.totalMs = sec * 1000; timer.remainingMs = sec * 1000;
    timer.endAt = Date.now() + sec * 1000; timer.preset = sec;
    timer.next = next || null;
    ensureAudio();
    renderTimerBarHost();
    if (ui.sheet && ui.sheet.type === 'timer') rebuildTimerModal();
  }
  function timerPause() {
    if (!timer.active) return;
    if (timer.finished) { startTimer(timer.preset || 60, timer.next); return; }
    if (timer.running) {
      timer.remainingMs = Math.max(0, timer.endAt - Date.now());
      timer.running = false;
    } else {
      if (timer.remainingMs <= 0) timer.remainingMs = 1000;
      timer.endAt = Date.now() + timer.remainingMs;
      timer.running = true;
    }
    renderTimerBarHost();
    if (ui.sheet && ui.sheet.type === 'timer') rebuildTimerModal();
  }
  function timerAdjust(deltaSec) {
    if (!timer.active) return;
    var delta = deltaSec * 1000;
    if (timer.finished) return;
    if (timer.running) {
      timer.endAt += delta;
      timer.remainingMs = Math.max(0, timer.endAt - Date.now());
    } else {
      timer.remainingMs = Math.max(0, timer.remainingMs + delta);
    }
    if (timer.remainingMs > timer.totalMs) timer.totalMs = timer.remainingMs;
    if (timer.remainingMs <= 0) { finishTimer(); return; }
    renderTimerBarHost();
    if (ui.sheet && ui.sheet.type === 'timer') rebuildTimerModal();
  }
  function stopTimer() {
    timer.active = false; timer.running = false; timer.finished = false;
    timer.remainingMs = 0; timer.totalMs = 0; timer.next = null;
    renderTimerBarHost(); updateFocusLive();
    if (ui.sheet && ui.sheet.type === 'timer') closeSheet();
  }
  function finishTimer() {
    timer.remainingMs = 0; timer.running = false; timer.finished = true;
    chime(); haptic('success');
    renderTimerBarHost();
    if (ui.sheet && ui.sheet.type === 'timer') rebuildTimerModal();
  }
  function timerTick() {
    if (!timer.active) return;
    if (timer.running && !timer.finished) {
      var rem = timer.endAt - Date.now();
      if (rem <= 0) { finishTimer(); return; }
      timer.remainingMs = rem;
    }
    updateTimerLiveUI();
  }
  function updateTimerLiveUI() {
    if (!timer.active) return;
    var rem = Math.max(0, timer.remainingMs);
    var txt = fmtTime(rem);
    var el = document.getElementById('tbarTime'); if (el) el.textContent = txt;
    var cn = document.getElementById('timerChipNum'); if (cn) cn.textContent = txt;
    var pct = timer.totalMs ? clamp(rem / timer.totalMs, 0, 1) : 0;
    var r1 = document.getElementById('tbarRingFg'); if (r1) r1.setAttribute('stroke-dashoffset', ((1 - pct) * TBAR_C).toFixed(1));
    var tm = document.getElementById('tmTime'); if (tm) tm.textContent = txt;
    var r2 = document.getElementById('tmRingFg'); if (r2) r2.setAttribute('stroke-dashoffset', ((1 - pct) * TMOD_C).toFixed(1));
    var sub = document.getElementById('tmSub');
    if (sub) sub.textContent = timer.finished ? 'وقت تمرینه! 💪' : (timer.running ? 'در حال شمارش' : 'متوقف شده');
    var rw = document.getElementById('tmRing'); if (rw) rw.classList.toggle('done', !!timer.finished);
    updateFocusLive();
  }
  function renderTimerBarHost() {
    var host = document.getElementById('timerBarHost');
    var chip = document.getElementById('timerChip');
    document.body.classList.toggle('has-timer', !!(timer.active || suite.active));
    if (chip) chip.hidden = !(timer.active || suite.active);
    if (!timer.active) { host.innerHTML = ''; return; }
    var rem = Math.max(0, timer.remainingMs);
    var pct = timer.totalMs ? clamp(rem / timer.totalMs, 0, 1) : 0;
    var label = timer.finished ? 'وقت تمرینه! 💪' : (timer.running ? 'تایمر استراحت' : 'تایمر متوقف شد');
    var nextTxt = timer.next ? (timer.next.sub + ': ' + timer.next.fa) : 'بعدی: پایان تمرین امروز 🎉';
    host.innerHTML = '<button class="timer-bar' + (timer.finished ? ' finished' : '') + '" data-action="open-timer" aria-label="باز کردن تایمر استراحت">' +
      '<span class="tbar-ring"><svg viewBox="0 0 44 44"><circle class="tr-bg" cx="22" cy="22" r="' + TBAR_R + '"/><circle class="tr-fg" id="tbarRingFg" cx="22" cy="22" r="' + TBAR_R + '" stroke-dasharray="' + TBAR_C.toFixed(1) + '" stroke-dashoffset="' + ((1 - pct) * TBAR_C).toFixed(1) + '"/></svg></span>' +
      '<span class="tbar-txt"><span class="tbar-title">' + label + '</span><span class="tbar-next">' + esc(nextTxt) + '</span></span>' +
      '<span class="tbar-time" id="tbarTime">' + fmtTime(rem) + '</span>' +
      '</button>';
    var cn = document.getElementById('timerChipNum'); if (cn) cn.textContent = fmtTime(rem);
  }

  /* --------------------------- v1.3 timer suite engine ---------------------- */
  /* Modes: hold (3-2-1 countdown + live ring), emom (interval x rounds), tabata (work/rest x rounds).
     All three run on an absolute timeline so pause/resume never drifts. */
  var SUITE_CIRC = 2 * Math.PI * 94;
  var suite = {
    active: false, mode: null, running: false, finished: false,
    totalMs: 0, startedAt: 0, elapsedAtPause: 0, elapsedMs: 0, remainingMs: 0,
    cdLeft: 0, cdEndAt: 0, cdLast: 0,
    intervalMs: 60000, rounds: 10, round: 0,
    work: 20000, rest: 10000, phase: 'work', phaseRemainMs: 0, phaseTotalMs: 20000,
    lastRound: 0, lastPhaseKey: '',
    label: '', hint: '', onDone: null,
    cfg: { holdSec: 30, emomInterval: 60, emomRounds: 10, tabataWork: 20, tabataRest: 10, tabataRounds: 8 }
  };
  function resetRestTimer() {
    timer.active = false; timer.running = false; timer.finished = false;
    timer.remainingMs = 0; timer.totalMs = 0; timer.next = null;
    renderTimerBarHost();
  }
  function suiteStop() {
    suite.active = false; suite.running = false; suite.finished = false; suite.mode = null;
    suite.onDone = null; suite.cdLeft = 0; suite.elapsedMs = 0; suite.remainingMs = 0; suite.lastRound = 0; suite.lastPhaseKey = '';
    renderSuiteBar(); updateHeaderChips(); updateFocusLive();
    if (ui.sheet && ui.sheet.type === 'timer') refreshTimerSheet();
  }
  function suiteStartHold(sec, opts) {
    opts = opts || {};
    resetRestTimer();
    sec = clamp(Math.round(sec || 30), 3, 600);
    suite.active = true; suite.mode = 'hold'; suite.finished = false; suite.running = false;
    suite.totalMs = sec * 1000; suite.elapsedMs = 0; suite.remainingMs = suite.totalMs;
    suite.label = opts.label || 'تایمر نگه‌داشت'; suite.hint = opts.hint || '';
    suite.onDone = opts.onDone || null; suite.cfg.holdSec = sec;
    suite.cdLeft = 3; suite.cdEndAt = Date.now() + 3000; suite.cdLast = 3;
    beep(640, 0.12, 0.18); haptic('light');
    renderSuiteBar(); updateHeaderChips();
    if (ui.sheet && ui.sheet.type === 'timer') refreshTimerSheet();
  }
  function suiteBeginWork() {
    suite.running = true; suite.finished = false;
    suite.startedAt = Date.now();
    suite.phaseTotalMs = suite.totalMs;
    beep(1040, 0.22, 0.24); haptic('success');
  }
  function suiteStartEmom(intervalSec, rounds) {
    resetRestTimer();
    suite.active = true; suite.mode = 'emom'; suite.finished = false; suite.running = true;
    suite.intervalMs = clamp(Math.round(intervalSec || 60), 10, 600) * 1000;
    suite.rounds = clamp(Math.round(rounds || 10), 1, 60);
    suite.round = 1; suite.lastRound = 1; suite.lastPhaseKey = '';
    suite.label = 'EMOM'; suite.onDone = null;
    suite.cfg.emomInterval = suite.intervalMs / 1000; suite.cfg.emomRounds = suite.rounds;
    suite.totalMs = suite.intervalMs * suite.rounds;
    suite.startedAt = Date.now(); suite.phaseTotalMs = suite.intervalMs; suite.phaseRemainMs = suite.intervalMs;
    beep(880, 0.2, 0.24); haptic('success');
    renderSuiteBar(); updateHeaderChips();
    if (ui.sheet && ui.sheet.type === 'timer') refreshTimerSheet();
  }
  function suiteStartTabata(workSec, restSec, rounds) {
    resetRestTimer();
    suite.active = true; suite.mode = 'tabata'; suite.finished = false; suite.running = true;
    suite.work = clamp(Math.round(workSec || 20), 5, 120) * 1000;
    suite.rest = clamp(Math.round(restSec || 10), 5, 120) * 1000;
    suite.rounds = clamp(Math.round(rounds || 8), 1, 30);
    suite.round = 1; suite.phase = 'work'; suite.lastPhaseKey = '1work';
    suite.label = 'تابانا'; suite.onDone = null;
    suite.cfg.tabataWork = suite.work / 1000; suite.cfg.tabataRest = suite.rest / 1000; suite.cfg.tabataRounds = suite.rounds;
    suite.totalMs = (suite.work + suite.rest) * suite.rounds;
    suite.startedAt = Date.now(); suite.phaseTotalMs = suite.work; suite.phaseRemainMs = suite.work;
    beep(880, 0.2, 0.24); haptic('success');
    renderSuiteBar(); updateHeaderChips();
    if (ui.sheet && ui.sheet.type === 'timer') refreshTimerSheet();
  }
  function suitePause() {
    if (!suite.active) return;
    if (suite.finished) { suiteStop(); return; }
    if (suite.cdLeft > 0) { suiteStop(); return; }
    if (suite.running) {
      suite.elapsedAtPause = Math.min(suite.totalMs, Date.now() - suite.startedAt);
      suite.running = false;
    } else {
      suite.startedAt = Date.now() - suite.elapsedAtPause;
      suite.running = true;
    }
    renderSuiteBar();
    if (ui.sheet && ui.sheet.type === 'timer') refreshTimerSheet();
  }
  function suiteFinish() {
    suite.running = false; suite.finished = true; suite.remainingMs = 0;
    suite.elapsedMs = suite.mode === 'hold' ? suite.totalMs : suite.totalMs;
    chime(); haptic('success');
    var cb = suite.onDone; suite.onDone = null;
    if (cb) { try { cb(Math.round(suite.elapsedMs / 1000)); } catch (e) {} }
    renderSuiteBar(); updateHeaderChips();
    if (ui.sheet && ui.sheet.type === 'timer') refreshTimerSheet();
  }
  function suiteEndHoldEarly() {
    if (!suite.active || suite.mode !== 'hold') return;
    if (suite.cdLeft > 0) { suiteStop(); return; }
    var elapsed = suite.running ? Math.min(suite.totalMs, Date.now() - suite.startedAt) : suite.elapsedAtPause;
    elapsed = Math.max(1, Math.round(elapsed / 1000));
    suite.running = false; suite.finished = true; suite.elapsedMs = elapsed * 1000; suite.remainingMs = 0;
    beep(880, 0.18, 0.22); haptic('success');
    var cb = suite.onDone; suite.onDone = null;
    if (cb) { try { cb(elapsed); } catch (e) {} }
    renderSuiteBar(); updateHeaderChips();
    if (ui.sheet && ui.sheet.type === 'timer') refreshTimerSheet();
  }
  function suiteInfo() {
    var now = Date.now();
    if (!suite.active) return null;
    if (suite.cdLeft > 0) {
      var left = Math.max(1, Math.min(3, Math.ceil((suite.cdEndAt - now) / 1000)));
      return { big: fa(left), title: 'آماده باش...', sub: 'شمارش ۳-۲-۱ قبل از شروع', pct: 0, finished: false, countdown: true };
    }
    if (suite.finished) {
      return { big: suite.mode === 'hold' ? fmtTime(suite.totalMs) : '✓', title: 'تمام شد!', sub: suite.mode === 'hold' ? 'مدت نگه‌داشت ثبت شد' : 'تایمر کامل شد', pct: 1, finished: true };
    }
    var elapsed = suite.running ? Math.min(suite.totalMs, now - suite.startedAt) : suite.elapsedAtPause;
    if (suite.mode === 'hold') {
      var remaining = Math.max(0, suite.totalMs - elapsed);
      return { big: fmtTime(elapsed), title: suite.label || 'نگه‌داشت', sub: (suite.running ? 'در حال شمارش' : 'متوقف شده') + ' | هدف ' + fa(Math.round(suite.totalMs / 1000)) + ' ثانیه', pct: clamp(elapsed / suite.totalMs, 0, 1), finished: false, up: true };
    }
    if (suite.mode === 'emom') {
      var round = Math.min(suite.rounds, Math.floor(elapsed / suite.intervalMs) + 1);
      var inRound = elapsed % suite.intervalMs;
      var rem = suite.intervalMs - inRound;
      return { big: fmtTime(rem), title: 'EMOM | راند ' + fa(round) + ' از ' + fa(suite.rounds), sub: (suite.running ? 'هر ' : 'متوقف | هر ') + fa(Math.round(suite.intervalMs / 1000)) + ' ثانیه', pct: clamp(rem / suite.intervalMs, 0, 1), finished: false, round: round };
    }
    // tabata
    var cyc = suite.work + suite.rest;
    var idx = Math.min(suite.rounds - 1, Math.floor(elapsed / cyc));
    var within = elapsed % cyc;
    var phase = within < suite.work ? 'work' : 'rest';
    var prem = phase === 'work' ? (suite.work - within) : (cyc - within);
    var ptotal = phase === 'work' ? suite.work : suite.rest;
    return { big: fmtTime(prem), title: 'تابانا | ' + (phase === 'work' ? 'کار' : 'استراحت'), sub: 'راند ' + fa(idx + 1) + ' از ' + fa(suite.rounds), pct: clamp(prem / ptotal, 0, 1), finished: false, phase: phase, round: idx + 1 };
  }
  function suiteTick() {
    if (!suite.active) return;
    var now = Date.now();
    if (suite.cdLeft > 0) {
      var left = Math.ceil((suite.cdEndAt - now) / 1000);
      if (left !== suite.cdLast && left > 0 && left <= 3) {
        suite.cdLast = left;
        beep(left === 1 ? 900 : 620, 0.11, 0.2); haptic('light');
      }
      if (now >= suite.cdEndAt) {
        suite.cdLeft = 0; suite.cdLast = 0;
        suiteBeginWork();
        renderSuiteBar(); updateHeaderChips();
        if (ui.sheet && ui.sheet.type === 'timer') refreshTimerSheet();
      } else {
        suite.cdLeft = left;
        updateSuiteLiveUI();
        return;
      }
    }
    if (!suite.finished && suite.running) {
      var elapsed = now - suite.startedAt;
      if (elapsed >= suite.totalMs) { suiteFinish(); return; }
      if (suite.mode === 'emom') {
        var round = Math.min(suite.rounds, Math.floor(elapsed / suite.intervalMs) + 1);
        if (round !== suite.lastRound) {
          suite.lastRound = round; suite.round = round;
          beep(880, 0.16, 0.22); haptic('light');
          if (ui.sheet && ui.sheet.type === 'timer') refreshTimerSheet();
        }
      } else if (suite.mode === 'tabata') {
        var cyc = suite.work + suite.rest;
        var idx = Math.min(suite.rounds - 1, Math.floor(elapsed / cyc));
        var within = elapsed % cyc;
        var phase = within < suite.work ? 'work' : 'rest';
        var key = (idx + 1) + phase;
        if (key !== suite.lastPhaseKey) {
          suite.lastPhaseKey = key;
          beep(phase === 'work' ? 988 : 523, 0.2, 0.22); haptic(phase === 'work' ? 'success' : 'light');
          if (ui.sheet && ui.sheet.type === 'timer') refreshTimerSheet();
        }
      }
    }
    updateSuiteLiveUI();
    updateSuiteBarText();
  }
  function renderSuiteBar() {
    var host = document.getElementById('suiteBarHost');
    if (!host) return;
    document.body.classList.toggle('has-timer', !!(timer.active || suite.active));
    var chip = document.getElementById('timerChip');
    if (chip) chip.hidden = !(timer.active || suite.active);
    if (!suite.active) { host.innerHTML = ''; return; }
    var info = suiteInfo();
    if (!info) { host.innerHTML = ''; return; }
    var ico = suite.mode === 'hold' ? '⏳' : (suite.mode === 'emom' ? '🔁' : '⚡');
    host.innerHTML = '<div class="timer-bar suite-bar' + (info.finished ? ' finished' : '') + '" data-suite-bar>' +
      '<button class="suite-bar-main" data-suite-open aria-label="باز کردن تایمر">' +
      '<span class="tbar-ring"><svg viewBox="0 0 44 44"><circle class="tr-bg" cx="22" cy="22" r="' + TBAR_R + '"/><circle class="tr-fg" id="sbarRingFg" cx="22" cy="22" r="' + TBAR_R + '" stroke-dasharray="' + TBAR_C.toFixed(1) + '" stroke-dashoffset="' + ((1 - info.pct) * TBAR_C).toFixed(1) + '"/></svg></span>' +
      '<span class="tbar-txt"><span class="tbar-title" id="sbarTitle">' + ico + ' ' + esc(info.title) + '</span><span class="tbar-next" id="sbarSub">' + esc(info.sub) + '</span></span>' +
      '<span class="tbar-time" id="sbarTime">' + info.big + '</span></button>' +
      ((suite.mode === 'hold' && !info.countdown && !info.finished) ? '<button class="suite-bar-early" data-suite-early aria-label="ثبت زودتر پایان نگه‌داشت">ثبت زودتر</button>' : '') +
      '<button class="suite-bar-x" data-suite-stop aria-label="توقف تایمر">' + ICON.close + '</button></div>';
  }
  function updateSuiteBarText() {
    if (!suite.active) return;
    var info = suiteInfo(); if (!info) return;
    var t = document.getElementById('sbarTime'); if (t) t.textContent = info.big;
    var ti = document.getElementById('sbarTitle'); if (ti) ti.textContent = (suite.mode === 'hold' ? '⏳ ' : suite.mode === 'emom' ? '🔁 ' : '⚡ ') + info.title;
    var s = document.getElementById('sbarSub'); if (s) s.textContent = info.sub;
    var r = document.getElementById('sbarRingFg'); if (r) r.setAttribute('stroke-dashoffset', ((1 - info.pct) * TBAR_C).toFixed(1));
    var chip = document.getElementById('timerChipNum');
    if (chip && suite.active) chip.textContent = info.big;
  }
  function updateSuiteLiveUI() {
    if (!suite.active) { updateFocusLive(); return; }
    var info = suiteInfo(); if (!info) return;
    var big = document.getElementById('suiteTime'); if (big) big.textContent = info.big;
    var sub = document.getElementById('suiteSub'); if (sub) sub.textContent = info.sub;
    var ti = document.getElementById('suiteTitle'); if (ti) ti.textContent = info.title;
    var fg = document.getElementById('suiteRingFg'); if (fg) fg.setAttribute('stroke-dashoffset', ((1 - info.pct) * SUITE_CIRC).toFixed(1));
    var ring = document.getElementById('suiteRing'); if (ring) { ring.classList.toggle('done', !!info.finished); ring.classList.toggle('countdown', !!info.countdown); }
    var badge = document.getElementById('suitePhaseBadge'); if (badge) badge.textContent = info.phase === 'work' ? 'کار' : info.phase === 'rest' ? 'استراحت' : '';
    updateFocusLive();
  }

  /* ------------------------------ toast & sheets ----------------------------- */
  function toast(msg, kind) {
    var root = document.getElementById('toastRoot');
    var d = document.createElement('div');
    d.className = 'toast' + (kind ? ' ' + kind : '');
    d.textContent = msg;
    root.appendChild(d);
    setTimeout(function () { try { root.removeChild(d); } catch (e) {} }, 2600);
  }

  var animCtl = null;
  function openSheet(html, type) {
    destroyAnim();
    ui.sheet = { type: type };
    var root = document.getElementById('sheetRoot');
    root.innerHTML = '<div class="sheet-backdrop" data-backdrop="1"><div class="sheet" role="dialog" aria-modal="true">' + html + '</div></div>';
    var sheet = root.querySelector('.sheet');
    if (sheet) sheet.scrollTop = 0;
    syncBackButton();
  }
  function closeSheet() {
    destroyAnim();
    ui.sheet = null;
    document.getElementById('sheetRoot').innerHTML = '';
    syncBackButton();
  }
  function destroyAnim() {
    if (animCtl) { try { animCtl.destroy(); } catch (e) {} animCtl = null; }
  }
  function syncBackButton() {
    var T = getTG(); if (!T || !T.BackButton) return;
    var need = !!(ui.sheet || ui.onb || ui.focus || ui.tab !== 'today' || (state.profile && ui.selectedDay !== null && ui.selectedDay !== faDow(todayKey())));
    tgTry(function () { if (need) T.BackButton.show(); else T.BackButton.hide(); });
  }
  function handleBack() {
    if (ui.sheet) { closeSheet(); return; }
    if (ui.focus) { closeFocus(); return; }
    if (ui.onb) {
      if (ui.onb.step > 1) { ui.onb.step--; renderOnboarding(); }
      else closeOnboarding();
      return;
    }
    if (ui.tab !== 'today') { switchTab('today'); return; }
    if (ui.selectedDay !== null && ui.selectedDay !== faDow(todayKey())) { ui.selectedDay = faDow(todayKey()); renderToday(); syncBackButton(); }
  }

  /* ----------------------------- streak & stats ----------------------------- */
  function isRestDay(k) {
    if (!state.plan) return false;
    var d = state.plan.days[faDow(k)];
    return !!d && d.type === 'recovery';
  }
  function doneOn(k) { return !!(state.logs[k] && state.logs[k].done); }
  function isFrozen(k) { return (state.freezes || []).indexOf(k) !== -1; }

  function computeStreak() {
    var today = todayKey();
    var res = { current: 0, longest: 0, activeDays: 0, workoutDays: 0, recoveryDays: 0, totalSets: 0 };
    Object.keys(state.logs).forEach(function (k) {
      var lg = state.logs[k]; if (!lg) return;
      if (lg.done) {
        res.activeDays++;
        if (lg.type === 'recovery') res.recoveryDays++; else res.workoutDays++;
      }
      var c = lg.counts || {};
      Object.keys(c).forEach(function (id) { res.totalSets += (+c[id] || 0); });
    });

    // current streak: walk back from today (today still pending = not a break)
    var d = today;
    if (!doneOn(today)) d = addDays(today, -1);
    var cur = 0, guard = 0;
    while (guard++ < 800) {
      if (doneOn(d)) { cur++; d = addDays(d, -1); continue; }
      if (isRestDay(d) || isFrozen(d)) { d = addDays(d, -1); continue; }
      break;
    }
    res.current = cur;

    // longest streak: forward sweep from earliest recorded/frozen day
    var keys = Object.keys(state.logs).filter(function (k) { return state.logs[k] && state.logs[k].done; })
      .concat(state.freezes || []).sort();
    var longest = 0;
    if (keys.length) {
      var start = keys[0], alive = 0, steps = 0, dd = start;
      while (dd <= today && steps++ < 1500) {
        if (doneOn(dd)) { alive++; if (alive > longest) longest = alive; }
        else if (isRestDay(dd) || isFrozen(dd)) { /* bridge — keeps streak alive */ }
        else alive = 0;
        dd = addDays(dd, 1);
      }
    }
    res.longest = Math.max(longest, res.current);
    return res;
  }

  function freezeCandidate() {
    if (!state.profile || !state.plan) return null;
    var today = todayKey();
    var d = addDays(today, -1);
    for (var i = 0; i < 21; i++) {
      var wd = faDow(d);
      var rest = state.plan.days[wd].type === 'recovery';
      if (!rest && !doneOn(d) && !isFrozen(d)) {
        if (state.onboardedAt && d < state.onboardedAt) return null;
        var wk = isoWeekKey(d);
        var usedInWeek = (state.freezes || []).some(function (f) { return isoWeekKey(f) === wk; });
        if (usedInWeek) return null;
        return d;
      }
      d = addDays(d, -1);
    }
    return null;
  }

  /* ---------------------------- onboarding (assessment) --------------------- */
  var PROFILE_FIELDS = [
    { key: 'age', fa: 'سن', en: 'Age', unit: 'سال', min: 14, max: 75, step: 1, hint: 'از ۳۵ سال به بالا تعدیل عادلانه دارد' },
    { key: 'height', fa: 'قد', en: 'Height', unit: 'سانتی‌متر', min: 135, max: 215, step: 1, hint: 'برای محاسبهٔ BMI و سختی حرکات نسبی' },
    { key: 'weight', fa: 'وزن', en: 'Weight', unit: 'کیلوگرم', min: 35, max: 160, step: 1, hint: 'وزن بیشتر یعنی حرکات نسبی سخت‌تر؛ امتیازت منصفانه‌تر' }
  ];
  var CORE_FIELDS = [
    { key: 'pull', fa: 'بارفیکس کامل', en: 'Full Pull-up', unit: 'تکرار', min: 0, max: 40, step: 1, hint: 'حداکثر تکرار تمیز و بدون تاب در یک ست' },
    { key: 'dip', fa: 'دیپ پارالل', en: 'Parallel Bar Dip', unit: 'تکرار', min: 0, max: 50, step: 1, hint: 'تا پایین کامل؛ بازوها موازی زمین' },
    { key: 'push', fa: 'شنا سوئدی کامل', en: 'Full Push-up', unit: 'تکرار', min: 0, max: 100, step: 1, hint: 'سینه نزدیک زمین و بدن یک خط صاف' },
    { key: 'squatMax', fa: 'اسکات وزن بدن', en: 'Bodyweight Squat', unit: 'تکرار', min: 0, max: 150, step: 1, hint: 'حداکثر تکرار تمیز در یک ست تا موازی زمین' },
    { key: 'plank', fa: 'پلانک', en: 'Plank', unit: 'ثانیه', min: 0, max: 300, step: 5, hint: 'پلانک روی ساعد تا خسته شدن تمیز' }
  ];
  var ALL_ONB_FIELDS = PROFILE_FIELDS.concat(CORE_FIELDS);
  function fieldMeta(key) {
    for (var i = 0; i < ALL_ONB_FIELDS.length; i++) if (ALL_ONB_FIELDS[i].key === key) return ALL_ONB_FIELDS[i];
    return null;
  }

  function defaultDraft() {
    return { gender: 'male', age: 25, height: 175, weight: 70, pull: 0, dip: 0, push: 10, squatMax: 20, plank: 30, hsHold: 0, hspu: 0, mu: 0, days: 4, injuries: {}, injOpen: false, equipment: Object.assign({}, P.EQUIP_DEFAULT) };
  }
  function openOnboarding(editing) {
    var editingNow = !!(editing && state.profile);
    var draft = defaultDraft();
    if (editingNow) {
      var np = P.normalizeProfile(state.profile);
      Object.keys(draft).forEach(function (k) {
        if (k !== 'injuries' && k !== 'injOpen' && np[k] !== undefined) draft[k] = np[k];
      });
      draft.injuries = {};
      Object.keys(np.injuries || {}).forEach(function (z) { draft.injuries[z] = { severity: np.injuries[z].severity, note: np.injuries[z].note || '' }; });
      draft.injOpen = Object.keys(draft.injuries).length > 0;
      draft.equipment = Object.assign({}, P.normalizeEquipment(np.equipment));
    }
    ui.onb = { editing: editingNow, step: 1, draft: draft };
    var root = document.getElementById('onboardRoot');
    root.hidden = false;
    root.scrollTop = 0;
    renderOnboarding();
    syncBackButton();
  }
  function closeOnboarding() {
    ui.onb = null;
    var root = document.getElementById('onboardRoot');
    root.hidden = true; root.innerHTML = '';
    syncBackButton();
    renderAll();
  }
  function fieldHTML(f, d) {
    return '<div class="field">' +
      '<div class="field-head"><div><div class="f-fa">' + f.fa + '</div><div class="f-en" dir="ltr" lang="en">' + f.en + '</div></div><span class="f-unit">' + f.unit + '</span></div>' +
      '<div class="stepper">' +
      '<button class="step-btn" data-ostep="' + f.key + ':-1" aria-label="کمتر">' + ICON.minus + '</button>' +
      '<input class="step-input" type="number" inputmode="numeric" data-okey="' + f.key + '" min="' + f.min + '" max="' + f.max + '" value="' + d[f.key] + '" aria-label="' + f.fa + '">' +
      '<button class="step-btn" data-ostep="' + f.key + ':1" aria-label="بیشتر">' + ICON.plus + '</button>' +
      '</div>' +
      '<div class="f-hint">' + f.hint + '</div></div>';
  }
  function bmiChipHTML(d) {
    var bmi = P.bmiOf(d);
    return '<span class="bmi-lab">شاخص توده بدنی (BMI)</span><b>' + P.faNum(bmi) + '</b><span class="bmi-cat">' + esc(P.bmiLabel(bmi)) + '</span>';
  }
  function summaryHTML(d) {
    var a = P.assess(d);
    var activeZones = Object.keys(d.injuries || {});
    var zoneLine = activeZones.length
      ? 'مراقبت فعال: ' + esc(activeZones.map(function (z) { return P.zoneFa(z); }).join('، ')) + ' — جایگزین‌های ایمن اعمال می‌شود.'
      : 'آسیب‌دیدگی: بدون ناحیهٔ فعال (هر وقت خواستی از تب مراقبت اضافه‌اش کن).';
    return '<div class="summary-card" id="onbSummary">' +
      '<div class="sum-top"><div><div class="sum-tier-fa">' + a.tierInfo.fa + '</div><div class="sum-tier-en" dir="ltr">' + a.tierInfo.en + '</div></div>' +
      '<div class="sum-score"><b>' + fa(Math.round(a.score)) + '</b><span>امتیاز از ۱۰۰</span></div></div>' +
      '<div class="sum-note">' + esc(a.imbalance.titleFa) + ' | ' + esc(a.nextHintFa) + '</div>' +
      '<div class="sum-adj">' + esc(a.adjFa) + '</div>' +
      '<div class="sum-zone">' + zoneLine + '</div></div>';
  }
  function zoneChipsHTML(d) {
    return '<div class="inj-grid">' + P.ZONES.map(function (z) {
      var on = !!(d.injuries && d.injuries[z.id]);
      return '<button class="inj-chip' + (on ? ' on' : '') + '" data-oinj="' + z.id + '" aria-pressed="' + on + '">' +
        '<span class="ic-fa">' + z.fa + '</span><span class="ic-en" dir="ltr">' + z.en + '</span>' +
        (on ? '<span class="ic-ok">' + ICON.check + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function renderOnboarding() {
    if (!ui.onb) return;
    var root = document.getElementById('onboardRoot');
    var keepScroll = root.scrollTop;
    var o = ui.onb, d = o.draft, step = o.step;
    var titles = {
      1: ['مشخصات فردی', 'جنسیت، سن، قد و وزن تا امتیاز و برنامه دقیقاً متناسب با بدن تو حساب شود.'],
      2: ['رکوردهای اصلی', '۵ حرکت پایهٔ کلیستنیکس؛ حداکثر تکرار تمیز هر کدام را وارد کن. حرکات سخت و مهارتی اینجا پرسیده نمی‌شود.'],
      3: ['سبک تمرین و مراقبت', 'تعداد روزهای تمرین در هفته و در صورت نیاز ناحیه‌های آسیب‌دیدگی (اختیاری).']
    };
    var body = '';
    if (step === 1) {
      body += '<div class="field"><div class="field-head"><div><div class="f-fa">جنسیت</div><div class="f-en" dir="ltr" lang="en">Gender</div></div></div>' +
        '<div class="seg cols-2">' +
        '<button class="seg-btn' + (d.gender !== 'female' ? ' active' : '') + '" data-oseg="gender:male">مرد<small>Male</small></button>' +
        '<button class="seg-btn' + (d.gender === 'female' ? ' active' : '') + '" data-oseg="gender:female">زن<small>Female</small></button>' +
        '</div><div class="f-hint">ضریب عادلانهٔ حرکات بالاتنه برای زنان</div></div>';
      PROFILE_FIELDS.forEach(function (f) { body += fieldHTML(f, d); });
      body += '<div class="bmi-chip" id="onbBmi">' + bmiChipHTML(d) + '</div>';
    } else if (step === 2) {
      CORE_FIELDS.forEach(function (f) { body += fieldHTML(f, d); });
      body += '<div class="note-line" style="padding:2px 4px 0">حرکات سخت و مهارتی اینجا پرسیده نمی‌شود؛ هر وقت خواستی از بخش «مهارت‌های پیشرفته (اختیاری)» در تب رکوردها اضافه‌شان کن.</div>';
    } else {
      body += '<div class="field"><div class="field-head"><div><div class="f-fa">روزهای تمرین در هفته</div><div class="f-en" dir="ltr" lang="en">Days per week</div></div><span class="f-unit">۳ تا ۶ روز</span></div>' +
        '<div class="seg cols-4">' + [3, 4, 5, 6].map(function (n) {
          return '<button class="seg-btn' + (d.days === n ? ' active' : '') + '" data-oseg="days:' + n + '">' + fa(n) + '<small>روز</small></button>';
        }).join('') + '</div><div class="f-hint">بقیهٔ روزها ریکاوری فعال و استراحت است.</div></div>';
      body += '<div class="field"><div class="field-head"><div><div class="f-fa">آسیب‌دیدگی دارم (اختیاری)</div><div class="f-en" dir="ltr" lang="en">Injury Care (optional)</div></div>' +
        '<button class="toggle' + (d.injOpen ? ' on' : '') + '" data-otoggle="injOpen" role="switch" aria-checked="' + (!!d.injOpen) + '" aria-label="آسیب‌دیدگی دارم"></button></div>' +
        (d.injOpen
          ? '<div class="f-hint" style="margin-top:6px">ناحیه‌های حساس را انتخاب کن؛ حرکت‌های فشارآور آن‌ها خودکار با جایگزین ایمن عوض می‌شوند. شدت هر ناحیه را بعداً در تب مراقبت تنظیم می‌کنی.</div>' + zoneChipsHTML(d)
          : '<div class="f-hint">اگر جای خاصی درد می‌کند یا آسیب قبلی داری روشنش کن تا برنامهٔ امن‌تری بچینیم. اگر سالمی خاموش بگذار.</div>') +
        '</div>';
      body += summaryHTML(d);
    }
    var stepsBar = '<div class="onb-steps">' + [1, 2, 3].map(function (n) { return '<i class="' + (n <= step ? 'on' : '') + '"></i>'; }).join('') + '</div>';
    root.innerHTML = '<div class="onboard">' +
      '<div class="onb-top">' +
        '<div class="onb-brand"><svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="url(#calLogo)"/><line x1="9" y1="12" x2="31" y2="12" stroke="#053B37" stroke-width="3" stroke-linecap="round"/><circle cx="20" cy="17.2" r="3.1" fill="#053B37"/><path d="M20 20.6 V28 M20 23.2 L13 12.6 M20 23.2 L27 12.6 M20 28 L16 34.4 M20 28 L24 34.4" fill="none" stroke="#053B37" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/></svg><span>کلیستنیکس</span></div>' +
        '<span class="onb-step-label">گام ' + fa(step) + ' از ۳' + (o.editing ? ' | ویرایش' : '') + '</span>' +
      '</div>' +
      stepsBar +
      '<h2 class="onb-title">' + titles[step][0] + '</h2>' +
      '<p class="onb-sub">' + titles[step][1] + '</p>' +
      '<div class="onb-body">' + body + '</div>' +
      '<div class="onb-foot">' +
        (o.editing ? '<button class="btn btn-ghost" data-onb="cancel" style="flex:0 0 auto">انصراف</button>' : '') +
        (step > 1 ? '<button class="btn btn-ghost" data-onb="prev">قبلی</button>' : '') +
        '<button class="btn btn-primary" data-onb="' + (step < 3 ? 'next' : 'submit') + '">' + (step < 3 ? 'بعدی' : (o.editing ? 'به‌روزرسانی برنامه' : 'ساخت برنامهٔ من')) + '</button>' +
      '</div>' +
      '</div>';
    root.scrollTop = keepScroll;
  }
  function updateBmiLive() {
    var el = document.getElementById('onbBmi');
    if (el && ui.onb) el.innerHTML = bmiChipHTML(ui.onb.draft);
  }
  function clampDraftField(key, val) {
    var meta = fieldMeta(key);
    var o = ui.onb.draft;
    if (key === 'days') val = clamp(Math.round(val), 3, 6);
    else if (meta) val = clamp(Math.round(val / meta.step) * meta.step, meta.min, meta.max);
    else val = Math.max(0, Math.round(val));
    if (isNaN(val)) val = meta ? meta.min : 0;
    o[key] = val;
    return val;
  }
  function submitOnboarding() {
    var d = ui.onb.draft, editing = ui.onb.editing;
    var injuries = {};
    Object.keys(d.injuries || {}).forEach(function (z) {
      var inj = d.injuries[z];
      if (inj && (inj.severity === 'avoid' || inj.severity === 'mild')) injuries[z] = { severity: inj.severity, note: String(inj.note || '').slice(0, 80) };
    });
    var prof = P.normalizeProfile({
      gender: d.gender, age: d.age, height: d.height, weight: d.weight,
      pull: d.pull, dip: d.dip, push: d.push, squatMax: d.squatMax, plank: d.plank,
      hsHold: d.hsHold, hspu: d.hspu, mu: d.mu, days: d.days, injuries: injuries,
      equipment: d.equipment || (state.profile && state.profile.equipment),
      assessedAt: new Date().toISOString()
    });
    state.profile = prof;
    regeneratePlan();
    FEAT.seedRecords(state);
    if (!state.onboardedAt) state.onboardedAt = todayKey();
    if (state.deload && !state.deload.lastDeloadAt) state.deload.lastDeloadAt = state.onboardedAt;
    ui.onb = null;
    var root = document.getElementById('onboardRoot');
    root.hidden = true; root.innerHTML = '';
    ui.tab = 'today'; ui.selectedDay = faDow(todayKey());
    saveState();
    renderAll();
    haptic('success');
    toast(editing ? 'برنامه با مشخصات و رکوردهای جدید بازسازی شد' : 'برنامهٔ تو بر اساس رکوردها ساخته شد', 'success');
  }

  /* ------------------------------- header chips ----------------------------- */
  function careSummaryText() {
    var inj = (state.profile && state.profile.injuries) || {};
    var ids = Object.keys(inj);
    if (!ids.length) return 'بدون ناحیهٔ حساس';
    var av = ids.filter(function (z) { return inj[z].severity === 'avoid'; }).length;
    return 'مراقبت فعال: ' + fa(ids.length) + ' ناحیه' + (av ? ' (' + fa(av) + ' دوری کامل)' : '');
  }
  function careCellText() {
    var inj = (state.profile && state.profile.injuries) || {};
    var ids = Object.keys(inj);
    if (!ids.length) return 'بدون ناحیهٔ حساس';
    var av = ids.filter(function (z) { return inj[z].severity === 'avoid'; }).length;
    return fa(ids.length) + ' ناحیه' + (av ? ' (' + fa(av) + ' حساس)' : '');
  }
  function updateCareBadge() {
    var b = document.getElementById('careBadge');
    if (!b) return;
    var inj = (state.profile && state.profile.injuries) || {};
    var ids = Object.keys(inj);
    if (!ids.length) { b.hidden = true; b.textContent = ''; b.classList.remove('avoid'); return; }
    var av = ids.some(function (z) { return inj[z].severity === 'avoid'; });
    b.hidden = false;
    b.textContent = fa(ids.length);
    b.classList.toggle('avoid', av);
  }
  function updateHeaderChips() {
    updateCareBadge();
    var st = computeStreak();
    var el = document.getElementById('streakChipNum');
    if (el) el.textContent = fa(st.current);
    var chip = document.getElementById('timerChip');
    if (chip) {
      chip.hidden = !(timer.active || suite.active);
      if (suite.active) {
        var inf = suiteInfo();
        if (inf) document.getElementById('timerChipNum').textContent = inf.big;
      } else if (timer.active) {
        document.getElementById('timerChipNum').textContent = fmtTime(timer.remainingMs);
      }
    }
  }

  /* ---------------------------------- TODAY --------------------------------- */
  function secHead(faT, enT, count) {
    return '<div class="sec-head"><span class="sec-fa">' + faT + '</span><span class="sec-en" dir="ltr">' + enT + '</span><span class="sec-count">' + fa(count) + ' حرکت</span></div>';
  }
  function emptyIntroHTML() {
    return '<div class="card empty-card" style="margin-top:24px">' +
      '<div class="em-ico">💪</div>' +
      '<div class="hero-title" style="font-size:20px">برنامهٔ تو از رکوردهای خودت ساخته می‌شود</div>' +
      '<p>اول یک ارزیابی کوتاه ۳ مرحله‌ای انجام بده تا سطح، تعادل کشش و فشار و برنامهٔ هفتگی دقیقاً اندازهٔ تو چیده شود.</p>' +
      '<button class="btn btn-primary" data-action="reassess">' + ICON.play + ' شروع ارزیابی</button>' +
      '</div>';
  }
  function setPillsHTML(item, count, interactive) {
    var c = Math.min(item.sets, count || 0);
    var out = '';
    for (var s = 0; s < item.sets; s++) {
      var on = s < c;
      var label = item.sets === 1 ? 'انجام شد' : ('ست ' + fa(s + 1));
      out += '<button class="set-pill' + (on ? ' done' : '') + '" data-set="' + s + '" data-ex="' + item.id + '"' + (interactive ? '' : ' disabled') + ' aria-pressed="' + on + '" aria-label="' + label + '">' +
        (on ? ICON.check : '') + '<span>' + label + '</span></button>';
    }
    return out;
  }
  /* -------------------- v1.3 per-set logging engine helpers ----------------- */
  function targetOf(item) { return item.hold !== undefined ? item.hold : item.reps; }
  function unitOf(item, ex) { return (item.hold !== undefined || (ex && ex.is_hold)) ? 'ثانیه' : 'تکرار'; }
  function finalizeDayObj(day) {
    var totalSets = 0, sec = 0;
    day.items.forEach(function (it) {
      totalSets += it.sets;
      var work = it.hold !== undefined ? it.hold : it.reps * 3;
      sec += it.sets * (work + it.rest);
    });
    day.totalSets = totalSets;
    day.durationMin = Math.max(5, Math.round(sec / 60 / 5) * 5);
    return day;
  }
  function getActiveRoutine() {
    if (!state.activeRoutine) return null;
    for (var i = 0; i < state.customRoutines.length; i++) if (state.customRoutines[i].id === state.activeRoutine) return state.customRoutines[i];
    return null;
  }
  function routineToDay(r) {
    var items = [];
    var groupCount = {};
    r.items.forEach(function (it) {
      var ex = BY[it.id]; if (!ex) return;
      var o = { id: it.id, sets: clamp(Math.round(+it.sets || 3), 1, 10), rest: clamp(Math.round(+it.rest || ex.rest_s || 60), 10, 600) };
      if (it.hold !== undefined && it.hold !== null) o.hold = clamp(Math.round(+it.hold || 15), 1, 600);
      else o.reps = clamp(Math.round(+it.reps || 8), 1, 200);
      if (it.ss === 'A' || it.ss === 'B') {
        o.ss = it.ss; o.ssOrder = (groupCount[it.ss] || 0) + 1; groupCount[it.ss] = o.ssOrder;
        if (o.ssOrder === 1) o.ssRest = 20;
      }
      items.push(o);
    });
    var day = { idx: faDow(todayKey()), type: 'workout', key: 'custom', titleFa: r.name, titleEn: 'Custom Routine', titleEnSub: '', items: items, custom: true, routineId: r.id };
    return finalizeDayObj(day);
  }
  function getSelectedDayObj(selW, selKey) {
    var today = todayKey(), todayW = faDow(today);
    if (selW === undefined) selW = ui.selectedDay;
    var isToday = selW === todayW;
    if (isToday && state.activeRoutine && state.activeRoutineDay === today) {
      var r = getActiveRoutine();
      if (r) return routineToDay(r);
    }
    return state.plan.days[selW];
  }
  function findItem(day, exId) {
    for (var i = 0; i < day.items.length; i++) if (day.items[i].id === exId) return day.items[i];
    return null;
  }
  function ensureLog(k) {
    var lg = state.logs[k];
    if (!lg) lg = state.logs[k] = { counts: {}, sets: {} };
    if (!lg.counts) lg.counts = {};
    if (!lg.sets) lg.sets = {};
    return lg;
  }
  function draftKey(exId, idx) { return exId + '|' + idx + '|' + todayKey(); }
  function getDraft(item, ex, idx, lg) {
    var k = draftKey(item.id, idx);
    if (ui.drafts[k]) return ui.drafts[k];
    var arr = (lg && lg.sets && lg.sets[item.id]) || [];
    var logged = arr[idx];
    var prev = FEAT.prevSet(state, item.id, todayKey(), idx);
    var d;
    if (logged && !logged.legacy && logged.v !== null) {
      d = { type: logged.type, v: logged.v, load: logged.load, kg: logged.kg || 0, band: logged.band || 'medium', rpe: logged.rpe };
    } else {
      var defV = (prev && prev.set && prev.set.v !== null) ? +prev.set.v : targetOf(item);
      if (defV === undefined || defV === null || isNaN(defV)) defV = targetOf(item);
      d = { type: 'main', v: Math.round(defV), load: 'bw', kg: 0, band: 'medium', rpe: null };
    }
    ui.drafts[k] = d;
    return d;
  }
  function stepSize(item, ex) {
    if (item.hold !== undefined || (ex && ex.is_hold)) return (targetOf(item) >= 25 ? 5 : 1);
    return 1;
  }
  function exCardHTML(item, ex, idx, log, interactive) {
    var counts = log.counts || {};
    var done = (counts[item.id] || 0) >= item.sets;
    var warm = ex.category === 'warmup';
    var swapped = item.swappedFrom ? BY[item.swappedFrom] : null;
    var swapZones = (item.swapZones && item.swapZones.length) ? P.zoneListFa(item.swapZones) : '';
    var mildZones = (item.mildZones && item.mildZones.length) ? P.zoneListFa(item.mildZones) : '';
    var presc = P.fmtPrescription(item);
    var expanded = !!ui.expand[item.id];
    var ssOn = state.settings.supersets && item.ss;
    var note = state.exNotes[item.id] || '';
    var header = '<div class="ex-top">' +
        '<button class="ex-thumb" data-anim="' + item.id + '" aria-label="نمایش انیمیشن ' + esc(ex.fa) + '">' + Anim.thumbHTML(ex) + '</button>' +
        '<div class="ex-body">' +
          '<button class="ex-title-btn" data-anim="' + item.id + '">' +
            '<div class="ex-name">' + (ssOn ? '<span class="ss-badge ss-' + item.ss + '">' + item.ss + fa(item.ssOrder) + '</span>' : '') + '<span class="ex-idx">' + fa(idx + 1) + '</span><span>' + esc(ex.fa) + '</span>' + (swapped ? '<span class="badge-safe">جایگزین ایمن</span>' : '') + (mildZones ? '<span class="badge-caution">احتیاط</span>' : '') + (done ? '<span class="badge-done">✓</span>' : '') + '</div>' +
            '<div class="ex-en" dir="ltr" lang="en">' + esc(ex.en) + '</div>' +
          '</button>' +
          '<div class="ex-meta">' +
            '<span class="mini-chip teal">' + presc + '</span>' +
            '<span class="mini-chip">استراحت ' + fa(item.rest) + ' ثانیه</span>' +
            (item.ssRest ? '<span class="mini-chip">وقفهٔ جفت ' + fa(item.ssRest) + ' ثانیه</span>' : '') +
            (warm ? '' : '<span class="mini-chip">' + esc(ex.equipment_fa) + '</span>') +
          '</div>' +
          (item.adaptNote ? '<div class="adapt-chip ' + (item.adapt === 'up' ? 'up' : 'down') + '">' + esc(item.adaptNote) + '</div>' : '') +
          (item.deload ? '<div class="adapt-chip deload">هفتهٔ سبک: حجم و شدت این حرکت کم شده</div>' : '') +
          (swapped ? '<div class="swap-note">جایگزین ایمن' + (swapZones ? ' ' + esc(swapZones) : '') + (item.swapEquip ? ' (وسیلهٔ در دسترس نیست)' : '') + ' به‌جای «' + esc(swapped.fa) + '» — <span dir="ltr">' + esc(swapped.en) + '</span></div>' : '') +
          (mildZones ? '<div class="mild-note">احتیاط ' + esc(mildZones) + ': ست‌ها سبک‌تر شد؛ فقط بدون درد انجام بده</div>' : '') +
          (note ? '<div class="ex-note-view">یادداشت: ' + esc(note) + '</div>' : '') +
        '</div>' +
      '</div>';
    var pills = '<div class="ex-sets" role="group" aria-label="ست‌های ' + esc(ex.fa) + '">' + setPillsHTML(item, counts[item.id], interactive) + '</div>';
    var foot = '';
    if (interactive) {
      foot = '<div class="ex-foot">' +
        '<button class="ex-expand-btn' + (expanded ? ' open' : '') + '" data-expand="' + item.id + '" aria-expanded="' + expanded + '">' + (expanded ? 'بستن ثبت دقیق ست‌ها' : 'ثبت دقیق ست‌ها | جلسهٔ قبل | وزنه | RPE') + '<span class="chev' + (expanded ? ' open' : '') + '">' + ICON.chev + '</span></button>' +
        '</div>';
    }
    var logger = (interactive && expanded) ? setLoggerHTML(item, ex, log) : '';
    return '<div class="ex-card' + (done ? ' is-done' : '') + '" data-excard="' + item.id + '">' + header + pills + foot + logger + '</div>';
  }
  function setRowHTML(item, ex, idx, log, prev) {
    var arr = (log.sets && log.sets[item.id]) || [];
    var logged = arr[idx];
    var prHit = (log.prs || []).some(function (p) { return p.exId === item.id && p.idx === idx; });
    var prevTxt = prev ? FEAT.fmtSetFa(ex, prev.set) : '—';
    if (logged) {
      var rpeTxt = logged.rpe ? '<span class="mini-chip sm">RPE ' + fa(logged.rpe) + '</span>' : '';
      var sum = logged.legacy ? 'ثبت قدیمی (فقط تعداد ست)' : FEAT.fmtSetFa(ex, logged);
      return '<div class="sl-row is-logged">' +
        '<div class="sl-done-main"><span class="sl-idx">ست ' + fa(idx + 1) + '</span>' +
        '<span class="mini-chip sm">' + FEAT.TYPE_FA[logged.type] + '</span>' +
        '<b class="sl-done-val">' + esc(sum) + '</b>' + rpeTxt +
        (prHit ? '<span class="pr-mini">🏆 رکورد</span>' : '') + '</div>' +
        '<button class="sl-undo" data-logset="' + item.id + ':' + idx + '" aria-label="لغو ست ' + (idx + 1) + '">لغو</button></div>';
    }
    if (idx > arr.length) {
      return '<div class="sl-row is-locked"><span class="sl-idx">ست ' + fa(idx + 1) + '</span><span class="sl-locked-txt">اول ست ' + fa(arr.length + 1) + ' را ثبت کن</span></div>';
    }
    var d = getDraft(item, ex, idx, log);
    var unit = unitOf(item, ex);
    var types = [['warm', 'گرم'], ['main', 'اصلی'], ['fail', 'ناتوانی']];
    var typeBtns = types.map(function (t) {
      return '<button class="sl-type-btn' + (d.type === t[0] ? ' on ' + t[0] : '') + '" data-slt="' + item.id + ':' + idx + ':' + t[0] + '">' + t[1] + '</button>';
    }).join('');
    var loads = '<button class="sl-load-btn' + (d.load === 'bw' ? ' on' : '') + '" data-slload="' + item.id + ':' + idx + ':bw">وزن بدن</button>' +
      '<button class="sl-load-btn' + (d.load === 'kg' ? ' on' : '') + '" data-slload="' + item.id + ':' + idx + ':kg">وزنه اضافه (kg)</button>' +
      '<button class="sl-load-btn' + (d.load === 'band' ? ' on' : '') + '" data-slload="' + item.id + ':' + idx + ':band">کش کمکی</button>';
    var extra = '';
    if (d.load === 'kg') {
      extra += '<div class="sl-kg-row"><span class="sl-row-lab">وزنه اضافه</span>' +
        '<div class="sl-stepper"><button class="sl-step" data-slkg="' + item.id + ':' + idx + ':-1" aria-label="کمتر">−</button>' +
        '<input class="sl-num" type="number" inputmode="numeric" min="0" max="200" data-slkginput="' + item.id + ':' + idx + '" value="' + (d.kg || 0) + '" aria-label="وزنه اضافه کیلوگرم">' +
        '<span class="sl-unit">کیلوگرم</span>' +
        '<button class="sl-step" data-slkg="' + item.id + ':' + idx + ':1" aria-label="بیشتر">+</button></div></div>';
    }
    if (d.load === 'band') {
      var bands = [['light', 'سبک'], ['medium', 'متوسط'], ['heavy', 'سنگین']];
      extra += '<div class="sl-band-row"><span class="sl-row-lab">کش کمکی</span><div class="sl-band-btns">' + bands.map(function (b) {
        return '<button class="sl-load-btn' + (d.band === b[0] ? ' on' : '') + '" data-slband="' + item.id + ':' + idx + ':' + b[0] + '">' + b[1] + '</button>';
      }).join('') + '</div></div>';
    }
    var rpes = [6, 7, 8, 9, 10];
    var rpeBtns = rpes.map(function (n) {
      return '<button class="sl-rpe-btn' + (d.rpe === n ? ' on' : '') + '" data-slrpe="' + item.id + ':' + idx + ':' + n + '">' + fa(n) + '</button>';
    }).join('');
    var step = stepSize(item, ex);
    var holdBtn = (unit === 'ثانیه') ? '<button class="sl-hold-btn" data-holdstart="' + item.id + ':' + idx + '">' + ICON.timer + ' تایمر نگه‌داشت</button>' : '';
    return '<div class="sl-row" data-slrow="' + item.id + ':' + idx + '">' +
      '<div class="sl-top">' +
        '<span class="sl-idx">ست ' + fa(idx + 1) + '</span>' +
        '<div class="sl-types" role="group" aria-label="نوع ست">' + typeBtns + '</div>' +
        '<button class="sl-check" data-logset="' + item.id + ':' + idx + '" aria-label="ثبت ست ' + (idx + 1) + '">' + ICON.check + '</button>' +
      '</div>' +
      '<div class="sl-prev-row"><span class="sl-prev-lab">جلسهٔ قبل</span><b class="sl-prev-val">' + esc(prevTxt) + '</b></div>' +
      '<div class="sl-main-row">' +
        '<div class="sl-stepper">' +
          '<button class="sl-step" data-slv="' + item.id + ':' + idx + ':-1" aria-label="کمتر">−</button>' +
          '<input class="sl-num" type="number" inputmode="numeric" min="0" max="999" data-slvin="' + item.id + ':' + idx + '" value="' + (d.v === null ? '' : d.v) + '" aria-label="مقدار ' + esc(ex.fa) + '">' +
          '<span class="sl-unit">' + unit + '</span>' +
          '<button class="sl-step" data-slv="' + item.id + ':' + idx + ':' + step + '" aria-label="بیشتر">+</button>' +
        '</div>' + holdBtn +
      '</div>' +
      '<div class="sl-load-row"><span class="sl-row-lab">بار</span><div class="sl-load-btns">' + loads + '</div></div>' +
      extra +
      '<div class="sl-rpe-row"><span class="sl-row-lab">RPE (اختیاری)</span><div class="sl-rpe-btns">' + rpeBtns + '</div></div>' +
      '</div>';
  }
  function setLoggerHTML(item, ex, log) {
    var arr = (log.sets && log.sets[item.id]) || [];
    var html = '<div class="sl-wrap" data-logger="' + item.id + '">';
    for (var s = 0; s < item.sets; s++) {
      var prev = FEAT.prevSet(state, item.id, todayKey(), s);
      html += setRowHTML(item, ex, s, log, prev);
    }
    html += '<div class="ex-note-row"><span class="sl-row-lab">یادداشت حرکت</span>' +
      '<input class="ex-note-input" type="text" maxlength="80" data-exnote="' + item.id + '" value="' + esc(state.exNotes[item.id] || '') + '" placeholder="مثلاً ارتفاع میله یا نکتهٔ اجرا"></div>';
    html += '</div>';
    return html;
  }
  function showPRToast(pr) {
    var root = document.getElementById('toastRoot');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast pr-toast';
    el.innerHTML = '<span class="pr-ico">🏆</span><span><b>رکورد جدید!</b><br>' + esc(pr.text) + '</span>';
    root.appendChild(el);
    setTimeout(function () { try { root.removeChild(el); } catch (e) {} }, 3600);
    haptic('success');
    chime();
  }

  /* --------------------- v1.4 Bento header + timeline view ------------------ */
  function daySubHTML(day) {
    var parts = [];
    if (day.custom) {
      parts.push('<span class="bh-en" dir="ltr" lang="en">Custom Routine</span>');
      return parts.join('');
    }
    if (day.titleEnSub) parts.push('<span class="bh-ens" dir="ltr" lang="en">' + esc(day.titleEnSub) + '</span>');
    if (day.titleFa) parts.push('<span class="bh-fa">' + esc(day.titleFa) + '</span>');
    return parts.join('<i class="bh-sep">|</i>');
  }
  function itemFilterMatch(it, ex, f) {
    if (f === 'all') return true;
    var ssOn = state.settings.supersets && !!it.ss;
    if (f === 'warm') return ex.category === 'warmup';
    if (f === 'ss') return ssOn;
    if (f === 'core') return ex.category === 'core';
    if (f === 'main') return ex.category !== 'warmup' && ex.category !== 'core' && !ssOn;
    return true;
  }
  function todayFilters(day) {
    var defs = [['all', 'همه'], ['warm', 'گرم‌کردن'], ['main', 'اصلی'], ['ss', 'سوپرست'], ['core', 'هسته']];
    var out = [];
    defs.forEach(function (d) {
      if (d[0] === 'all') { out.push(d); return; }
      var n = day.items.filter(function (it) { return itemFilterMatch(it, BY[it.id], d[0]); }).length;
      if (n > 0) out.push(d);
    });
    return out;
  }
  function currentItemId(day, log) {
    var counts = (log && log.counts) || {};
    for (var i = 0; i < day.items.length; i++) {
      if ((counts[day.items[i].id] || 0) < day.items[i].sets) return day.items[i].id;
    }
    return day.items.length ? day.items[day.items.length - 1].id : null;
  }
  function ssPartnerOf(day, item) {
    if (!item || !item.ss || item.ssOrder !== 1) return null;
    for (var i = 0; i < day.items.length; i++) {
      var it = day.items[i];
      if (it !== item && it.ss === item.ss && it.ssOrder === 2) return it;
    }
    return null;
  }
  function shortValFa(item, ex, d) {
    var unit = unitOf(item, ex);
    var v = (d && d.v !== null && d.v !== undefined) ? fa(d.v) + ' ' + unit : '—';
    if (d && d.load === 'kg' && d.kg) v += ' | ' + fa(d.kg) + ' کیلو';
    else if (d && d.load === 'band') v += ' | کش ' + FEAT.bandFa(d.band);
    return v;
  }
  function tlSetPillsHTML(item, ex, log, interactive) {
    var arr = (log.sets && log.sets[item.id]) || [];
    var out = '';
    for (var s = 0; s < item.sets; s++) {
      if (s < arr.length) {
        var st = arr[s];
        var txt = st.legacy ? 'ثبت قدیمی' : FEAT.fmtSetFa(ex, st);
        out += '<span class="tl-pill done"><b>ست ' + fa(s + 1) + ' ✓</b><i>|</i><span>' + esc(txt) + '</span></span>';
      } else if (s === arr.length && interactive) {
        var d = getDraft(item, ex, s, log);
        out += '<button class="tl-pill next" data-set="' + s + '" data-ex="' + item.id + '"><b>ثبت ست ' + fa(s + 1) + '</b><i>|</i><span>' + esc(shortValFa(item, ex, d)) + '</span></button>';
      } else {
        var dd = getDraft(item, ex, s, log);
        var v = (dd && dd.v !== null && dd.v !== undefined) ? dd.v : targetOf(item);
        out += '<span class="tl-pill up"><b>ست ' + fa(s + 1) + '</b><i>|</i><span>' + fa(v) + ' ' + unitOf(item, ex) + '</span></span>';
      }
    }
    return out;
  }
  function tlStageHTML(item, ex) {
    var ssOn = state.settings.supersets && item.ss;
    var close = Anim.isClose(ex.anim);
    var src = Anim.srcFor(ex.anim);
    if (!src) return '<div class="tl-stage is-error"><div class="media-fallback">تصویر این حرکت در دسترس نیست</div></div>';
    return '<button class="tl-stage" data-anim="' + item.id + '" aria-label="نمایش انیمیشن ' + esc(ex.fa) + '">' +
      '<img class="media-img" src="' + esc(src) + '" alt="انیمیشن حرکت ' + esc(ex.fa) + '" draggable="false" decoding="async" loading="lazy">' +
      (ssOn ? '<span class="tl-pill-top ss">' + item.ss + fa(item.ssOrder || 1) + ' | سوپرست</span>' : '') +
      (close ? '<span class="tl-pill-top close">نمایش نزدیک</span>' : '') +
      '</button>';
  }
  function tlItemHTML(item, ex, idx, log, opts) {
    var counts = log.counts || {};
    var doneCount = Math.min(item.sets, counts[item.id] || 0);
    var done = doneCount >= item.sets;
    var isCurrent = item.id === opts.currentId && !done;
    var openId = ui.todayOpen;
    var spotlight = openId ? openId === item.id : isCurrent;
    var expanded = !!ui.expand[item.id] && spotlight;
    var ssOn = state.settings.supersets && item.ss;
    var swapped = item.swappedFrom ? BY[item.swappedFrom] : null;
    var swapZones = (item.swapZones && item.swapZones.length) ? P.zoneListFa(item.swapZones) : '';
    var mildZones = (item.mildZones && item.mildZones.length) ? P.zoneListFa(item.mildZones) : '';
    var nodeCls = done ? 'done' : (isCurrent ? 'current' : 'up');
    var node = '<span class="tl-node ' + nodeCls + '">' + (done ? ICON.check : fa(idx + 1)) + '</span><i class="tl-wire ' + (done ? 'done' : '') + '"></i>';
    var inner = '';
    if (!spotlight) {
      if (done) {
        inner = '<button class="tl-compact tl-compact-done" data-expand="' + item.id + '" aria-label="باز کردن ' + esc(ex.fa) + '">' +
          '<span class="tlc-txt"><b>' + esc(ex.fa) + '</b><small dir="ltr" lang="en">' + esc(ex.en) + '</small></span>' +
          '<span class="tlc-tag">انجام شد ✓</span></button>';
      } else {
        inner = '<div class="tl-compact tl-compact-up">' +
          '<button class="tlc-main" data-expand="' + item.id + '" aria-label="باز کردن ' + esc(ex.fa) + '">' +
            '<span class="tlc-thumb">' + Anim.thumbHTML(ex) + '</span>' +
            '<span class="tlc-txt"><b>' + (ssOn ? '<span class="ss-badge ss-' + item.ss + '">' + item.ss + fa(item.ssOrder || 1) + '</span> ' : '') + esc(ex.fa) + '</b>' +
            '<small dir="ltr" lang="en">' + esc(ex.en) + '</small>' +
            '<em>' + P.fmtPrescription(item) + ' | استراحت ' + fa(item.rest) + ' ثانیه</em></span>' +
          '</button>' +
          (opts.interactive ? '<button class="tlc-focus" data-focus-open="' + item.id + '" aria-label="شروع ' + esc(ex.fa) + ' در Focus Flow">' + ICON.play + '</button>' : '') +
        '</div>';
      }
    } else {
      var prevIdx = Math.min(doneCount, Math.max(0, item.sets - 1));
      var prev = FEAT.prevSet(state, item.id, todayKey(), prevIdx) || FEAT.prevSet(state, item.id, todayKey(), 0);
      var prevTxt = prev ? FEAT.fmtSetFa(ex, prev.set) : '';
      var prevPill = prevTxt ? '<span class="tl-stage-pill prev">جلسهٔ قبل: ' + esc(prevTxt) + '</span>' : '';
      var presc = P.fmtPrescription(item);
      var adapt = (item.adaptNote ? '<div class="adapt-chip ' + (item.adapt === 'up' ? 'up' : 'down') + '">' + esc(item.adaptNote) + '</div>' : '') +
        (item.deload ? '<div class="adapt-chip deload">هفتهٔ سبک: حجم و شدت این حرکت کم شده</div>' : '');
      var notes = (swapped ? '<div class="swap-note">جایگزین ایمن' + (swapZones ? ' ' + esc(swapZones) : '') + (item.swapEquip ? ' (وسیلهٔ در دسترس نیست)' : '') + ' به‌جای «' + esc(swapped.fa) + '» — <span dir="ltr">' + esc(swapped.en) + '</span></div>' : '') +
        (mildZones ? '<div class="mild-note">احتیاط ' + esc(mildZones) + ': ست‌ها سبک‌تر شد؛ فقط بدون درد انجام بده</div>' : '');
      var noteView = state.exNotes[item.id] ? '<div class="ex-note-view">یادداشت: ' + esc(state.exNotes[item.id]) + '</div>' : '';
      inner = '<div class="tl-spot' + (done ? ' is-done' : '') + '">' +
        '<div class="tl-stage-wrap">' + tlStageHTML(item, ex) + prevPill + '</div>' +
        '<div class="tl-head">' +
          '<div class="tl-titles"><div class="tl-fa">' + (ssOn ? '<span class="ss-badge ss-' + item.ss + '">' + item.ss + fa(item.ssOrder || 1) + '</span> ' : '') + esc(ex.fa) +
            (swapped ? ' <span class="badge-safe">جایگزین ایمن</span>' : '') + (mildZones ? ' <span class="badge-caution">احتیاط</span>' : '') + '</div>' +
          '<div class="tl-en" dir="ltr" lang="en">' + esc(ex.en) + '</div></div>' +
          '<div class="tl-meta-right"><span class="mini-chip teal">' + presc + '</span><span class="mini-chip">استراحت ' + fa(item.rest) + ' ثانیه</span>' +
            (prevTxt ? '<span class="mini-chip prev-chip">جلسهٔ قبل: ' + esc(prevTxt) + '</span>' : '') + '</div>' +
        '</div>' +
        adapt + notes +
        '<div class="tl-setpills" role="group" aria-label="ست‌های ' + esc(ex.fa) + '">' + tlSetPillsHTML(item, ex, log, opts.interactive) + '</div>' +
        '<div class="tl-actions">' +
          (opts.interactive ? '<button class="tl-focus-btn" data-focus-open="' + item.id + '">' + ICON.play + ' شروع در <span dir="ltr">Focus Flow</span></button>' : '') +
          (opts.interactive ? '<button class="tl-detail-btn' + (expanded ? ' open' : '') + '" data-detail="' + item.id + '" aria-expanded="' + expanded + '">' + (expanded ? 'بستن جزئیات ست' : 'جزئیات کامل ست | RPE / بار / یادداشت') + '<span class="chev' + (expanded ? ' open' : '') + '">' + ICON.chev + '</span></button>' : '<div class="tl-preview-note">فقط تمرین امروز قابل ثبت است</div>') +
          (!isCurrent ? '<button class="tl-collapse-btn" data-collapse="' + item.id + '">بستن</button>' : '') +
        '</div>' +
        (expanded ? setLoggerHTML(item, ex, log) : '') +
        noteView +
        '</div>';
    }
    return '<div class="tl-item ' + nodeCls + (spotlight ? ' is-spot' : '') + '" data-tl="' + item.id + '" role="listitem">' +
      '<div class="tl-rail">' + node + '</div>' +
      '<div class="tl-card">' + inner + '</div>' +
    '</div>';
  }

  function renderToday() {
    var el = document.getElementById('view-today');
    if (!state.profile || !state.plan) { el.innerHTML = emptyIntroHTML(); return; }
    var today = todayKey(), todayW = faDow(today);
    if (ui.selectedDay === null || ui.selectedDay === undefined) ui.selectedDay = todayW;
    var selW = ui.selectedDay, isToday = selW === todayW;
    var selKey = isToday ? today : addDays(today, selW - todayW);
    var day = getSelectedDayObj(selW, selKey);
    var log = state.logs[isToday ? today : selKey] || { counts: {}, sets: {} };
    var counts = log.counts || {};
    var doneSets = 0;
    day.items.forEach(function (it) { doneSets += Math.min(it.sets, counts[it.id] || 0); });
    var isDone = !!(state.logs[selKey] && state.logs[selKey].done);
    var a = P.assess(state.profile);
    var streak = computeStreak();
    var isRoutine = !!day.custom;
    var curId = currentItemId(day, log);

    // day strip
    var strip = '<div class="day-strip">' + WD_SHORT.map(function (s, i) {
      var d = state.plan.days[i];
      var dk = addDays(today, i - todayW);
      var dDone = !!(state.logs[dk] && state.logs[dk].done);
      return '<button class="day-pill' + (d.type === 'recovery' ? ' recovery' : '') + (i === todayW ? ' today' : '') + (i === selW ? ' active' : '') + (dDone ? ' done' : '') + '" data-day="' + i + '" aria-label="' + WD_FA[i] + '"><span>' + s + '</span><i class="dp-dot"></i></button>';
    }).join('') + '</div>';

    var name = userName();
    var topMeta = '<div class="today-meta">' +
      '<div class="tm-greet"><b>سلام ' + esc(name || 'قهرمان') + ' 👋</b><span class="date-chip">' + esc(FEAT.jalaliDate(selKey)) + '</span></div>' +
      '<span class="mini-chip teal">سطح ' + fa(a.tier) + ' | ' + esc(a.tierInfo.shortFa) + '</span>' +
      '</div>';

    // bento header
    var pct = day.totalSets ? Math.round(doneSets / day.totalSets * 100) : 0;
    var titleMain = isRoutine ? '<div class="bh-title bh-title-fa">' + esc(day.titleFa) + '</div>'
      : '<div class="bh-title" dir="ltr" lang="en">' + esc(day.titleEn || 'Workout') + '</div>';
    var heroActions = '';
    if (isToday) {
      if (isDone) {
        heroActions = '<button class="btn btn-primary bh-cta" data-action="share-card" data-daykey="today">🏆 کارت اشتراک‌گذاری</button>' +
          '<button class="btn btn-soft bh-cta-ic" data-focus-open="__first" aria-label="مرور در Focus Flow">' + ICON.play + '</button>';
      } else {
        heroActions = '<button class="btn btn-primary bh-cta" data-focus-open="__first">' + ICON.play + ' شروع تمرین <small dir="ltr">Focus</small></button>' +
          (doneSets > 0 ? '<button class="btn btn-soft bh-btn2" data-action="finish-session">پایان جلسه</button>' : '') +
          '<button class="btn btn-soft bh-cta-ic" data-action="open-timer" aria-label="تایمر">' + ICON.timer + '</button>';
      }
    }
    var durMin = day.durationMin;
    if (log.startedAt) {
      var endMs = log.endedAt || log.doneAt || Date.now();
      if (endMs > log.startedAt) durMin = Math.max(1, Math.round((endMs - log.startedAt) / 60000));
    }
    var mini1 = '<div class="bento-mini"><div class="bm-top"><span class="bm-ico">🔥</span><b>' + fa(streak.current) + ' روز</b></div><span class="bm-lab">استریک فعلی</span></div>';
    var mini2 = '<div class="bento-mini"><div class="bm-top"><span class="bm-ico">⏱</span><b>' + fa(durMin) + ' دق</b></div><span class="bm-lab">مدت جلسه | ' + fa(day.items.length) + ' حرکت</span></div>';
    var bento = '<div class="bento' + (day.type === 'recovery' ? ' recovery' : '') + '">' +
      '<div class="bento-hero">' +
        '<div class="bh-top">' +
          '<div class="bh-titles">' + titleMain + '<div class="bh-sub">' + daySubHTML(day) + '</div></div>' +
          '<div class="bh-pct"><b>' + fa(pct) + '٪</b><span>انجام‌شده</span></div>' +
        '</div>' +
        '<div class="bh-progress"><i style="width:' + pct + '%"></i></div>' +
        '<div class="bh-line"><span><b>' + fa(doneSets) + '</b> ست از <b>' + fa(day.totalSets) + '</b> ست انجام‌شده</span><span>≈ ' + fa(day.durationMin) + ' دقیقه | ' + fa(day.items.length) + ' حرکت</span></div>' +
        (isToday ? '<div class="bh-actions">' + heroActions + '</div>' : '') +
      '</div>' +
      mini1 + mini2 +
      '</div>';

    var preview = isToday ? '' : '<div class="preview-note"><span>فقط تمرین امروز قابل تیک زدن است</span><button data-day="' + todayW + '">برگشت به امروز</button></div>';
    var deloadBanner = state.deload.active ? '<div class="deload-banner"><b>هفتهٔ سبک فعال است</b><span>هفتهٔ سبک از ' + esc(FEAT.jalaliDate(state.deload.startedAt || today)) + ' فعال است | حجم تمرین حدود ۳۵٪ و شدت حدود ۱۵٪ کم شده تا بدن کامل ریکاوری کند.</span></div>' : '';
    var inj = (state.profile && state.profile.injuries) || {};
    var carePill = Object.keys(inj).length ? '<button class="care-pill" data-action="goto-care">🛡 <span>' + esc(careSummaryText()) + '</span><em>نمایش ›</em></button>' : '';
    var routineBanner = (isToday && isRoutine) ? '<div class="routine-banner"><span>در حال اجرای روتین دلخواه: <b>' + esc(day.titleFa) + '</b></span><button data-action="exit-routine">خروج از روتین</button></div>' : '';
    var doneBanner = isDone ? '<div class="done-banner"><span class="db-ico">✓</span><div>' + (isToday ? 'تمرین امروز کامل شد! استریک فعلی: ' + fa(streak.current) + ' روز 🔥' : 'این روز کامل ثبت شده ✓') + '</div></div>' : '';
    var recNote = day.type === 'recovery' ? '<div class="note-line">روز بین تمرین‌هاست؛ این جلسهٔ سبک را انجام بده یا استراحت کن — استریک نمی‌شکنه.</div>' : '';

    // quick filter chips
    var filters = todayFilters(day);
    if (!filters.some(function (f) { return f[0] === ui.todayFilter; })) ui.todayFilter = 'all';
    var chipsHTML = '<div class="filter-chips" role="tablist" aria-label="فیلتر حرکات امروز">' + filters.map(function (f) {
      return '<button class="fchip' + (ui.todayFilter === f[0] ? ' active' : '') + '" data-tfilter="' + f[0] + '" role="tab" aria-selected="' + (ui.todayFilter === f[0]) + '">' + f[1] + '</button>';
    }).join('') + '</div>';

    // timeline
    var tl = '<div class="timeline" role="list">';
    var visible = 0;
    day.items.forEach(function (item, idx) {
      var ex = BY[item.id];
      if (!itemFilterMatch(item, ex, ui.todayFilter)) return;
      visible++;
      tl += tlItemHTML(item, ex, idx, log, { interactive: isToday, currentId: curId });
    });
    tl += '</div>';
    if (!day.items.length) {
      tl = '<div class="card"><div class="note-line" style="padding:0">برای این روز با محدودیت‌های فعلی (وسیله یا مراقبت) حرکتی باقی نمانده؛ از تب «برنامه» تجهیزات یا مراقبت را تنظیم کن.</div></div>';
    } else if (!visible) {
      tl += '<div class="card"><div class="note-line" style="padding:0">حرکتی در این فیلتر نیست.</div></div>';
    }

    el.innerHTML = strip + topMeta + preview + bento + doneBanner + deloadBanner + carePill + routineBanner + recNote + chipsHTML + tl;
  }
  function renderTodayKeepScroll() {
    var y = 0;
    try { y = window.scrollY || window.pageYOffset || 0; } catch (e) {}
    renderToday();
    try { window.scrollTo(0, y); } catch (e) {}
  }

  /* --------------------------- v1.4 Focus Flow mode ------------------------- */
  function focusFindPos(day, exId) {
    for (var i = 0; i < day.items.length; i++) if (day.items[i].id === exId) return i;
    return -1;
  }
  function focusNextIncomplete(day, lg, afterId) {
    var start = focusFindPos(day, afterId);
    var n = day.items.length;
    for (var k = 1; k <= n; k++) {
      var it = day.items[(start + k) % n];
      if ((lg.counts[it.id] || 0) < it.sets) return it;
    }
    return null;
  }
  function focusCtx() {
    if (!ui.focus) return null;
    var today = todayKey();
    var day = getSelectedDayObj(faDow(today), today);
    var item = day ? findItem(day, ui.focus.exId) : null;
    if (!item) return null;
    var lg = ensureLog(today);
    var arr = (lg.sets && lg.sets[item.id]) || [];
    var exDone = arr.length >= item.sets;
    var idx = exDone ? item.sets - 1 : arr.length;
    return { today: today, day: day, item: item, ex: BY[item.id], lg: lg, idx: idx, exDone: exDone, d: getDraft(item, BY[item.id], idx, lg) };
  }
  function openFocus(exId) {
    if (!state.profile || !state.plan) return;
    var today = todayKey(), todayW = faDow(today);
    ui.selectedDay = todayW;
    var day = getSelectedDayObj(todayW, today);
    if (!day || !day.items.length) { toast('برای امروز حرکتی نیست', 'warn'); return; }
    var lg = ensureLog(today);
    var target = null;
    if (exId && exId !== '__first') target = findItem(day, exId);
    if (!target) target = focusNextIncomplete(day, lg, day.items[day.items.length - 1].id) || day.items[0];
    ui.focus = { exId: target.id };
    ui.focusPop = null; ui.focusPaused = false;
    renderFocus();
    updateHeaderChips(); renderTimerBarHost();
    syncBackButton();
    haptic('select');
  }
  function closeFocus() {
    if (!ui.focus) return;
    ui.focus = null; ui.focusPop = null; ui.focusPaused = false;
    renderFocus();
    updateHeaderChips(); renderTimerBarHost();
    syncBackButton();
  }
  function focusFreeze() {
    var img = document.getElementById('focusImg');
    if (!img || !img.naturalWidth || !img.naturalHeight) return false;
    try {
      var canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
      var ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      var url = '';
      try { url = canvas.toDataURL('image/webp'); } catch (e1) { url = ''; }
      if (!url || url.indexOf('data:image') !== 0) { try { url = canvas.toDataURL('image/png'); } catch (e2) { url = ''; } }
      if (!url || url.indexOf('data:image') !== 0) return false;
      img.src = url;
      return true;
    } catch (e) { return false; }
  }
  function applyFocusPause() {
    if (!focusFreeze()) { ui.focusPaused = false; return; }
    var ico = document.getElementById('focusPauseIco');
    if (ico) { ico.innerHTML = ICON.play; ico.classList.add('paused'); }
  }
  function toggleFocusStage() {
    var img = document.getElementById('focusImg'); if (!img) return;
    ui.focusPaused = !ui.focusPaused;
    if (ui.focusPaused) {
      applyFocusPause();
    } else {
      var src = img.getAttribute('data-src');
      if (src) img.src = src;
      var ico = document.getElementById('focusPauseIco');
      if (ico) { ico.innerHTML = ICON.pause; ico.classList.remove('paused'); }
    }
    haptic('light');
  }
  function updateFocusLive() {
    var pill = document.getElementById('focusRestPill');
    if (!pill) return;
    if (timer.active) pill.textContent = timer.finished ? 'وقت تمرینه!' : fmtTime(timer.remainingMs);
    else if (suite.active) { var inf = suiteInfo(); if (inf) pill.textContent = inf.big; }
  }
  function renderFocus(keepScroll) {
    var root = document.getElementById('focusRoot');
    if (!root) return;
    document.body.classList.toggle('focus-open', !!ui.focus);
    if (!ui.focus) { root.innerHTML = ''; root.scrollTop = 0; return; }
    var today = todayKey();
    var day = getSelectedDayObj(faDow(today), today);
    var pos = focusFindPos(day, ui.focus.exId);
    if (pos < 0) { ui.focus = null; root.innerHTML = ''; document.body.classList.remove('focus-open'); return; }
    var keepY = keepScroll ? root.scrollTop : 0;
    var item = day.items[pos], ex = BY[item.id];
    var lg = ensureLog(today);
    var counts = lg.counts || {};
    var arr = (lg.sets && lg.sets[item.id]) || [];
    var doneCount = Math.min(item.sets, arr.length);
    var exDone = doneCount >= item.sets;
    var idx = exDone ? item.sets - 1 : doneCount;
    var d = getDraft(item, ex, idx, lg);
    var ssOn = state.settings.supersets && item.ss;
    var unit = unitOf(item, ex);
    var step = stepSize(item, ex);
    var isHold = (item.hold !== undefined || ex.is_hold);
    var streak = computeStreak();
    var allDoneAfter = day.items.every(function (it) {
      var c = (counts[it.id] || 0) + (it.id === item.id && !exDone ? 1 : 0);
      return c >= it.sets;
    });
    var partner = ssPartnerOf(day, item);
    var partnerOpen = partner && (counts[partner.id] || 0) < partner.sets;
    var hasPrev = pos > 0, hasNext = pos < day.items.length - 1;
    var swapped = item.swappedFrom ? BY[item.swappedFrom] : null;
    var mildZones = (item.mildZones && item.mildZones.length) ? P.zoneListFa(item.mildZones) : '';
    var prevIdxF = Math.min(doneCount, Math.max(0, item.sets - 1));
    var prevF = FEAT.prevSet(state, item.id, today, prevIdxF) || FEAT.prevSet(state, item.id, today, 0);
    var prevTxtF = prevF ? FEAT.fmtSetFa(ex, prevF.set) : '';

    // segmented progress
    var segs = day.items.map(function (it, i) {
      var exI = BY[it.id];
      var c = Math.min(it.sets, counts[it.id] || 0);
      var cls = c >= it.sets ? 'done' : (i === pos ? 'current' : (i < pos ? 'done-part' : 'up'));
      var fill = c >= it.sets ? 100 : (i === pos ? Math.round(c / it.sets * 100) : 0);
      return '<button class="ff-seg ' + cls + '" data-focus-jump="' + it.id + '" aria-label="پرش به ' + esc(exI.fa) + '"><i style="width:' + fill + '%"></i></button>';
    }).join('');

    // set dots
    var dots = '';
    for (var s = 0; s < item.sets; s++) {
      if (s < doneCount) dots += '<span class="ff-dot done">' + ICON.check + '</span>';
      else if (s === idx && !exDone) dots += '<span class="ff-dot current">' + fa(s + 1) + '</span>';
      else dots += '<span class="ff-dot up">' + fa(s + 1) + '</span>';
    }

    var dialVal = d.v === null || d.v === undefined ? 0 : d.v;
    var dial = '<div class="ff-dial">' +
      '<button class="ff-dial-btn" data-focus-dial="' + (-step) + '" aria-label="کمتر">−</button>' +
      '<div class="ff-dial-mid"><b id="focusDialVal">' + fa(dialVal) + '</b><span id="focusDialLab">' + (unit === 'ثانیه' ? 'ثانیه این ست' : 'تکرار این ست') + '</span></div>' +
      '<button class="ff-dial-btn" data-focus-dial="' + step + '" aria-label="بیشتر">+</button>' +
      '</div>' +
      (isHold ? '<button class="ff-hold-btn' + (suite.active && suite.mode === 'hold' ? ' running' : '') + '" data-focus-hold>' + ICON.timer + ' شروع تایمر نگه‌داشت (۳-۲-۱)</button>' : '');

    var loadTxt = d.load === 'kg' ? 'وزنه ' + fa(d.kg || 0) + ' کیلو' : (d.load === 'band' ? 'کش ' + FEAT.bandFa(d.band) : 'وزن بدن');
    var rpeTxt = d.rpe ? 'RPE ' + fa(d.rpe) : 'RPE';
    var restLive = (timer.active && !timer.finished) ? fmtTime(timer.remainingMs) : fmtTime(item.rest * 1000);
    var chips = '<div class="ff-chips">' +
      '<button class="ff-chip' + (d.load !== 'bw' ? ' on' : '') + '" data-focus-pop="load">' + esc(loadTxt) + '</button>' +
      '<button class="ff-chip' + (d.rpe ? ' on' : '') + '" data-focus-pop="rpe">' + rpeTxt + '</button>' +
      '<button class="ff-chip rest" data-focus-rest>' + ICON.timer + '<span id="focusRestPill">' + restLive + '</span></button>' +
      '</div>';

    var ctaLabel, ctaAttr;
    if (exDone) {
      var nxt = focusNextIncomplete(day, lg, item.id);
      if (nxt) { ctaLabel = 'حرکت بعدی: ' + esc(BY[nxt.id].fa) + ' ‹'; ctaAttr = ' data-focus-jump="' + nxt.id + '"'; }
      else { ctaLabel = '🏁 پایان جلسه'; ctaAttr = ' data-focus-end'; }
    } else if (ssOn && item.ssOrder === 1 && partnerOpen) {
      ctaLabel = '✓ ثبت ست ' + fa(idx + 1) + ' و برو به ' + item.ss + '2';
      ctaAttr = ' data-focus-cta';
    } else if (allDoneAfter) {
      ctaLabel = '🏁 ثبت آخرین ست و پایان جلسه';
      ctaAttr = ' data-focus-cta';
    } else {
      ctaLabel = '✓ ثبت ست ' + fa(idx + 1) + ' و شروع استراحت';
      ctaAttr = ' data-focus-cta';
    }

    var nextIt = null;
    for (var k = 1; k <= day.items.length; k++) {
      var cand = day.items[(pos + k) % day.items.length];
      if (cand.id === item.id) continue;
      if ((counts[cand.id] || 0) < cand.sets) { nextIt = cand; break; }
    }
    var nextCard = '';
    if (nextIt) {
      var nex = BY[nextIt.id];
      nextCard = '<button class="ff-next" data-focus-jump="' + nextIt.id + '">' +
        '<span class="ff-next-thumb">' + Anim.thumbHTML(nex) + '</span>' +
        '<span class="ff-next-txt"><small>بعدی در صف' + (state.settings.supersets && nextIt.ss ? ' | ' + nextIt.ss + fa(nextIt.ssOrder || 1) : '') + '</small><b>' + esc(nex.fa) + '</b><em>' + P.fmtPrescription(nextIt) + ' | وقفه ' + fa(nextIt.rest) + ' ثانیه</em></span>' +
        '<span class="ff-next-arrow">‹</span></button>';
    }

    var pop = '';
    if (ui.focusPop === 'load') {
      pop = '<div class="ff-pop-back" data-focus-pop-backdrop></div><div class="ff-pop" role="dialog" aria-label="انتخاب بار">' +
        '<div class="ff-pop-head"><b>بار این ست</b><button class="ff-pop-x" data-focus-pop-close aria-label="بستن">' + ICON.close + '</button></div>' +
        '<div class="ff-pop-row">' +
          [['bw', 'وزن بدن'], ['kg', 'وزنه'], ['band', 'کش']].map(function (x) { return '<button class="ff-pop-btn' + (d.load === x[0] ? ' on' : '') + '" data-focus-load="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
        '</div>' +
        (d.load === 'kg' ? '<div class="ff-pop-kg"><button class="ff-dial-btn sm" data-focus-kg="-1" aria-label="کمتر">−</button><b id="focusKgVal">' + fa(d.kg || 0) + ' کیلوگرم</b><button class="ff-dial-btn sm" data-focus-kg="1" aria-label="بیشتر">+</button></div>' : '') +
        (d.load === 'band' ? '<div class="ff-pop-row">' + [['light', 'سبک'], ['medium', 'متوسط'], ['heavy', 'سنگین']].map(function (x) { return '<button class="ff-pop-btn' + (d.band === x[0] ? ' on' : '') + '" data-focus-band="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' : '') +
        '</div>';
    } else if (ui.focusPop === 'rpe') {
      pop = '<div class="ff-pop-back" data-focus-pop-backdrop></div><div class="ff-pop" role="dialog" aria-label="انتخاب RPE">' +
        '<div class="ff-pop-head"><b>شدت درک‌شده (RPE)</b><button class="ff-pop-x" data-focus-pop-close aria-label="بستن">' + ICON.close + '</button></div>' +
        '<div class="ff-pop-row">' + [6, 7, 8, 9, 10].map(function (n) { return '<button class="ff-pop-btn' + (d.rpe === n ? ' on' : '') + '" data-focus-rpe="' + n + '">RPE ' + fa(n) + '</button>'; }).join('') + '</div>' +
        '<button class="ff-pop-btn wide" data-focus-rpe="0">بدون RPE</button></div>';
    }

    var dayTitle = day.custom ? '<span>' + esc(day.titleFa) + '</span>' : '<span dir="ltr" lang="en">' + esc(day.titleEn || 'Workout') + '</span>';
    var subTitle = day.custom ? '<span dir="ltr">Custom Routine</span>' : (day.titleEnSub ? '<span dir="ltr">' + esc(day.titleEnSub) + '</span> | ' + esc(day.titleFa) : esc(day.titleFa));
    var notesF = (swapped ? '<div class="swap-note">جایگزین ایمن به‌جای «' + esc(swapped.fa) + '»</div>' : '') +
      (mildZones ? '<div class="mild-note">احتیاط ' + esc(mildZones) + ': فقط بدون درد انجام بده</div>' : '') +
      (item.adaptNote ? '<div class="adapt-chip ' + (item.adapt === 'up' ? 'up' : 'down') + '">' + esc(item.adaptNote) + '</div>' : '') +
      (item.deload ? '<div class="adapt-chip deload">هفتهٔ سبک: حجم و شدت این حرکت کم شده</div>' : '');

    var html = '<div class="ff-page">' +
      '<div class="ff-top">' +
        '<button class="ff-close" data-focus-close aria-label="بستن Focus Flow">' + ICON.close + '</button>' +
        '<div class="ff-top-mid"><div class="ff-en">FOCUS FLOW<i>|</i>حرکت ' + fa(pos + 1) + ' از ' + fa(day.items.length) + '</div>' +
        '<div class="ff-daytitle">' + dayTitle + '</div><div class="ff-daysub">' + subTitle + '</div></div>' +
        '<span class="ff-streak">🔥 ' + fa(streak.current) + '</span>' +
      '</div>' +
      '<div class="ff-progress" role="tablist" aria-label="پیشرفت حرکات">' + segs + '</div>' +
      '<div class="ff-navrow">' +
        '<button class="ff-navbtn" data-focus-prev' + (hasPrev ? '' : ' disabled') + ' aria-label="حرکت قبلی">‹ قبلی</button>' +
        '<span class="ff-count">' + fa(idx + 1) + ' از ' + fa(item.sets) + ' ست' + (exDone ? ' | کامل ✓' : '') + '</span>' +
        '<button class="ff-navbtn" data-focus-next' + (hasNext ? '' : ' disabled') + ' aria-label="حرکت بعدی">بعدی ›</button>' +
      '</div>' +
      '<div class="ff-card' + (exDone ? ' is-done' : '') + '">' +
        '<div class="ff-stage-wrap">' +
          '<button class="ff-stage" data-focus-stage aria-label="پخش یا توقف انیمیشن">' +
            '<img class="media-img" id="focusImg" data-src="' + esc(Anim.srcFor(ex.anim)) + '" src="' + esc(Anim.srcFor(ex.anim)) + '" alt="انیمیشن ' + esc(ex.fa) + '" draggable="false" decoding="async">' +
            (ssOn ? '<span class="tl-pill-top ss">' + item.ss + fa(item.ssOrder || 1) + ' | سوپرست</span>' : '') +
            (Anim.isClose(ex.anim) ? '<span class="tl-pill-top close">نمایش نزدیک</span>' : '') +
            '<span class="ff-pause-ico" id="focusPauseIco">' + ICON.pause + '</span>' +
          '</button>' +
          (prevTxtF ? '<span class="tl-stage-pill prev">جلسهٔ قبل: ' + esc(prevTxtF) + '</span>' : '') +
        '</div>' +
        '<div class="ff-head">' +
          '<div class="ff-titles"><div class="ff-fa">' + esc(ex.fa) + (swapped ? ' <span class="badge-safe">جایگزین ایمن</span>' : '') + (mildZones ? ' <span class="badge-caution">احتیاط</span>' : '') + '</div><div class="ff-en-sub" dir="ltr" lang="en">' + esc(ex.en) + '</div></div>' +
          '<div class="ff-dots" aria-label="ست‌ها">' + dots + '</div>' +
        '</div>' +
        notesF +
        dial + chips +
        '<button class="ff-cta"' + ctaAttr + '>' + ctaLabel + '</button>' +
      '</div>' +
      nextCard +
      pop +
    '</div>';

    root.innerHTML = html;
    root.scrollTop = keepY;
    if (ui.focusPaused) {
      var im = document.getElementById('focusImg');
      if (im && im.complete && im.naturalWidth > 0) applyFocusPause();
      else if (im) im.addEventListener('load', function () { if (ui.focusPaused) applyFocusPause(); });
    }
    updateFocusLive();
  }
  function focusLogCurrent() {
    if (!ui.focus || !state.profile) return;
    var c = focusCtx(); if (!c || c.exDone) return;
    var exIdF = c.item.id, idxF = c.idx;
    var res = logSet(exIdF, idxF, { type: c.d.type, v: c.d.v, load: c.d.load, kg: c.d.kg, band: c.d.band, rpe: c.d.rpe });
    if (!res || !res.ok) return;
    if (res.allDone) { closeFocus(); return; }
    ui.focusPop = null; ui.focusPaused = false;
    var todayF = todayKey();
    var lgF = state.logs[todayF];
    var dayF = getSelectedDayObj(faDow(todayF), todayF);
    var itemF = findItem(dayF, exIdF);
    if (!itemF) { renderFocus(); return; }
    var arrF = (lgF.sets && lgF.sets[exIdF]) || [];
    var doneNow = arrF.length >= itemF.sets;
    var partnerF = ssPartnerOf(dayF, itemF);
    if (state.settings.supersets && partnerF && (lgF.counts[partnerF.id] || 0) < partnerF.sets) {
      ui.focus.exId = partnerF.id;
    } else if (doneNow) {
      var nxtF = focusNextIncomplete(dayF, lgF, exIdF);
      if (nxtF) ui.focus.exId = nxtF.id;
    }
    renderFocus();
  }

  /* ------------------- v1.3 set logging engine (per-set) -------------------- */
  function logSet(exId, idx, data) {
    if (!state.profile) return { ok: false };
    var today = todayKey(), todayW = faDow(today);
    if (ui.selectedDay !== todayW) return { ok: false };
    var day = getSelectedDayObj(todayW, today);
    var item = findItem(day, exId); if (!item) return { ok: false };
    var lg = ensureLog(today);
    if (day.custom && day.routineId) { lg.routineId = day.routineId; lg.titleFa = day.titleFa; lg.dayType = day.type; }
    lg.titleEn = day.custom ? 'Custom Routine' : (day.titleEn || ''); lg.titleEnSub = day.titleEnSub || '';
    var arr = lg.sets[exId] || (lg.sets[exId] = []);
    if (idx < arr.length) {
      // toggle off: remove this set and everything after it
      arr.length = idx;
      lg.counts[exId] = arr.length;
      if (lg.done) { lg.done = false; lg.type = null; lg.doneAt = null; }
      if (lg.prs) lg.prs = lg.prs.filter(function (p) { return !(p.exId === exId && p.idx >= idx); });
      delete ui.drafts[draftKey(exId, idx)];
      haptic('select');
      saveState(); renderTodayKeepScroll(); updateHeaderChips();
      if (ui.focus) renderFocus(true);
      return { ok: true, undone: true };
    }
    if (idx !== arr.length || arr.length >= item.sets) return { ok: false };
    var set = { type: 'main', v: null, load: 'bw', kg: 0, band: null, rpe: null, at: Date.now() };
    if (data) {
      set.type = (data.type === 'warm' || data.type === 'fail') ? data.type : 'main';
      set.v = (data.v === null || data.v === undefined || data.v === '' || isNaN(+data.v)) ? null : Math.max(0, Math.round(+data.v));
      set.load = (data.load === 'kg' || data.load === 'band') ? data.load : 'bw';
      set.kg = set.load === 'kg' ? Math.max(0, Math.round(+data.kg || 0)) : 0;
      set.band = set.load === 'band' ? (data.band || 'medium') : null;
      set.rpe = (data.rpe !== null && data.rpe !== undefined && +data.rpe >= 6 && +data.rpe <= 10) ? Math.round(+data.rpe) : null;
    }
    arr.push(set);
    lg.counts[exId] = arr.length;
    if (!lg.startedAt) lg.startedAt = Date.now();
    if (lg.done) { lg.done = false; lg.doneAt = null; }
    var pr = FEAT.checkPR(state, exId, set);
    if (pr.isPR) {
      lg.prs = lg.prs || [];
      lg.prs.push({ exId: exId, idx: idx, text: pr.text, at: Date.now() });
      showPRToast(pr);
    } else {
      haptic('light'); ensureAudio();
    }
    delete ui.drafts[draftKey(exId, idx)];
    var allDone = day.items.length > 0 && day.items.every(function (it) { return (lg.counts[it.id] || 0) >= it.sets; });
    if (allDone) {
      lg.done = true; lg.type = day.type; lg.doneAt = Date.now(); lg.totalSets = day.totalSets;
      lg.titleFa = day.titleFa; lg.titleEn = day.custom ? 'Custom Routine' : (day.titleEn || ''); lg.titleEnSub = day.titleEnSub || ''; lg.dayType = day.type;
      if (day.custom && day.routineId) lg.routineId = day.routineId;
      lg.endedAt = lg.doneAt;
      saveState(); haptic('success');
      renderTodayKeepScroll(); updateHeaderChips(); syncBackButton();
      if (ui.focus) renderFocus(true);
      toast('🔥 تمرین امروز کامل شد! استریک: ' + fa(computeStreak().current) + ' روز', 'success');
      setTimeout(function () { if (!ui.sheet) openFeedbackModal(today); }, 450);
      return { ok: true, allDone: true };
    }
    if (arr.length === item.sets) { haptic('success'); toast('«' + BY[exId].fa + '» کامل شد ✓', 'success'); }
    saveState(); renderTodayKeepScroll(); updateHeaderChips();
    if (ui.focus) renderFocus(true);
    if (state.settings.autoRest) {
      if (state.settings.supersets && item.ss && item.ssOrder === 1 && item.ssRest) {
        var partner = null;
        for (var i = 0; i < day.items.length; i++) if (day.items[i].ss === item.ss && day.items[i].ssOrder === 2) partner = day.items[i];
        startTimer(item.ssRest, partner ? { fa: BY[partner.id].fa, en: BY[partner.id].en, sub: 'جفت ' + item.ss + '2 | بدون استراحت کامل' } : null);
      } else {
        startTimer(item.rest, nextUp(day, lg, exId));
      }
    }
    return { ok: true };
  }
  function quickLogSet(exId, idx) {
    if (!state.profile) return;
    var today = todayKey(), todayW = faDow(today);
    if (ui.selectedDay !== todayW) return;
    var day = getSelectedDayObj(todayW, today);
    var item = findItem(day, exId); if (!item) return;
    var lg = ensureLog(today);
    var arr = lg.sets[exId] || [];
    if (idx < arr.length) { logSet(exId, idx, null); return; }
    if (idx !== arr.length || arr.length >= item.sets) return;
    var d = getDraft(item, BY[exId], idx, lg);
    logSet(exId, idx, { type: d.type, v: d.v, load: d.load, kg: d.kg, band: d.band, rpe: d.rpe });
  }
  function completeHoldSet(exId, idx, sec) {
    if (!state.profile) return;
    var today = todayKey(), todayW = faDow(today);
    if (ui.selectedDay !== todayW) return;
    var day = getSelectedDayObj(todayW, today);
    var item = findItem(day, exId); if (!item) return;
    var lg = ensureLog(today);
    if ((lg.sets[exId] || []).length > idx) { toast('این ست قبلاً ثبت شده بود', 'warn'); return; }
    var d = getDraft(item, BY[exId], idx, lg);
    d.v = Math.max(1, Math.round(sec));
    logSet(exId, idx, { type: d.type, v: d.v, load: d.load, kg: d.kg, band: d.band, rpe: d.rpe });
    toast('زمان نگه‌داشت ثبت شد: ' + fa(Math.round(sec)) + ' ثانیه', 'success');
  }
  function nextUp(day, lg, currentExId) {
    for (var i = 0; i < day.items.length; i++) {
      var it = day.items[i];
      if ((lg.counts[it.id] || 0) < it.sets) {
        var ex = BY[it.id];
        return { fa: ex.fa, en: ex.en, sub: it.id === currentExId ? 'ست بعدی' : 'تمرین بعدی' };
      }
    }
    return null;
  }
  function heroStart() {
    var cards = document.querySelectorAll('#view-today .ex-card');
    for (var i = 0; i < cards.length; i++) {
      if (!cards[i].classList.contains('is-done')) {
        cards[i].scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
  }

  /* -------------- v1.3 end-of-session feedback, summary & share ------------ */
  function sessionStats(dayKey) {
    var lg = state.logs[dayKey] || {};
    var sets = FEAT.sumCounts(lg);
    var sec = null;
    if (lg.startedAt) {
      var end = lg.endedAt || lg.doneAt || null;
      if (end && end >= lg.startedAt) sec = Math.round((end - lg.startedAt) / 1000);
    }
    return { sets: sets, sec: sec, prs: lg.prs || [], feedback: lg.feedback || null, done: !!lg.done };
  }
  function openFeedbackModal(dayKey) {
    dayKey = dayKey || todayKey();
    var lg = state.logs[dayKey];
    if (!lg || FEAT.sumCounts(lg) === 0) { toast('اول حداقل یک ست ثبت کن', 'warn'); return; }
    ui.feedback = { dayKey: dayKey, feel: (lg.feedback && lg.feedback.feel) || null, prevFeel: (lg.feedback && lg.feedback.feel) || null, note: (lg.feedback && lg.feedback.note) || '' };
    openSheet(feedbackHTML(), 'feedback');
  }
  function feedbackHTML() {
    var f = ui.feedback; if (!f) return '';
    var st = sessionStats(f.dayKey);
    var feels = [['easy', 'خیلی راحت'], ['ok', 'متعادل'], ['hard', 'سنگین بود']];
    var day = state.plan.days[faDow(f.dayKey)];
    var title = (state.logs[f.dayKey] && state.logs[f.dayKey].titleFa) || (day ? day.titleFa : 'جلسهٔ تمرین');
    var titleEnFb = (state.logs[f.dayKey] && state.logs[f.dayKey].titleEn) || (day ? day.titleEn : '');
    return '<div class="grabber"></div>' +
      '<div class="sheet-head"><div class="sheet-head-title"><span class="mini-chip teal">بازخورد پایان جلسه</span><span class="mini-chip" dir="ltr">SESSION FEEDBACK</span></div>' +
      '<button class="icon-btn" data-close aria-label="بستن">' + ICON.close + '</button></div>' +
      '<div class="fb-title">' + esc(title) + (titleEnFb ? ' <small dir="ltr" lang="en">' + esc(titleEnFb) + '</small>' : '') + '</div>' +
      '<div class="fb-stats"><span><b>' + fa(st.sets) + '</b> ست</span><span>' + (st.sec === null ? 'زمان: —' : 'زمان ' + FEAT.fmtClock(st.sec)) + '</span>' + (st.prs.length ? '<span class="fb-pr">🏆 ' + fa(st.prs.length) + ' رکورد جدید</span>' : '') + '</div>' +
      '<div class="fb-q">این جلسه چطور بود؟</div>' +
      '<div class="fb-feels">' + feels.map(function (x) {
        return '<button class="fb-feel' + (f.feel === x[0] ? ' on' : '') + '" data-fb-feel="' + x[0] + '" aria-pressed="' + (f.feel === x[0]) + '">' + x[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="note-line" style="padding:2px 2px 6px">بازخورد تو هدف جلسهٔ بعد را خودکار تنظیم می‌کند: «خیلی راحت» → ۱ تکرار یا ۲ ثانیه بیشتر (و بعد از دو جلسهٔ راحت، یک ست بیشتر)، «متعادل» → بدون تغییر، «سنگین بود» → حدود ۱۰٪ سبک‌تر و ۱۵ ثانیه استراحت بیشتر.</div>' +
      '<input class="fb-note" type="text" maxlength="120" data-fb-note value="' + esc(f.note) + '" placeholder="یادداشت کوتاه (اختیاری) — مثلاً خواب کم بود">' +
      '<div class="fb-actions"><button class="btn btn-primary" data-fb-submit' + (f.feel ? '' : ' disabled') + '>ثبت بازخورد</button><button class="btn btn-ghost" data-close>بعداً</button></div>';
  }
  function submitFeedback() {
    var f = ui.feedback; if (!f || !f.feel) return;
    var lg = state.logs[f.dayKey]; if (!lg) return;
    if (!lg.endedAt) lg.endedAt = Date.now();
    lg.feedback = { feel: f.feel, note: String(f.note || '').slice(0, 120), at: Date.now() };
    var ids = Object.keys(lg.sets || {}).filter(function (id) { return (lg.sets[id] || []).length > 0; });
    var cats = FEAT.categoriesOfIds(ids);
    if (!cats.length) cats = FEAT.categoriesOfDay(state.plan.days[faDow(f.dayKey)]);
    var prevFeel = f.prevFeel || null;
    cats.forEach(function (cat) {
      var a = state.adaptive[cat] || (state.adaptive[cat] = { easyStreak: 0, lastFeel: null });
      // re-submitting feedback for the same session: first undo the previous effect
      if (prevFeel === 'easy' && (a.easyStreak || 0) > 0) a.easyStreak = a.easyStreak - 1;
      if (f.feel === 'easy') { a.easyStreak = (a.easyStreak || 0) + 1; a.lastFeel = 'easy'; }
      else if (f.feel === 'hard') { a.easyStreak = 0; a.lastFeel = 'hard'; }
      else { a.easyStreak = 0; a.lastFeel = 'ok'; }
      a.at = Date.now();
    });
    regeneratePlan();
    saveState(); haptic('success');
    ui.feedback = null;
    showSessionSummary(f.dayKey);
  }
  function showSessionSummary(dayKey) {
    var st = sessionStats(dayKey);
    var lg = state.logs[dayKey] || {};
    var fb = st.feedback;
    var fbLine = fb ? ('بازخورد تو ثبت شد: ' + (FEAT.FEEL_FA[fb.feel] || fb.feel) + (fb.feel === 'ok' ? ' | هدف جلسهٔ بعد بدون تغییر' : (fb.feel === 'easy' ? ' | هدف جلسهٔ بعد کمی بالاتر' : ' | هدف جلسهٔ بعد حدود ۱۰٪ سبک‌تر'))) : 'بدون بازخورد';
    var prList = st.prs.length ? '<div class="sum-prs">' + st.prs.map(function (p) { return '<div class="sum-pr">🏆 ' + esc(p.text) + '</div>'; }).join('') + '</div>' : '';
    var html = '<div class="grabber"></div>' +
      '<div class="sheet-head"><div class="sheet-head-title"><span class="mini-chip green">خلاصهٔ جلسه</span></div><button class="icon-btn" data-close aria-label="بستن">' + ICON.close + '</button></div>' +
      '<div class="sum-title">' + esc(lg.titleFa || 'جلسهٔ تمرین') + (lg.titleEn ? ' <small dir="ltr" lang="en">' + esc(lg.titleEn) + '</small>' : '') + '</div>' +
      '<div class="sum-stats"><div><b>' + fa(st.sets) + '</b><span>ست کامل</span></div><div><b>' + (st.sec === null ? '—' : FEAT.fmtClock(st.sec)) + '</b><span>زمان جلسه</span></div><div><b>' + fa(computeStreak().current) + '</b><span>روز استریک</span></div></div>' +
      prList +
      '<div class="note-line" style="padding:2px 2px">' + esc(fbLine) + '</div>' +
      '<div class="fb-actions"><button class="btn btn-primary" data-action="share-card" data-daykey="' + dayKey + '">ساخت کارت اشتراک‌گذاری</button><button class="btn btn-ghost" data-close>بستن</button></div>';
    openSheet(html, 'summary');
  }
  function dataUrlToBlob(dataUrl) {
    var parts = dataUrl.split(',');
    var bin = atob(parts[1] || '');
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: 'image/png' });
  }
  function openShareModal(dayKey) {
    dayKey = (dayKey === 'today' || !dayKey) ? todayKey() : dayKey;
    ui.shareData = null;
    openSheet('<div class="grabber"></div><div class="sheet-head"><div class="sheet-head-title"><span class="mini-chip teal">کارت اشتراک‌گذاری</span><span class="mini-chip" dir="ltr">1080×1350</span></div><button class="icon-btn" data-close aria-label="بستن">' + ICON.close + '</button></div><div class="share-loading" id="sharePreview">در حال ساخت کارت...</div>', 'share');
    var streak = computeStreak().current;
    FEAT.renderShareCard(state, dayKey, { streak: streak }).then(function (dataUrl) {
      ui.shareData = { dataUrl: dataUrl, filename: 'calisthenics-share-' + dayKey + '.png' };
      var host = document.getElementById('sharePreview'); if (!host) return;
      host.className = '';
      host.innerHTML = '<img class="share-img" alt="کارت اشتراک‌گذاری تمرین" src="' + dataUrl + '">' +
        '<div class="share-actions"><button class="btn btn-primary" data-share-file>ذخیره / اشتراک‌گذاری</button>' +
        '<a class="btn btn-soft" data-share-download download="' + ui.shareData.filename + '" href="' + dataUrl + '">دانلود مستقیم</a></div>' +
        '<div class="share-hint">در تلگرام iOS اگر دکمهٔ دانلود کار نکرد، انگشت را روی تصویر نگه دار و «ذخیره در عکس‌ها» را انتخاب کن.</div>';
    }).catch(function () {
      var host = document.getElementById('sharePreview'); if (host) host.innerHTML = '<div class="note-line">ساخت کارت ممکن نشد؛ دوباره تلاش کن.</div>';
    });
  }
  function shareImageFile() {
    if (!ui.shareData) return;
    try {
      var blob = dataUrlToBlob(ui.shareData.dataUrl);
      var file = new File([blob], ui.shareData.filename, { type: 'image/png' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'کارت تمرین کلیستنیکس' }).catch(function () {});
        haptic('success');
        return;
      }
    } catch (e) {}
    // fallback: try download anchor; otherwise tell user to long-press the image
    var a = document.querySelector('[data-share-download]');
    if (a && typeof a.click === 'function') {
      try { a.click(); haptic('select'); toast('اگر دانلود شروع نشد، روی تصویر نگه دار و ذخیره کن', 'warn'); return; } catch (e2) {}
    }
    toast('روی تصویر نگه دار و «ذخیره در عکس‌ها» را بزن', 'warn');
  }
  function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { toast('متن کپی شد', 'success'); }, function () { legacyCopy(text); });
        return;
      }
    } catch (e) {}
    legacyCopy(text);
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      toast(ok ? 'متن کپی شد' : 'کپی نشد؛ متن را دستی انتخاب کن', ok ? 'success' : 'warn');
    } catch (e) { toast('کپی در این مرورگر ممکن نشد', 'warn'); }
  }

  /* -------------------------------- PLAN tab -------------------------------- */
  /* ------------------------- v1.3 PLAN tab (3 segments) --------------------- */
  function weeksSinceDeload() {
    var base = (state.deload && state.deload.lastDeloadAt) || state.onboardedAt || todayKey();
    var diff = Math.round((parseKey(todayKey()) - parseKey(base)) / 86400000);
    return Math.max(0, Math.floor(diff / 7));
  }
  function toggleDeload() {
    state.deload = state.deload || { active: false, startedAt: null, lastDeloadAt: null };
    var nowOn = !state.deload.active;
    state.deload.active = nowOn;
    if (nowOn) { state.deload.startedAt = todayKey(); state.deload.lastDeloadAt = todayKey(); }
    regeneratePlan(); saveState(); haptic('select'); renderAll();
    toast(nowOn ? 'هفتهٔ سبک فعال شد: حجم ۳۵٪ و شدت ۱۵٪ کمتر' : 'هفتهٔ سبک خاموش شد؛ برنامه به حالت عادی برگشت', 'success');
  }
  function toggleEquip(tag) {
    var p = state.profile; if (!p) return;
    p.equipment = P.normalizeEquipment(p.equipment);
    p.equipment[tag] = !p.equipment[tag];
    regeneratePlan(); saveState(); haptic('select'); renderAll();
    toast('تجهیزات به‌روز شد؛ برنامه با جایگزین‌های ایمن بازچینی شد', 'success');
  }
  function toggleSupersets() {
    state.settings.supersets = !state.settings.supersets;
    saveState(); haptic('select'); renderAll();
    toast(state.settings.supersets ? 'سوپرست‌ها (A1/A2) روشن شد' : 'سوپرست‌ها خاموش شد؛ حرکات معمولی اجرا می‌شوند', 'success');
  }
  function planHeaderHTML(a) {
    var html = '';
    html += '<div class="level-card"><div class="lc-top"><div class="lc-tier"><span class="tier-num">' + fa(a.tier) + '</span>' +
      '<div><div class="lc-fa">' + a.tierInfo.fa + '</div><div class="lc-en" dir="ltr">' + a.tierInfo.en + '</div></div></div>' +
      '<div class="lc-score"><b>' + fa(Math.round(a.score)) + '</b><span>امتیاز از ۱۰۰</span></div></div>' +
      '<div class="progress"><i style="width:' + Math.round(a.score) + '%"></i></div>' +
      '<div class="lc-hint">' + esc(a.nextHintFa) + '</div>' +
      '<div class="lc-actions"><button class="btn btn-soft btn-sm" data-action="reassess">بازارزیابی رکوردها</button><button class="btn btn-soft btn-sm" data-action="goto-today">رفتن به امروز</button><button class="btn btn-soft btn-sm" data-action="goto-care">مراقبت و جایگزین‌ها</button></div></div>';
    html += '<div class="imbalance-card' + (a.imbalance.type === 'balanced' ? '' : ' warn') + '"><span class="ic">' + (a.imbalance.type === 'balanced' ? '⚖️' : '🎯') + '</span>' +
      '<div><b>' + esc(a.imbalance.titleFa) + '</b>' + esc(a.imbalance.tipFa) + '</div></div>';
    return html;
  }
  function planSegHTML() {
    var segs = [['weekly', 'برنامهٔ هفتگی'], ['skills', 'مسیر مهارت‌ها'], ['custom', 'روتین دلخواه']];
    return '<div class="pseg" role="tablist" aria-label="بخش‌های برنامه">' + segs.map(function (s) {
      return '<button class="pseg-btn' + (ui.planSeg === s[0] ? ' active' : '') + '" data-plan-seg="' + s[0] + '" role="tab" aria-selected="' + (ui.planSeg === s[0]) + '">' + s[1] + '</button>';
    }).join('') + '</div>';
  }
  function weeklyPlanHTML(a, plan) {
    var p = state.profile;
    var tiers = P.exercisesByTier();
    var html = '';
    var dl = !!(state.deload && state.deload.active);
    var wks = weeksSinceDeload();
    html += '<div class="card deload-card' + (dl ? ' on' : '') + '">' +
      '<div class="toggle-row" style="border-top:none;padding-top:0"><div>حالت هفتهٔ سبک (Deload)<span class="tr-sub">یک هفته کاهش حدود ۳۵٪ حجم و ۱۵٪ شدت برای ریکاوری</span></div>' +
      '<button class="toggle' + (dl ? ' on' : '') + '" data-action="toggle-deload" role="switch" aria-checked="' + dl + '" aria-label="حالت هفتهٔ سبک"></button></div>' +
      (dl
        ? '<div class="deload-on-note">هفتهٔ سبک از ' + FEAT.jalaliDate(state.deload.startedAt || todayKey()) + ' فعال است | ست‌ها و تکرارها کم شده و در «امروز» با بنر هفتهٔ سبک مشخص است.</div>'
        : '<div class="note-line" style="padding:0">' + (wks >= 4 ? 'از آخرین هفتهٔ سبک ' + fa(wks) + ' هفته گذشته؛ پیشنهاد می‌شود حالا یک هفتهٔ سبک روشن کنی.' : 'از آخرین هفتهٔ سبک ' + fa(wks) + ' هفته گذشته (پیشنهاد: هر ۴ تا ۵ هفته).') + '</div>') +
      '</div>';

    var eq = P.normalizeEquipment(p.equipment);
    var eqItems = [['bar', 'بارفیکس', 'Pull-up bar'], ['dip', 'پارالل / دیپ', 'Dip bars'], ['rings', 'حلقه‌های ژیمناستیک', 'Rings'], ['bands', 'کش مقاومتی', 'Resistance bands'], ['weight', 'وزنه اضافه / جلیقه', 'Added weight']];
    html += '<div class="card equip-card"><div class="box-title" style="margin:0 0 4px">تجهیزات من</div>' +
      '<div class="note-line" style="padding:0 0 6px">هر وسیله را که نداری خاموش کن؛ حرکات وابسته با جایگزین ایمن و بدون تداخل با مراقبت عوض می‌شوند. کش و وزنه گزینه‌های بار در ثبت ست‌ها را باز می‌کنند.</div>' +
      '<div class="equip-grid">' + eqItems.map(function (it) {
        var on = !!eq[it[0]];
        return '<button class="equip-chip' + (on ? ' on' : '') + '" data-equip="' + it[0] + '" aria-pressed="' + on + '"><span class="eq-fa">' + it[1] + '</span><small dir="ltr" lang="en">' + it[2] + '</small>' + (on ? '<span class="eq-ok">' + ICON.check + '</span>' : '') + '</button>';
      }).join('') + '</div>' +
      '<div class="toggle-row"><div>نمایش جفت‌های سوپرست (A1 / A2)<span class="tr-sub">با روشن بودن، بعد از A1 فقط وقفهٔ کوتاه است و استراحت کامل بعد از A2 شروع می‌شود</span></div>' +
      '<button class="toggle' + (state.settings.supersets ? ' on' : '') + '" data-action="toggle-supersets" role="switch" aria-checked="' + (!!state.settings.supersets) + '" aria-label="سوپرست"></button></div></div>';

    html += '<div class="sec-head"><span class="sec-fa">برنامهٔ هفتگی</span><span class="sec-en" dir="ltr">WEEKLY PLAN</span><span class="sec-count">' + fa(plan.daysPerWeek) + ' روز تمرین و ریکاوری</span></div>';
    html += '<div class="week-list">';
    plan.days.forEach(function (day, i) {
      var open = ui.planOpenDay === i;
      html += '<div class="week-card card" style="padding:0"><button class="day-row-head' + (day.type === 'recovery' ? ' is-recovery' : '') + '" data-plan-day="' + i + '" aria-expanded="' + open + '">' +
        '<span class="dr-day">' + WD_FA[i] + '</span>' +
        '<span class="dr-main"><span class="dr-fa">' + esc(day.titleFa) + '</span><span class="dr-en" dir="ltr">' + esc(day.titleEn) + '</span></span>' +
        '<span class="dr-right"><span class="mini-chip ' + (day.type === 'workout' ? 'teal' : '') + '">' + (day.type === 'workout' ? 'تمرین' : 'ریکاوری') + '</span>' +
        '<span class="mini-chip">≈ ' + fa(day.durationMin) + ' دقیقه</span><span class="chev' + (open ? ' open' : '') + '">' + ICON.chev + '</span></span></button>';
      html += '<div class="day-row-body"' + (open ? '' : ' hidden') + '>';
      day.items.forEach(function (it, k) {
        var ex = BY[it.id];
        html += '<button class="di" data-anim="' + it.id + '"><span class="di-num">' + fa(k + 1) + '</span>' +
          (it.ss && state.settings.supersets ? '<span class="ss-badge ss-' + it.ss + '">' + it.ss + fa(it.ssOrder || 1) + '</span>' : '') +
          '<span class="di-main"><span class="di-fa">' + esc(ex.fa) + '</span><span class="di-en" dir="ltr" lang="en">' + esc(ex.en) + '</span>' + (it.adaptNote ? '<span class="adapt-inline">' + esc(it.adaptNote) + '</span>' : '') + '</span>' +
          '<span class="di-presc">' + P.fmtPrescription(it) + '</span></button>';
      });
      html += '</div></div>';
    });
    html += '</div>';

    html += '<div class="sec-head"><span class="sec-fa">نقشهٔ راه ۴ سطحی</span><span class="sec-en" dir="ltr">4-LEVEL ROADMAP</span><span class="sec-count">' + fa(EX.length) + ' حرکت</span></div>';
    html += '<div class="roadmap">';
    P.TIERS.forEach(function (t) {
      var list = tiers[t.n] || [];
      var unlocked = a.tier >= t.n;
      var open = ui.tierOpen === t.n;
      var names = list.slice(0, 3).map(function (e) { return e.fa; }).join('، ');
      var restN = list.length - 3;
      html += '<div class="tier-card' + (a.tier === t.n ? ' current' : '') + '">' +
        '<button class="tc-head" data-tier="' + t.n + '" aria-expanded="' + open + '">' +
        '<span class="tc-num">' + fa(t.n) + '</span>' +
        '<span class="tc-main"><span class="tc-fa">' + t.fa + '</span><span class="tc-en" dir="ltr">' + t.en + '</span><span class="tc-gate">' + t.gateFa + '</span></span>' +
        '<span class="tc-right">' + (a.tier === t.n ? '<span class="here-badge">الان اینجایی</span>' : '') +
        '<span class="tc-count">' + fa(list.length) + ' حرکت' + (unlocked ? '' : ' | قفل') + '</span><span class="chev' + (open ? ' open' : '') + '">' + ICON.chev + '</span></span></button>' +
        '<div class="tc-top">' + (unlocked ? 'آنلاک شده: ' : 'باز می‌شود: ') + '<b>' + names + (restN > 0 ? ' و ' + fa(restN) + ' حرکت دیگر' : '') + '</b></div>' +
        '<div class="tc-body"' + (open ? '' : ' hidden') + '>' + list.map(function (e) {
          return '<div class="tc-ex' + (unlocked ? '' : ' locked') + '"><span class="tce-fa">' + esc(e.fa) + '</span><span class="tce-en" dir="ltr" lang="en">' + esc(e.en) + '</span>' + (unlocked ? '' : ICON.lock) + '</div>';
        }).join('') + '</div></div>';
    });
    html += '</div>';
    return html;
  }
  function skillsHTML() {
    var prog = FEAT.skillProgress(state);
    var html = '<div class="note-line">با ثبت ست‌های بدون وزنه در «امروز» و رکوردهای ارزیابی، پله‌ها خودکار باز می‌شوند (ست‌های وزنه‌دار یا کمکی برای باز کردن پله حساب نمی‌شوند). روی هر پله بزن تا انیمیشن و نکات حرکت باز شود.</div>';
    prog.forEach(function (tr) {
      html += '<div class="skill-card"><div class="skill-head"><div><div class="skill-fa">' + esc(tr.fa) + '</div><div class="skill-en" dir="ltr">' + esc(tr.en) + '</div></div><span class="mini-chip teal">' + fa(tr.doneCount) + ' از ' + fa(tr.nodes.length) + ' پله</span></div>' +
        '<div class="skill-desc">' + esc(tr.desc) + '</div><div class="sk-tree">';
      tr.nodes.forEach(function (n, i) {
        var ex = BY[n.exId];
        html += '<div class="sk-node ' + n.status + '">' +
          '<div class="sk-rail"><span class="sk-dot">' + (n.done ? ICON.check : (n.status === 'current' ? fa(i + 1) : ICON.lock)) + '</span>' + (i < tr.nodes.length - 1 ? '<i class="sk-line"></i>' : '') + '</div>' +
          '<button class="sk-body" data-anim="' + n.exId + '">' +
            '<div class="sk-top"><span class="sk-title">' + esc(n.titleFa) + '</span><span class="sk-status">' + (n.done ? 'کامل ✓' : (n.status === 'current' ? 'پلهٔ فعلی' : 'قفل')) + '</span></div>' +
            '<div class="sk-meta"><span>بهترین ثبت: ' + (n.best > 0 ? fa(n.best) + ' ' + n.unit : '—') + '</span><span>هدف: ' + fa(n.target) + ' ' + n.unit + '</span></div>' +
            '<div class="sk-anim">انیمیشن و نکات ' + esc(ex ? ex.fa : '') + ' ›</div>' +
          '</button></div>';
      });
      html += '</div></div>';
    });
    return html;
  }
  function customRoutinesHTML() {
    var list = state.customRoutines || [];
    var html = '<div class="note-line">روتین‌های خودت را از میان ۴۰ حرکت بساز، جفت سوپرست (A/B) بگذار و در تب «امروز» با ثبت کامل ست‌ها، رکورد و تایمر اجرا کن.</div>';
    html += '<button class="btn btn-primary" data-routine-new style="width:100%">+ ساخت روتین جدید</button>';
    if (!list.length) html += '<div class="card"><div class="note-line" style="padding:0">هنوز روتینی نساخته‌ای. «ساخت روتین جدید» را بزن و چند حرکت انتخاب کن.</div></div>';
    list.forEach(function (r) {
      var totalSets = 0; r.items.forEach(function (it) { totalSets += it.sets; });
      var active = state.activeRoutine === r.id && state.activeRoutineDay === todayKey();
      html += '<div class="routine-card card' + (active ? ' active' : '') + '">' +
        '<div class="rt-card-top"><div><div class="rt-name">' + esc(r.name) + (active ? ' <span class="mini-chip teal">در حال اجرا</span>' : '') + '</div><div class="rt-meta">' + fa(r.items.length) + ' حرکت | ' + fa(totalSets) + ' ست</div></div></div>' +
        '<div class="rt-chips">' + r.items.slice(0, 6).map(function (it) { var ex = BY[it.id]; return '<span class="mini-chip">' + (it.ss ? it.ss + ' | ' : '') + esc(ex.fa) + '</span>'; }).join('') + (r.items.length > 6 ? '<span class="mini-chip">+' + fa(r.items.length - 6) + '</span>' : '') + '</div>' +
        '<div class="rt-actions"><button class="btn btn-primary btn-sm" data-routine-start="' + r.id + '">شروع در امروز</button><button class="btn btn-soft btn-sm" data-routine-edit="' + r.id + '">ویرایش</button><button class="btn btn-soft btn-sm" data-routine-dup="' + r.id + '">کپی</button><button class="btn btn-ghost btn-sm" data-routine-del="' + r.id + '">حذف</button></div>' +
        (ui.routineDel === r.id ? '<div class="confirm-box"><div>روتین «' + esc(r.name) + '» حذف شود؟</div><div class="cf-actions"><button class="btn btn-danger btn-sm" data-routine-del-yes="' + r.id + '">بله، حذف کن</button><button class="btn btn-ghost btn-sm" data-routine-del-no>انصراف</button></div></div>' : '') +
        '</div>';
    });
    return html;
  }
  function renderPlan() {
    var el = document.getElementById('view-plan');
    if (!state.profile || !state.plan) { el.innerHTML = emptyIntroHTML(); return; }
    var a = P.assess(state.profile);
    var body = ui.planSeg === 'skills' ? skillsHTML() : (ui.planSeg === 'custom' ? customRoutinesHTML() : weeklyPlanHTML(a, state.plan));
    el.innerHTML = planHeaderHTML(a) + planSegHTML() + body;
  }

  /* ----------------------- custom routine builder (v1.3) -------------------- */
  function newRoutineId() { return 'cr_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function openRoutineEditor(id) {
    var src = null;
    if (id) src = state.customRoutines.filter(function (r) { return r.id === id; })[0];
    ui.routineDraft = src ? JSON.parse(JSON.stringify(src)) : { id: newRoutineId(), name: '', items: [], createdAt: Date.now(), updatedAt: null };
    ui.routineSearch = '';
    openSheet(routineEditorHTML(), 'routine');
  }
  function routineEditorHTML() {
    var d = ui.routineDraft; if (!d) return '';
    var picker = EX.map(function (ex) {
      var added = d.items.some(function (it) { return it.id === ex.id; });
      var search = (ex.fa + ' ' + ex.en + ' ' + (ex.equipment_fa || '') + ' ' + (ex.muscles_fa || '')).toLowerCase();
      return '<button class="rt-pick-row" data-rt-add="' + ex.id + '"' + (added ? ' disabled' : '') + ' data-search="' + esc(search) + '">' +
        '<span class="rt-pick-main"><span>' + esc(ex.fa) + '</span><small dir="ltr" lang="en">' + esc(ex.en) + '</small></span>' +
        '<span class="rt-pick-add">' + (added ? '✓' : '+') + '</span></button>';
    }).join('');
    var ssCount = {};
    var ssOrders = d.items.map(function (it) {
      if (!it.ss) return 0;
      ssCount[it.ss] = (ssCount[it.ss] || 0) + 1;
      return ssCount[it.ss];
    });
    var items = d.items.map(function (it, idx) {
      var ex = BY[it.id];
      var isHold = it.hold !== undefined && it.hold !== null;
      var target = isHold ? it.hold : it.reps;
      var tfield = isHold ? 'hold' : 'reps';
      var tstep = isHold ? 5 : 1;
      return '<div class="rt-item">' +
        '<div class="rt-item-top"><span class="rt-item-name">' + (it.ss ? '<span class="ss-badge ss-' + it.ss + '">' + it.ss + fa(ssOrders[idx]) + '</span> ' : '') + esc(ex.fa) + '</span>' +
        '<div class="rt-item-btns"><button class="rt-mini" data-rt-move="' + it.id + ':up" aria-label="بالا"' + (idx === 0 ? ' disabled' : '') + '>↑</button><button class="rt-mini" data-rt-move="' + it.id + ':down" aria-label="پایین"' + (idx === d.items.length - 1 ? ' disabled' : '') + '>↓</button><button class="rt-mini danger" data-rt-remove="' + it.id + '" aria-label="حذف">×</button></div></div>' +
        '<div class="rt-item-grid">' +
          '<div class="rt-field"><span>ست</span><div class="sl-stepper sm"><button class="sl-step" data-rt-step="' + it.id + ':sets:-1" aria-label="ست کمتر">−</button><b>' + fa(it.sets) + '</b><button class="sl-step" data-rt-step="' + it.id + ':sets:1" aria-label="ست بیشتر">+</button></div></div>' +
          '<div class="rt-field"><span>' + (isHold ? 'ثانیه' : 'تکرار') + '</span><div class="sl-stepper sm"><button class="sl-step" data-rt-step="' + it.id + ':' + tfield + ':-' + tstep + '" aria-label="کمتر">−</button><b>' + fa(target) + '</b><button class="sl-step" data-rt-step="' + it.id + ':' + tfield + ':' + tstep + '" aria-label="بیشتر">+</button></div></div>' +
          '<div class="rt-field"><span>استراحت</span><div class="sl-stepper sm"><button class="sl-step" data-rt-step="' + it.id + ':rest:-15" aria-label="استراحت کمتر">−</button><b>' + fa(it.rest) + '</b><button class="sl-step" data-rt-step="' + it.id + ':rest:15" aria-label="استراحت بیشتر">+</button></div></div>' +
        '</div>' +
        '<div class="rt-ss-row"><span>سوپرست:</span><button class="sl-load-btn' + (!it.ss ? ' on' : '') + '" data-rt-ss="' + it.id + ':">بدون</button><button class="sl-load-btn' + (it.ss === 'A' ? ' on' : '') + '" data-rt-ss="' + it.id + ':A">جفت A</button><button class="sl-load-btn' + (it.ss === 'B' ? ' on' : '') + '" data-rt-ss="' + it.id + ':B">جفت B</button></div>' +
        '</div>';
    }).join('');
    return '<div class="grabber"></div>' +
      '<div class="sheet-head"><div class="sheet-head-title"><span class="mini-chip teal">' + (d.name ? 'ویرایش روتین' : 'روتین دلخواه جدید') + '</span><span class="mini-chip" dir="ltr">ROUTINE BUILDER</span></div><button class="icon-btn" data-close aria-label="بستن">' + ICON.close + '</button></div>' +
      '<input class="rt-name-input" type="text" maxlength="40" data-rt-name value="' + esc(d.name) + '" placeholder="نام روتین — مثلاً صبح بالاتنه">' +
      '<div class="rt-section-title">حرکات روتین (' + fa(d.items.length) + ')</div>' +
      (d.items.length ? '<div class="rt-items">' + items + '</div>' : '<div class="note-line" style="padding:0 2px 6px">از لیست پایین حرکت اضافه کن. ترتیب را با ↑ و ↓ عوض کن.</div>') +
      '<div class="rt-section-title">افزودن حرکت از کتابخانه (' + fa(EX.length) + ' حرکت)</div>' +
      '<input class="rt-search-input" type="search" data-rt-search value="' + esc(ui.routineSearch) + '" placeholder="جستجو: بارفیکس، push، اسکات...">' +
      '<div class="rt-picker">' + picker + '</div>' +
      '<div class="rt-save-bar"><button class="btn btn-primary" data-rt-save style="width:100%">ذخیرهٔ روتین</button></div>';
  }
  function refreshRoutineEditor() { if (ui.routineDraft) refreshSheet(routineEditorHTML()); }
  function routineAdd(exId) {
    var d = ui.routineDraft; if (!d) return;
    var ex = BY[exId]; if (!ex) return;
    if (d.items.length >= 16) { toast('روتین حداکثر ۱۶ حرکت می‌گیرد', 'warn'); return; }
    if (d.items.some(function (it) { return it.id === exId; })) return;
    var it = { id: exId, sets: 3, rest: ex.rest_s || 60, ss: '' };
    if (ex.is_hold) it.hold = (exId === 'plank' ? 30 : 15); else it.reps = 8;
    d.items.push(it);
    haptic('select'); refreshRoutineEditor();
  }
  function routineStep(exId, field, delta) {
    var d = ui.routineDraft; if (!d) return;
    var it = d.items.filter(function (x) { return x.id === exId; })[0]; if (!it) return;
    if (field === 'sets') it.sets = clamp((+it.sets || 3) + delta, 1, 10);
    else if (field === 'rest') it.rest = clamp((+it.rest || 60) + delta, 10, 600);
    else if (field === 'hold') it.hold = clamp((+it.hold || 15) + delta, 1, 600);
    else if (field === 'reps') it.reps = clamp((+it.reps || 8) + delta, 1, 200);
    haptic('select'); refreshRoutineEditor();
  }
  function routineMove(exId, dir) {
    var d = ui.routineDraft; if (!d) return;
    var i = -1;
    for (var k = 0; k < d.items.length; k++) if (d.items[k].id === exId) i = k;
    if (i === -1) return;
    var j = dir === 'up' ? i - 1 : i + 1;
    if (j < 0 || j >= d.items.length) return;
    var tmp = d.items[i]; d.items[i] = d.items[j]; d.items[j] = tmp;
    haptic('select'); refreshRoutineEditor();
  }
  function routineRemove(exId) {
    var d = ui.routineDraft; if (!d) return;
    d.items = d.items.filter(function (it) { return it.id !== exId; });
    haptic('select'); refreshRoutineEditor();
  }
  function routineToggleSS(exId, g) {
    var d = ui.routineDraft; if (!d) return;
    var it = d.items.filter(function (x) { return x.id === exId; })[0]; if (!it) return;
    if (!g) it.ss = '';
    else if (it.ss === g) it.ss = '';
    else {
      var cnt = d.items.filter(function (x) { return x.ss === g && x.id !== exId; }).length;
      if (cnt >= 2) { toast('جفت ' + g + ' حداکثر ۲ حرکت می‌گیرد', 'warn'); return; }
      it.ss = g;
    }
    haptic('select'); refreshRoutineEditor();
  }
  function routineSave() {
    var d = ui.routineDraft; if (!d) return;
    var name = String(d.name || '').trim();
    if (!name) { toast('اول یک نام برای روتین بنویس', 'warn'); return; }
    if (!d.items.length) { toast('حداقل یک حرکت اضافه کن', 'warn'); return; }
    d.name = name.slice(0, 60); d.updatedAt = Date.now();
    var idx = -1;
    for (var i = 0; i < state.customRoutines.length; i++) if (state.customRoutines[i].id === d.id) idx = i;
    if (idx !== -1) state.customRoutines[idx] = normalizeRoutine(d); else state.customRoutines.push(normalizeRoutine(d));
    saveState(); haptic('success');
    ui.routineDraft = null; ui.routineDel = null;
    closeSheet(); renderPlan();
    toast('روتین «' + d.name + '» ذخیره شد', 'success');
  }
  function routineDelete(id) {
    state.customRoutines = state.customRoutines.filter(function (r) { return r.id !== id; });
    if (state.activeRoutine === id) { state.activeRoutine = null; state.activeRoutineDay = null; }
    saveState(); ui.routineDel = null; haptic('select'); renderPlan(); toast('روتین حذف شد', 'success');
  }
  function routineDuplicate(id) {
    var r = state.customRoutines.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    var copy = JSON.parse(JSON.stringify(r));
    copy.id = newRoutineId(); copy.name = (r.name + ' (کپی)').slice(0, 60); copy.createdAt = Date.now(); copy.updatedAt = null;
    state.customRoutines.push(normalizeRoutine(copy));
    saveState(); haptic('select'); renderPlan(); toast('یک کپی از روتین ساخته شد', 'success');
  }
  function startRoutine(id, force) {
    var r = state.customRoutines.filter(function (x) { return x.id === id; })[0];
    if (!r || !r.items.length) return;
    var today = todayKey();
    var lg = state.logs[today];
    var hasOther = false;
    if (lg) {
      if (lg.done) hasOther = true;
      else if (lg.counts) hasOther = Object.keys(lg.counts).some(function (k) { return (lg.counts[k] || 0) > 0 && !r.items.some(function (it) { return it.id === k; }); });
    }
    if (hasOther && !force) {
      openSheet('<div class="grabber"></div><div class="sheet-head"><div class="sheet-head-title"><span class="mini-chip amber">شروع روتین</span></div><button class="icon-btn" data-close aria-label="بستن">' + ICON.close + '</button></div>' +
        '<div class="note-line" style="padding:2px 2px 10px">امروز از برنامه یا جلسهٔ قبلی ست‌هایی ثبت شده. با شروع روتین «' + esc(r.name) + '» تیک‌ها و رکوردهای امروز پاک می‌شود. مطمئنی؟</div>' +
        '<div class="fb-actions"><button class="btn btn-primary" data-routine-start-yes="' + r.id + '">بله، شروع کن</button><button class="btn btn-ghost" data-close>انصراف</button></div>', 'confirm');
      return;
    }
    if (hasOther || (lg && lg.routineId !== r.id)) delete state.logs[today];
    state.activeRoutine = r.id; state.activeRoutineDay = today;
    ui.drafts = {}; ui.expand = {};
    saveState(); haptic('success'); closeSheet();
    ui.tab = 'today'; ui.selectedDay = faDow(today);
    renderAll();
    toast('روتین «' + r.name + '» در «امروز» شروع شد', 'success');
  }
  function exitRoutine() {
    var today = todayKey();
    var lg = state.logs[today];
    if (lg && !lg.done && lg.routineId) delete state.logs[today];
    state.activeRoutine = null; state.activeRoutineDay = null;
    ui.drafts = {}; ui.expand = {};
    saveState(); haptic('select'); renderAll();
    toast('از روتین دلخواه خارج شدی', 'success');
  }


  /* ------------------------------- RECORDS tab ------------------------------ */
  var PROFILE_META = [
    { key: 'age', fa: 'سن', en: 'Age', unit: 'سال', step: 1, min: 14, max: 75 },
    { key: 'height', fa: 'قد', en: 'Height', unit: 'سانتی‌متر', step: 1, min: 135, max: 215 },
    { key: 'weight', fa: 'وزن', en: 'Weight', unit: 'کیلوگرم', step: 1, min: 35, max: 160 }
  ];
  var CORE_META = [
    { key: 'pull', fa: 'بارفیکس کامل', en: 'Full Pull-up', unit: 'تکرار', step: 1, min: 0, max: 40 },
    { key: 'dip', fa: 'دیپ پارالل', en: 'Parallel Bar Dip', unit: 'تکرار', step: 1, min: 0, max: 50 },
    { key: 'push', fa: 'شنا سوئدی کامل', en: 'Full Push-up', unit: 'تکرار', step: 1, min: 0, max: 100 },
    { key: 'squatMax', fa: 'اسکات وزن بدن', en: 'Bodyweight Squat', unit: 'تکرار', step: 1, min: 0, max: 150 },
    { key: 'plank', fa: 'پلانک', en: 'Plank', unit: 'ثانیه', step: 5, min: 0, max: 300 }
  ];
  var ADV_META = [
    { key: 'hsHold', fa: 'ایستادن روی دست (دیوار)', en: 'Wall Handstand Hold', unit: 'ثانیه', step: 5, min: 0, max: 120 },
    { key: 'hspu', fa: 'شنا سوئدی روی دست', en: 'Handstand Push-up (HSPU)', unit: 'تکرار', step: 1, min: 0, max: 20 },
    { key: 'mu', fa: 'ماسل‌آپ', en: 'Muscle-up', unit: 'تکرار', step: 1, min: 0, max: 15 }
  ];
  var PR_BY_KEY = {};
  [].concat(PROFILE_META, CORE_META, ADV_META).forEach(function (m) { PR_BY_KEY[m.key] = m; });

  function prRowsHTML(list, p) {
    return list.map(function (m) {
      var v = p[m.key];
      if (v === undefined) v = m.min;
      return '<div class="pr-row">' +
        '<div class="pr-info"><div class="pr-fa">' + m.fa + '</div><div class="pr-en" dir="ltr" lang="en">' + m.en + '</div></div>' +
        '<div class="pr-val"><b>' + fa(v) + '</b><span>' + m.unit + '</span></div>' +
        '<div class="pr-ctrl">' +
        '<button class="step-btn sm" data-pr="' + m.key + ':-1" aria-label="کمتر از ' + m.fa + '">' + ICON.minus + '</button>' +
        '<button class="step-btn sm" data-pr="' + m.key + ':1" aria-label="بیشتر از ' + m.fa + '">' + ICON.plus + '</button>' +
        '</div></div>';
    }).join('');
  }

  /* --------------------------- v1.2 open-license credits ------------------- */
  function creditsCardHTML() {
    return '<div class="credits-card" id="creditsCard">' +
      '<div class="credits-head"><span class="credits-fa">منابع و مجوزها</span><span class="credits-en" dir="ltr" lang="en">SOURCES &amp; LICENSES</span></div>' +
      '<div class="credits-row"><div class="credits-row-top"><span class="credits-name" dir="ltr" lang="en">laurentwu/open-exercises-dataset</span><span class="mini-chip">CC BY 4.0</span></div>' +
      '<div class="credits-note">۳۹ انیمیشن از این مجموعه (تصویرسازی آناتومی دوبعدی) — اثر Laurent Wu.</div>' +
      '<a class="credits-link" dir="ltr" lang="en" href="https://github.com/laurentwu/open-exercises-dataset" target="_blank" rel="noopener">github.com/laurentwu/open-exercises-dataset</a>' +
      '<a class="credits-link" dir="ltr" lang="en" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">creativecommons.org/licenses/by/4.0</a></div>' +
      '<div class="credits-row"><div class="credits-row-top"><span class="credits-name" dir="ltr" lang="en">yupipi93/open-exercises-3d</span><span class="mini-chip">CC BY-SA 4.0</span></div>' +
      '<div class="credits-note">انیمیشن «لولای لگن» (wger-1392) — ساخته‌شده با Z-Anatomy / BodyParts3D / wger.</div>' +
      '<a class="credits-link" dir="ltr" lang="en" href="https://github.com/yupipi93/open-exercises-3d" target="_blank" rel="noopener">github.com/yupipi93/open-exercises-3d</a>' +
      '<a class="credits-link" dir="ltr" lang="en" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">creativecommons.org/licenses/by-sa/4.0</a></div>' +
      '<div class="credits-foot">همهٔ انیمیشن‌ها بدون تغییر بودند، به‌صورت محلی میزبانی می‌شوند و مجوزشان اینجا ذکر شده است.</div>' +
    '</div>';
  }
  /* ----------------------- v1.3 charts, backup & import ---------------------- */
  function chartsCardHTML() {
    var trendOpts = FEAT.trendOptions(state);
    var exId = ui.chartEx;
    if (!exId || trendOpts.indexOf(exId) === -1) exId = trendOpts[0] || null;
    ui.chartEx = exId;
    var selectHTML = '';
    if (trendOpts.length) {
      selectHTML = '<select class="trend-select" data-chart-ex aria-label="انتخاب حرکت برای نمودار روند">' + trendOpts.map(function (id) {
        var ex = BY[id];
        return '<option value="' + id + '"' + (id === exId ? ' selected' : '') + '>' + esc(ex.fa) + ' | ' + esc(ex.en) + '</option>';
      }).join('') + '</select>';
    }
    return '<div class="sec-head"><span class="sec-fa">نمودار پیشرفت</span><span class="sec-en" dir="ltr">PROGRESS CHARTS</span></div>' +
      '<div class="card chart-card"><div class="box-title" style="margin:0 0 2px">حجم تمرین هفتگی | ۸ هفتهٔ اخیر</div>' + FEAT.weeklyVolumeChartHTML(state) + '</div>' +
      '<div class="card chart-card"><div class="box-title" style="margin:0 0 4px">روند یک حرکت انتخابی</div>' + selectHTML + (exId ? FEAT.exerciseTrendChartHTML(state, exId) : '<div class="chart-empty">هنوز ست ثبت‌شده‌ای نداری؛ بعد از اولین جلسه نمودار روند اینجا ساخته می‌شود.</div>') + '</div>';
  }
  function backupCardHTML() {
    return '<div class="sec-head"><span class="sec-fa">مدیریت داده و بک‌آپ</span><span class="sec-en" dir="ltr">BACKUP</span></div>' +
      '<div class="card backup-card">' +
      '<div class="backup-btns">' +
        '<button class="btn btn-soft btn-sm" data-action="export-json">خروجی JSON</button>' +
        '<button class="btn btn-soft btn-sm" data-action="export-csv">خروجی CSV</button>' +
        '<button class="btn btn-soft btn-sm" data-action="import-pick">بازیابی از فایل</button>' +
        '<button class="btn btn-ghost btn-sm" data-action="import-text">بازیابی با متن</button>' +
      '</div>' +
      '<input type="file" id="importFile" accept=".json,application/json,text/plain" hidden>' +
      '<div class="note-line">JSON کامل (مشخصات، رکوردها، تاریخچهٔ ست‌ها، روتین‌ها) برای انتقال بین دستگاه‌ها | CSV با BOM برای اکسل. قبل از بازیابی، از دادهٔ فعلی خروجی بگیر.</div>' +
      '</div>';
  }
  function serverNoteHTML() {
    return '<div class="card server-note"><div class="box-title" style="margin:0 0 4px">قابلیت‌های نیازمند سرور (به‌زودی)</div>' +
      '<div class="note-line" style="padding:0">یادآوری خودکار تلگرام با ربات (Push) و جدول امتیازات زندهٔ چندکاربره به یک بک‌اند سبک مثل Cloudflare Worker نیاز دارند. این دو در نسخهٔ فعلی پیاده‌سازی نشده‌اند و به‌جای نمایش جعلی، صادقانه همین‌جا اعلام می‌شوند. به‌جای آن، کارت چالش اشتراکی قابل‌اشتراک (PNG) در پایان جلسه و تب استریک واقعاً کار می‌کند.</div></div>';
  }
  function exportSheetHTML() {
    var b = ui.backupExport; if (!b) return '';
    var preview = b.text.length > 1800 ? b.text.slice(0, 1800) + '\n… (' + b.text.length + ' کاراکتر)' : b.text;
    var kb = Math.max(1, Math.round(b.text.length / 1024));
    return '<div class="grabber"></div><div class="sheet-head"><div class="sheet-head-title"><span class="mini-chip teal">' + (b.kind === 'csv' ? 'خروجی CSV' : 'خروجی JSON') + '</span><span class="mini-chip" dir="ltr">' + esc(b.filename) + '</span></div><button class="icon-btn" data-close aria-label="بستن">' + ICON.close + '</button></div>' +
      '<div class="note-line" style="padding:0 2px 8px">فایل آماده است (' + fa(kb) + ' کیلوبایت). در تلگرام iOS اگر دانلود مستقیم محدود شد، از «اشتراک‌گذاری / ذخیره فایل» یا «کپی کل متن» استفاده کن.</div>' +
      '<textarea class="export-preview" readonly dir="ltr">' + esc(preview) + '</textarea>' +
      '<div class="export-actions"><button class="btn btn-primary" data-export-share>اشتراک‌گذاری / ذخیره فایل</button><a class="btn btn-soft" data-export-download download="' + esc(b.filename) + '" href="' + b.url + '">دانلود فایل</a></div>' +
      '<button class="btn btn-ghost" data-export-copy style="width:100%;margin-top:8px">کپی کل متن</button>';
  }
  function openExportSheet(kind) {
    var today = todayKey();
    var text, filename, mime;
    if (kind === 'csv') { text = FEAT.historyCSV(state); filename = 'calisthenics-history-' + today + '.csv'; mime = 'text/csv;charset=utf-8'; }
    else { text = FEAT.buildBackup(state); filename = 'calisthenics-backup-' + today + '.json'; mime = 'application/json;charset=utf-8'; }
    var blob = new Blob([text], { type: mime });
    var url = '';
    try { url = URL.createObjectURL(blob); } catch (e) { url = 'data:' + mime + ',' + encodeURIComponent(text); }
    ui.backupExport = { kind: kind, text: text, filename: filename, mime: mime, url: url };
    openSheet(exportSheetHTML(), 'export');
  }
  function shareBackupFile() {
    var b = ui.backupExport; if (!b) return;
    try {
      var blob = new Blob([b.text], { type: b.mime });
      var file = new File([blob], b.filename, { type: b.mime });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: b.filename }).catch(function () {});
        return;
      }
    } catch (e) {}
    var a = document.querySelector('[data-export-download]');
    if (a) { try { a.click(); toast('اگر دانلود شروع نشد، «کپی کل متن» را بزن', 'warn'); return; } catch (e2) {} }
    copyText(b.text);
  }
  function openImportTextSheet() {
    openSheet('<div class="grabber"></div><div class="sheet-head"><div class="sheet-head-title"><span class="mini-chip amber">بازیابی با متن</span></div><button class="icon-btn" data-close aria-label="بستن">' + ICON.close + '</button></div>' +
      '<div class="note-line" style="padding:0 2px 8px">محتوای فایل JSON پشتیبان را اینجا بچسبان.</div>' +
      '<textarea class="import-textarea" id="importTextArea" dir="ltr" placeholder="{\"app\":\"calisthenics-telegram-miniapp\",...}"></textarea>' +
      '<div class="fb-actions"><button class="btn btn-primary" data-action="import-text-confirm">بررسی و بازیابی</button><button class="btn btn-ghost" data-close>انصراف</button></div>', 'import');
  }
  function openImportConfirm(rawText) {
    var parsed;
    try { parsed = JSON.parse(rawText); } catch (e) { toast('فایل JSON معتبر نیست', 'error'); return; }
    var v = FEAT.validateBackup(parsed);
    if (!v.ok) { toast(v.error, 'error'); return; }
    ui.importCandidate = v.raw;
    var s = v.summary;
    openSheet('<div class="grabber"></div><div class="sheet-head"><div class="sheet-head-title"><span class="mini-chip amber">بازیابی بک‌آپ</span></div><button class="icon-btn" data-close aria-label="بستن">' + ICON.close + '</button></div>' +
      '<div class="note-line" style="padding:2px 2px 8px">این فایل شامل مشخصات فردی، ' + fa(s.logDays) + ' روز تاریخچه، ' + fa(s.sets) + ' ست ثبت‌شده و ' + fa(s.routines) + ' روتین است. با تأیید، همهٔ دادهٔ فعلی جایگزین می‌شود و برگشت‌پذیر نیست.</div>' +
      '<div class="fb-actions"><button class="btn btn-danger" data-action="import-confirm">بله، جایگزین کن</button><button class="btn btn-ghost" data-close>انصراف</button></div>', 'import');
  }
  function confirmImport() {
    if (!ui.importCandidate) return;
    var st = normalizeState(ui.importCandidate);
    state = st;
    FEAT.seedRecords(state);
    if (state.profile && !state.plan) regeneratePlan();
    ui.importCandidate = null; ui.drafts = {}; ui.expand = {};
    saveState(); haptic('success'); closeSheet();
    ui.tab = 'records'; renderAll();
    toast('بک‌آپ با موفقیت بازیابی شد', 'success');
  }
  function renderRecords() {
    var el = document.getElementById('view-records');
    if (!state.profile) { el.innerHTML = emptyIntroHTML(); return; }
    var p = state.profile, a = P.assess(p);

    var genderHTML = '<div class="field"><div class="field-head"><div><div class="f-fa">جنسیت</div><div class="f-en" dir="ltr" lang="en">Gender</div></div></div>' +
      '<div class="seg cols-2">' +
      '<button class="seg-btn' + (p.gender !== 'female' ? ' active' : '') + '" data-pgender="male">مرد<small>Male</small></button>' +
      '<button class="seg-btn' + (p.gender === 'female' ? ' active' : '') + '" data-pgender="female">زن<small>Female</small></button>' +
      '</div></div>';

    var advOpen = !!ui.advOpen;
    var advHTML = '<div class="rec-adv">' +
      '<button class="rec-adv-head" data-rec-toggle="adv" aria-expanded="' + advOpen + '">' +
      '<span class="ra-main"><span class="ra-fa">مهارت‌های پیشرفته (اختیاری)</span><span class="ra-en" dir="ltr" lang="en">Advanced Skills (optional)</span></span>' +
      '<span class="ra-right"><span class="mini-chip">' + (advOpen ? 'باز' : 'بسته') + '</span><span class="chev' + (advOpen ? ' open' : '') + '">' + ICON.chev + '</span></span></button>' +
      '<div class="rec-adv-body"' + (advOpen ? '' : ' hidden') + '>' +
      '<div class="note-line" style="padding:2px 2px 6px">این‌ها در ارزیابی اولیه پرسیده نمی‌شود؛ اگر بلدی ثبت کن تا امتیاز مهارتی‌ات اضافه شود.</div>' +
      '<div class="pr-list">' + prRowsHTML(ADV_META, p) + '</div></div></div>';

    var confirmHTML = '<div class="confirm-box"><div>مطمئنی؟ همهٔ رکوردها، برنامه، تیک‌ها و استریک پاک می‌شوند و برنامه از اول از رکوردها می‌پرسد.</div>' +
      '<div class="cf-actions"><button class="btn btn-danger" data-action="reset-yes">بله، پاک کن</button><button class="btn btn-ghost" data-action="reset-no">انصراف</button></div></div>';

    el.innerHTML =
      '<div class="sec-head" style="margin-top:0"><span class="sec-fa">مشخصات فردی</span><span class="sec-en" dir="ltr">BODY PROFILE</span></div>' +
      genderHTML +
      '<div class="pr-list" style="margin-top:8px">' + prRowsHTML(PROFILE_META, p) + '</div>' +
      '<div class="bmi-chip" id="recBmi" style="margin-top:8px"><span class="bmi-lab">شاخص توده بدنی (BMI)</span><b>' + P.faNum(a.bmi) + '</b><span class="bmi-cat">' + esc(a.bmiLabel) + '</span></div>' +

      '<div class="sec-head"><span class="sec-fa">رکوردهای اصلی</span><span class="sec-en" dir="ltr">CORE RECORDS</span></div>' +
      '<div class="note-line" style="padding:0 4px 2px">عدد هر رکورد را با دکمه‌های کم و زیاد عوض کن؛ سطح و برنامهٔ هفته فوراً از رویش دوباره ساخته می‌شود.</div>' +
      '<div class="pr-list" style="margin-top:6px">' + prRowsHTML(CORE_META, p) + '</div>' +

      '<div style="margin-top:12px">' + advHTML + '</div>' +

      '<div class="card" style="display:flex;flex-direction:column;gap:10px;margin-top:12px">' +
      '<div class="info-grid">' +
      '<div class="info-cell"><div class="ic-l">سطح فعلی</div><div class="ic-v">' + a.tierInfo.fa + '</div></div>' +
      '<div class="info-cell"><div class="ic-l">امتیاز آمادگی</div><div class="ic-v">' + fa(Math.round(a.score)) + ' <small>از ۱۰۰</small></div></div>' +
      '<div class="info-cell"><div class="ic-l">روزهای تمرین در هفته</div><div class="ic-v">' + fa(p.days) + ' <small>روز</small></div></div>' +
      '<div class="info-cell"><div class="ic-l">مراقبت و آسیب‌دیدگی</div><div class="ic-v" style="font-size:13px">' + esc(careCellText()) + '</div></div>' +
      '</div>' +
      '<div class="note-line" style="padding:0">' + esc(a.adjFa) + '</div>' +
      '<div class="note-line" style="padding:0">تعادل کشش و فشار: ' + esc(a.imbalance.titleFa) + '</div>' +
      '<button class="btn btn-primary" data-action="reassess">' + ICON.edit + ' بازارزیابی کامل (۳ گام)</button>' +
      (ui.resetConfirm ? confirmHTML : '<button class="btn btn-danger" data-action="reset-show">بازنشانی همهٔ داده‌ها</button>') +
      '</div>' +
      chartsCardHTML() +
      backupCardHTML() +
      serverNoteHTML() +
      creditsCardHTML();
  }
  function changePr(key, delta) {
    var p = state.profile; if (!p) return;
    var m = PR_BY_KEY[key]; if (!m) return;
    p[key] = clamp((+p[key] || 0) + delta * m.step, m.min, m.max);
    p.assessedAt = new Date().toISOString();
    FEAT.seedRecords(state);
    regeneratePlan();
    saveState();
    haptic('select');
    renderRecords(); updateHeaderChips();
    toast('برنامه با رکورد جدید به‌روز شد', 'success');
  }
  function changeGender(g) {
    var p = state.profile; if (!p) return;
    p.gender = g === 'female' ? 'female' : 'male';
    p.assessedAt = new Date().toISOString();
    regeneratePlan();
    saveState();
    haptic('select');
    renderRecords(); updateHeaderChips();
    toast('امتیاز با مشخصات جدید بازمحاسبه شد', 'success');
  }

  /* -------------------------------- STREAK tab ------------------------------ */
  function weekSetsMap() {
    var map = {};
    Object.keys(state.logs).forEach(function (k) {
      var lg = state.logs[k]; if (!lg || !lg.counts) return;
      var n = 0; Object.keys(lg.counts).forEach(function (id) { n += (+lg.counts[id] || 0); });
      var wk = isoWeekKey(k);
      map[wk] = (map[wk] || 0) + n;
    });
    return map;
  }

  function renderStreak() {
    var el = document.getElementById('view-streak');
    if (!state.profile || !state.plan) { el.innerHTML = emptyIntroHTML(); return; }
    var today = todayKey(), todayW = faDow(today);
    var st = computeStreak();
    var freezeThisWeekUsed = (state.freezes || []).some(function (f) { return isoWeekKey(f) === isoWeekKey(today); });
    var cand = freezeCandidate();

    var hero = '<div class="streak-hero">' +
      '<div class="sh-flame">🔥</div>' +
      '<div class="sh-num">' + fa(st.current) + '</div>' +
      '<div class="sh-lab">روز استریک فعلی</div>' +
      '<div class="sh-sub"><span>رکورد: ' + fa(st.longest) + ' روز</span><span>|</span>' +
      '<span class="sh-badge' + (freezeThisWeekUsed ? ' used' : '') + '">❄ فریز هفتگی: ' + (freezeThisWeekUsed ? 'مصرف‌شده' : 'آماده') + '</span></div></div>';

    // today's status
    var todayDone = doneOn(today);
    var todayType = state.plan.days[todayW].type;
    var status;
    if (todayDone) {
      status = '<div class="today-status ok"><div class="ts-main">✓ امروز ثبت شد — ' + (state.logs[today].type === 'recovery' ? 'ریکاوری فعال' : 'تمرین کامل') + '؛ استریک به‌روزه.</div></div>';
    } else if (todayType === 'workout') {
      status = '<div class="today-status todo"><div class="ts-main">امروز هنوز ثبت نشده؛ با کامل کردن تمرین امروز استریک ادامه پیدا می‌کند.</div><button data-action="goto-today">برو به تمرین امروز</button></div>';
    } else {
      status = '<div class="today-status chill"><div class="ts-main">امروز روز ریکاوری فعاله؛ انجام جلسهٔ سبک آن را به‌عنوان روز فعال ثبت می‌کند و استریک قوی‌تر می‌شود.</div></div>';
    }

    // 28-day heatmap (4 weeks × 7 days, Saturday first / RTL)
    var start = addDays(addDays(today, -todayW), -21);
    var hm = '<div class="hm-grid">';
    WD_SHORT.forEach(function (s, i) { hm += '<div class="hm-head" aria-label="' + WD_FA[i] + '">' + s + '</div>'; });
    for (var i = 0; i < 28; i++) {
      var k = addDays(start, i);
      var wd = faDow(k);
      var cls = 'hm-cell', ico = '';
      if (k > today) { cls += ' future'; }
      else if (doneOn(k)) {
        cls += state.logs[k].type === 'recovery' ? ' rec' : ' done';
        ico = '✓';
      } else if (isFrozen(k)) { cls += ' frozen'; ico = '❄'; }
      else if (isRestDay(k)) { cls += ' rest'; ico = ''; }
      else if (state.onboardedAt && k < state.onboardedAt) { /* before onboarding */ }
      else { cls += ' missed'; }
      if (k === today) cls += ' today';
      hm += '<div class="' + cls + '" title="' + WD_FA[wd] + ' ' + k + '"><span class="hm-ico">' + ico + '</span></div>';
    }
    hm += '</div>';

    var heatCard = '<div class="card heat-card"><div class="box-title" style="margin:0">۲۸ روز گذشته</div>' + hm +
      '<div class="legend"><span><i class="lg-dot done"></i>تمرین کامل</span><span><i class="lg-dot rec"></i>ریکاوری فعال</span><span><i class="lg-dot rest"></i>استراحت</span><span><i class="lg-dot missed"></i>از دست رفته</span><span><i class="lg-dot frozen"></i>فریز</span></div></div>';

    // weekly bars (last 4 ISO weeks)
    var wmap = weekSetsMap();
    var weeks = [];
    for (var w = 3; w >= 0; w--) {
      var wk = isoWeekKey(addDays(today, -7 * w));
      weeks.push({ label: ['۳ هفته پیش', '۲ هفته پیش', 'هفتهٔ پیش', 'این هفته'][3 - w], sets: wmap[wk] || 0, now: w === 0 });
    }
    var maxSets = Math.max.apply(null, weeks.map(function (x) { return x.sets; }).concat([1]));
    var bars = '<div class="card"><div class="box-title" style="margin:0 0 4px">ست‌های انجام‌شده در ۴ هفتهٔ اخیر</div><div class="bars">' +
      weeks.map(function (x) {
        var h = x.sets > 0 ? Math.max(8, Math.round(x.sets / maxSets * 100)) : 3;
        return '<div class="bar-col' + (x.now ? ' now' : '') + '"><div class="bar-val">' + fa(x.sets) + '</div><div class="bar-track"><div class="bar-fill" style="height:' + h + '%"></div></div><div class="bar-lab">' + x.label + '</div></div>';
      }).join('') + '</div></div>';

    var stats = '<div class="stat-grid">' +
      '<div class="stat"><b>' + fa(st.workoutDays) + '</b><span>تمرین کامل‌شده</span></div>' +
      '<div class="stat"><b>' + fa(st.activeDays) + '</b><span>روز فعال (تمرین یا ریکاوری)</span></div>' +
      '<div class="stat"><b>' + fa(st.totalSets) + '</b><span>ست انجام‌شده</span></div>' +
      '<div class="stat"><b>' + fa(st.recoveryDays) + '</b><span>جلسهٔ ریکاوری</span></div>' +
      '</div>';

    var freezeCard = '<div class="card freeze-card"><b>❄ فریز هفتگی استریک</b>' +
      '<div>هفته‌ای یک بار می‌توانی یک روز تمرینیِ از دست رفته را با فریز پوشش بدهی تا استریک نشکند؛ روزهای استراحت و ریکاوری خودشان استریک را زنده نگه می‌دارند.</div>' +
      (cand
        ? '<button class="btn btn-soft btn-sm" data-action="use-freeze" data-daykey="' + cand + '">استفاده از فریز برای ' + WD_FA[faDow(cand)] + (cand === addDays(today, -1) ? ' (دیروز)' : '') + '</button>'
        : '<div class="note-line" style="padding:0">' + (freezeThisWeekUsed ? 'فریز این هفته مصرف شده؛ هفتهٔ بعد یکی دیگر آماده می‌شود.' : 'الان روز تمرینیِ از دست رفته‌ای برای پوشاندن نیست — فریز برای وقت نیاز آماده است.') + '</div>') +
      '</div>';

    var shareDay = today;
    if (!doneOn(today)) {
      var doneKeys = Object.keys(state.logs || {}).filter(function (k) { return doneOn(k); }).sort();
      if (doneKeys.length) shareDay = doneKeys[doneKeys.length - 1];
    }
    var shareCard = '<div class="card share-launch-card"><b>کارت اشتراک‌گذاری جلسه</b>' +
      '<div class="note-line" style="padding:2px 0 8px">کارت ۱۰۸۰×۱۳۵۰ تلگرام/اینستاگرام با آمار واقعی ' + (shareDay === today ? 'امروز' : 'آخرین جلسهٔ ثبت‌شده') + '؛ بدون هیچ عدد ساختگی.</div>' +
      (doneOn(shareDay)
        ? '<button class="btn btn-soft btn-sm" data-action="share-card" data-daykey="' + shareDay + '">ساخت کارت اشتراک‌گذاری</button>'
        : '<div class="note-line" style="padding:0">هنوز جلسه‌ای کامل ثبت نشده؛ بعد از اولین جلسه کارت ساخته می‌شود.</div>') +
      '</div>';

    el.innerHTML = hero + status + heatCard + bars + stats + freezeCard + shareCard;
  }

  function useFreeze(dayKey) {
    if (!dayKey) return;
    state.freezes = state.freezes || [];
    if (state.freezes.indexOf(dayKey) !== -1) return;
    state.freezes.push(dayKey);
    saveState();
    haptic('success');
    renderStreak(); updateHeaderChips();
    toast('❄ فریز برای ' + WD_FA[faDow(dayKey)] + ' استفاده شد؛ استریک برگشت', 'success');
  }

  /* --------------------------------- CARE tab -------------------------------- */
  var CARE_SPOTS = {
    wrist: { front: [53.5, 100] },
    shoulder: { front: [103, 48] },
    elbow: { front: [53.5, 74] },
    knee: { front: [73, 148] },
    calf: { front: [73, 176] },
    back: { back: [215, 78] }
  };
  function bodyFigureSVG(inj) {
    function fig(cx, side) {
      var out = '';
      out += '<g class="body-sil">' +
        '<circle cx="' + cx + '" cy="24" r="13"/>' +
        '<rect x="' + (cx - 5) + '" y="36" width="10" height="8" rx="3"/>' +
        '<rect x="' + (cx - 22) + '" y="42" width="44" height="64" rx="16"/>' +
        '<rect x="' + (cx - 38) + '" y="44" width="13" height="58" rx="6.5"/>' +
        '<rect x="' + (cx + 25) + '" y="44" width="13" height="58" rx="6.5"/>' +
        '<rect x="' + (cx - 20) + '" y="104" width="16" height="90" rx="8"/>' +
        '<rect x="' + (cx + 4) + '" y="104" width="16" height="90" rx="8"/>' +
        '<rect x="' + (cx - 22) + '" y="191" width="20" height="9" rx="4"/>' +
        '<rect x="' + (cx + 2) + '" y="191" width="20" height="9" rx="4"/>' +
        '</g>';
      if (side === 'back') out += '<path class="body-spine" d="M' + cx + ' 50 V100"/>';
      out += '<text class="body-cap" x="' + cx + '" y="228" text-anchor="middle">' + (side === 'front' ? 'نمای جلو' : 'نمای پشت') + '</text>';
      return out;
    }
    var spots = '';
    P.ZONES.forEach(function (z) {
      var sp = CARE_SPOTS[z.id]; if (!sp) return;
      var pos = sp.front || sp.back;
      var injZ = inj[z.id];
      var cls = 'hz' + (injZ ? ' ' + injZ.severity : '');
      spots += '<g class="' + cls + '" data-care-toggle="' + z.id + '" role="button" tabindex="0" aria-label="' + z.fa + '">' +
        '<circle class="hz-hit" cx="' + pos[0] + '" cy="' + pos[1] + '" r="19"/>' +
        '<circle class="hz-ring" cx="' + pos[0] + '" cy="' + pos[1] + '" r="13"/>' +
        '<circle class="hz-dot" cx="' + pos[0] + '" cy="' + pos[1] + '" r="7.5"/>' +
        '</g>';
    });
    return '<svg class="body-map" viewBox="0 0 300 240" role="img" aria-label="نقشهٔ بدن برای انتخاب ناحیه">' +
      fig(85, 'front') + fig(215, 'back') + spots + '</svg>';
  }
  function careZoneChip(z, injZ) {
    return '<button class="zone-chip' + (injZ ? ' ' + injZ.severity : '') + '" data-care-toggle="' + z.id + '" aria-pressed="' + !!injZ + '">' +
      '<span class="zc-fa">' + z.fa + '</span><span class="zc-en" dir="ltr">' + z.en + '</span>' +
      (injZ ? '<span class="zc-tag">' + (injZ.severity === 'avoid' ? 'حساس' : 'خفیف') + '</span>' : '') + '</button>';
  }
  function renderCare() {
    var el = document.getElementById('view-care');
    if (!state.profile || !state.plan) { el.innerHTML = emptyIntroHTML(); return; }
    var p = state.profile;
    var inj = p.injuries || {};
    var activeIds = P.ZONES.map(function (z) { return z.id; }).filter(function (id) { return !!inj[id]; });
    var care = (state.plan && state.plan.care) || { swaps: [], mild: [] };

    var html = '<div class="sec-head" style="margin-top:0"><span class="sec-fa">مراقبت و آسیب‌دیدگی</span><span class="sec-en" dir="ltr">CARE & INJURY</span><span class="sec-count">' + fa(activeIds.length) + ' ناحیهٔ فعال</span></div>';
    html += '<div class="note-line">روی نقطه‌ها یا ناحیه‌ها بزن: خفیف سبک‌تر، حساس با جایگزین ایمن.</div>';

    html += '<div class="card body-map-card">' +
      bodyFigureSVG(inj) +
      '<div class="body-legend"><span><i class="lg-dot teal"></i>عادی</span><span><i class="lg-dot mild"></i>خفیف (کاهش فشار)</span><span><i class="lg-dot avoid"></i>حساس (دوری کامل)</span></div>' +
      '</div>';

    html += '<div class="zone-grid">' + P.ZONES.map(function (z) { return careZoneChip(z, inj[z.id]); }).join('') + '</div>';

    var swaps = care.swaps || [], milds = care.mild || [];
    html += '<div class="card care-changes"><div class="box-title" style="margin:0 0 2px">تغییرات اعمال‌شده روی برنامه‌ت' +
      ((swaps.length || milds.length) ? ' <span class="cc-count">' + fa(swaps.length) + ' جایگزین | ' + fa(milds.length) + ' کاهش حجم</span>' : '') + '</div>';
    if (!activeIds.length) {
      html += '<div class="note-line" style="padding:0">هنوز ناحیه‌ای فعال نیست؛ برنامه دقیقاً همان برنامهٔ عادی خودت است.</div>';
    } else if (!swaps.length && !milds.length) {
      html += '<div class="note-line" style="padding:0">برنامهٔ فعلی با تنظیمات مراقبت تو سازگار است؛ نیازی به جایگزینی نبود.</div>';
    } else {
      if (swaps.length) {
        html += swaps.map(function (s) {
            var fr = BY[s.from], to = BY[s.to];
            if (!fr || !to) return '';
            return '<div class="swap-row">' +
              '<span class="sr-from"><span class="sr-fa">' + esc(fr.fa) + '</span><small dir="ltr" lang="en">' + esc(fr.en) + '</small></span>' +
              '<span class="sr-arrow" aria-hidden="true">←</span>' +
              '<span class="sr-to"><span class="sr-fa">' + esc(to.fa) + '</span><small dir="ltr" lang="en">' + esc(to.en) + '</small></span>' +
              '<span class="sr-zone">' + esc(((s.zones && s.zones.length) ? P.zoneListFa(s.zones) : '') + (s.equip ? ((s.zones && s.zones.length) ? ' | ' : '') + 'وسیلهٔ در دسترس نیست' : '')) + '</span>' +
              '</div>';
          }).join('');
      }
      if (milds.length) {
        html += '<div class="cc-sub">کاهش حجم تمرین (' + fa(milds.length) + ' مورد)</div>' +
          milds.map(function (m) {
            var ex = BY[m.id]; if (!ex) return '';
            return '<div class="mild-row">' +
              '<span class="mr-fa">' + esc(ex.fa) + '</span>' +
              '<span class="mr-meta">' + esc(P.zoneListFa(m.zones)) + ' | ست‌ها از ' + fa(m.before) + ' به ' + fa(m.after) + ' کم شد</span>' +
              '</div>';
          }).join('');
      }
    }
    html += '</div>';

    if (activeIds.length) {
      html += '<div class="care-list">' + activeIds.map(function (id) {
        var z = P.ZONE_BY[id], injZ = inj[id];
        var noteVal = esc(injZ.note || '');
        return '<div class="care-card ' + injZ.severity + '">' +
          '<div class="cc-head"><div><div class="cc-fa">' + z.fa + '</div><div class="cc-en" dir="ltr" lang="en">' + z.en + '</div></div>' +
          '<button class="btn btn-ghost btn-sm" data-care-remove="' + id + '">حذف</button></div>' +
          '<div class="seg cols-2">' +
          '<button class="seg-btn' + (injZ.severity === 'mild' ? ' active' : '') + '" data-care-sev="' + id + ':mild">خفیف<small>کاهش فشار</small></button>' +
          '<button class="seg-btn' + (injZ.severity === 'avoid' ? ' active' : '') + '" data-care-sev="' + id + ':avoid">حساس<small>دوری کامل</small></button>' +
          '</div>' +
          '<input class="care-note" type="text" maxlength="80" data-care-note="' + id + '" value="' + noteVal + '" placeholder="یادداشت کوتاه (اختیاری) — مثلاً درد ساق چپ بعد از باشگاه" aria-label="یادداشت ' + z.fa + '">' +
          '</div>';
      }).join('') + '</div>';
    } else {
      html += '<div class="card care-empty"><b>همه‌چیز عالیه!</b><div class="note-line" style="padding:0">هیچ ناحیه‌ای فعال نیست و برنامه در حالت عادی است. هر وقت جایی حساس شد یا درد گرفت، از همین صفحه اضافه‌اش کن.</div></div>';
    }

    html += '<div class="care-mednote">توجه پزشکی: اگر درد تند، ورم یا قرمزی داشتی یا درد بیشتر شد، تمرین آن ناحیه را متوقف کن و به پزشک یا فیزیوتراپیست مراجعه کن.</div>';

    el.innerHTML = html;
  }
  function applyCareChange(msg) {
    if (!state.profile) return;
    state.profile = P.normalizeProfile(state.profile);
    regeneratePlan();
    saveState();
    haptic('select');
    renderAll();
    if (msg) toast(msg, 'success');
  }
  function toggleCareZone(id) {
    var p = state.profile; if (!p) return;
    var z = P.ZONE_BY[id]; if (!z) return;
    p.injuries = p.injuries || {};
    if (p.injuries[id]) {
      delete p.injuries[id];
      applyCareChange('ناحیهٔ ' + z.fa + ' از مراقبت برداشته شد');
    } else {
      p.injuries[id] = { severity: 'mild', note: '' };
      applyCareChange('ناحیهٔ ' + z.fa + ' فعال شد؛ برنامه به‌روز شد');
    }
  }
  function setCareSeverity(id, sev) {
    var p = state.profile; if (!p || !p.injuries || !p.injuries[id]) return;
    if (p.injuries[id].severity === sev) return;
    p.injuries[id].severity = sev;
    var z = P.ZONE_BY[id];
    applyCareChange((sev === 'avoid' ? 'دوری کامل' : 'کاهش فشار') + ' برای ' + z.fa + ' اعمال شد');
  }
  function removeCareZone(id) {
    var p = state.profile; if (!p || !p.injuries || !p.injuries[id]) return;
    var z = P.ZONE_BY[id];
    delete p.injuries[id];
    applyCareChange('ناحیهٔ ' + z.fa + ' از مراقبت برداشته شد');
  }

  /* ------------------------------ exercise modal ---------------------------- */
  function openExerciseModal(id) {
    var ex = BY[id]; if (!ex) return;
    var tier = state.plan ? state.plan.level : (state.profile ? P.assess(state.profile).tier : 1);
    var pr = P.presc(id, state.profile || { squatMax: 20, pull: 0, dip: 0, push: 0, plank: 30, hsHold: 0, hspu: 0, mu: 0 }, tier);
    var itemTmp = { sets: pr.sets, rest: pr.rest, perSide: pr.perSide, reps: pr.reps, hold: pr.hold };
    var stressFa = (ex.stress && ex.stress.length) ? P.zoneListFa(ex.stress) : 'بدون فشار مشترک';
    var injNow = (state.profile && state.profile.injuries) || {};
    var activeAvoid = (ex.stress || []).filter(function (z) { return injNow[z] && injNow[z].severity === 'avoid'; });
    var activeMildZ = (ex.stress || []).filter(function (z) { return injNow[z] && injNow[z].severity === 'mild'; });
    var careNote = activeAvoid.length
      ? '<div class="calf-note">🛡 ناحیهٔ ' + esc(P.zoneListFa(activeAvoid)) + ' در حالت «حساس» است؛ این حرکت در برنامه‌ات با جایگزین ایمن عوض می‌شود.</div>'
      : (activeMildZ.length ? '<div class="calf-note mild">⚠ ناحیهٔ ' + esc(P.zoneListFa(activeMildZ)) + ' در حالت «خفیف» است؛ در برنامه‌ت ست‌های این حرکت سبک‌تر شده.</div>' : '');
    var cat = CATS[ex.category] || { fa: ex.category, en: '' };
    var html = '<div class="grabber"></div>' +
      '<div class="sheet-head"><div class="sheet-head-title"><span class="mini-chip teal">' + cat.fa + '</span><span class="mini-chip" dir="ltr">' + cat.en + '</span><span class="mini-chip">سطح ' + fa(ex.level) + '</span></div>' +
      '<button class="icon-btn" data-close aria-label="بستن">' + ICON.close + '</button></div>' +
      '<div class="anim-host" id="animHost"></div>' +
      Anim.closeNoteHTML(ex.anim) +
      '<div class="ex-title-fa">' + esc(ex.fa) + '</div>' +
      '<div class="ex-title-en" dir="ltr" lang="en">' + esc(ex.en) + '</div>' +
      '<div class="presc-box"><b>پیشنهاد سطح تو: ' + P.fmtPrescription(itemTmp) + '</b><span>استراحت ' + fa(pr.rest) + ' ثانیه</span></div>' +
      '<div class="chip-row"><span class="mini-chip">وسیله: ' + esc(ex.equipment_fa) + '</span><span class="mini-chip">عضلات: ' + esc(ex.muscles_fa) + '</span></div>' +
      '<div class="chip-row" style="margin-top:6px"><span class="mini-chip">فشار روی: ' + esc(stressFa) + '</span></div>' +
      '<div class="box"><div class="box-title">نکات اجرای درست</div><ul class="cue-list">' +
      ex.cues_fa.map(function (c) { return '<li><span class="cue-dot">' + ICON.check + '</span><span>' + esc(c) + '</span></li>'; }).join('') + '</ul>' +
      '<div class="mistake-box"><b>اشتباه رایج:</b> ' + esc(ex.mistake_fa) + '</div>' +
      careNote +
      '</div>' +
      '<div style="height:10px"></div>' +
      '<button class="btn btn-soft" data-close style="width:100%">بستن</button>';

    openSheet(html, 'ex');
    var host = document.getElementById('animHost');
    animCtl = Anim.mount(host, ex.anim, { variant: 'modal' });
  }

  /* ------------------- v1.3 unified timer modal (4 tabs) -------------------- */
  function timerTabsHTML(activeTab) {
    var tabs = [['rest', 'استراحت'], ['hold', 'نگه‌داشت'], ['emom', 'EMOM'], ['tabata', 'تابانا']];
    return '<div class="ttabs" role="tablist" aria-label="نوع تایمر">' + tabs.map(function (t) {
      return '<button class="ttab' + (activeTab === t[0] ? ' active' : '') + '" data-ttab="' + t[0] + '" role="tab" aria-selected="' + (activeTab === t[0]) + '">' + t[1] + '</button>';
    }).join('') + '</div>';
  }
  function restTimerBodyHTML() {
    var rem = Math.max(0, timer.remainingMs);
    var pct = timer.totalMs ? clamp(rem / timer.totalMs, 0, 1) : 0;
    var presets = [30, 60, 90, 120, 180];
    return '<div class="timer-modal">' +
      '<div class="timer-ring' + (timer.finished ? ' done' : '') + '" id="tmRing"><svg viewBox="0 0 216 216"><circle class="tm-bg" cx="108" cy="108" r="' + TMOD_R + '"/><circle class="tm-fg" id="tmRingFg" cx="108" cy="108" r="' + TMOD_R + '" stroke-dasharray="' + TMOD_C.toFixed(1) + '" stroke-dashoffset="' + ((1 - pct) * TMOD_C).toFixed(1) + '"/></svg>' +
        '<div class="t-time"><b id="tmTime">' + fmtTime(rem) + '</b><span id="tmSub">' + (timer.finished ? 'وقت تمرینه! 💪' : (timer.running ? 'در حال شمارش' : 'متوقف شده')) + '</span></div></div>' +
        '<div class="preset-row">' + presets.map(function (s) {
          return '<button class="preset-btn' + (timer.preset === s ? ' active' : '') + '" data-preset="' + s + '">' + fa(s) + ' ثانیه</button>';
        }).join('') + '</div>' +
        '<div class="timer-ctrl">' +
          '<button class="btn btn-soft" data-tadj="-15">۱۵ ثانیه کم</button>' +
          '<button class="btn btn-primary" data-tpause>' + (timer.finished ? ICON.play + ' دوباره' : (timer.running ? ICON.pause + ' توقف' : ICON.play + ' ادامه')) + '</button>' +
          '<button class="btn btn-soft" data-tadj="15">۱۵ ثانیه زیاد</button>' +
        '</div>' +
        '<button class="btn btn-ghost" data-tskip style="width:100%">' + (timer.finished ? 'باشه، تمام' : 'رد شدن از استراحت') + '</button>' +
        '<div class="next-box" style="margin-top:10px">' +
          '<div><div class="nb-label">' + (timer.next ? timer.next.sub : 'بعد از این استراحت') + '</div>' +
          '<div class="nb-fa">' + (timer.next ? esc(timer.next.fa) : 'پایان تمرین امروز 🎉') + '</div>' +
          (timer.next ? '<div class="nb-en" dir="ltr" lang="en">' + esc(timer.next.en) + '</div>' : '') + '</div>' +
          '<span class="chip-ico" style="font-size:22px">⏱</span></div>' +
        '<div class="toggle-row"><div>شروع خودکار استراحت با تیک هر ست<span class="tr-sub">با تیک زدن هر ست، تایمر خودش شروع می‌شود</span></div>' +
        '<button class="toggle' + (state.settings.autoRest ? ' on' : '') + '" data-ttoggle="autoRest" role="switch" aria-checked="' + (!!state.settings.autoRest) + '" aria-label="شروع خودکار استراحت"></button></div>' +
        '<div class="toggle-row"><div>صدای زنگ پایان<span class="tr-sub">با Web Audio پخش می‌شود؛ بدون فایل صوتی</span></div>' +
        '<button class="toggle' + (state.settings.sound ? ' on' : '') + '" data-ttoggle="sound" role="switch" aria-checked="' + (!!state.settings.sound) + '" aria-label="صدای زنگ"></button></div>' +
      '</div>';
  }
  function suiteLiveHTML() {
    var info = suiteInfo();
    if (!info) return '';
    return '<div class="suite-live">' +
      '<div class="timer-ring suite-ring' + (info.finished ? ' done' : '') + (info.countdown ? ' countdown' : '') + '" id="suiteRing"><svg viewBox="0 0 216 216"><circle class="tm-bg" cx="108" cy="108" r="94"/><circle class="tm-fg" id="suiteRingFg" cx="108" cy="108" r="94" stroke-dasharray="' + SUITE_CIRC.toFixed(1) + '" stroke-dashoffset="' + ((1 - info.pct) * SUITE_CIRC).toFixed(1) + '"/></svg>' +
      '<div class="t-time"><b id="suiteTime">' + info.big + '</b><span id="suiteSub">' + esc(info.sub) + '</span></div></div>' +
      '<div class="suite-live-title" id="suiteTitle">' + esc(info.title) + '</div>' +
      '<div class="suite-live-ctrl">' +
        (suite.mode === 'hold' && info.countdown ? '<button class="btn btn-ghost" data-suite-stop>لغو شمارش</button>' : '') +
        (suite.mode === 'hold' && !info.countdown && !info.finished ? '<button class="btn btn-primary" data-suite-early>ثبت زودتر (پایان نگه‌داشت)</button>' : '') +
        (!info.finished ? '<button class="btn btn-soft" data-suite-pause>' + (suite.running ? ICON.pause + ' توقف' : ICON.play + ' ادامه') + '</button>' : '') +
        '<button class="btn btn-ghost" data-suite-stop>' + (info.finished ? 'بستن' : 'انصراف') + '</button>' +
      '</div></div>';
  }
  function holdPanelHTML() {
    var c = suite.cfg;
    var presets = [20, 30, 45, 60];
    return (suite.active && suite.mode === 'hold' ? suiteLiveHTML() : '') +
      '<div class="suite-panel">' +
      '<div class="suite-note">برای حرکات نگه‌داشتنی: قبل از شروع ۳-۲-۱ با صدا و لرزش شمارش می‌کند، بعد حلقهٔ زندهٔ زمان و در پایان زنگ + ثبت خودکار مدت.</div>' +
      '<div class="suite-cfg-label">مدت هدف (ثانیه)</div>' +
      '<div class="preset-row cols-4">' + presets.map(function (s) {
        return '<button class="preset-btn' + (c.holdSec === s ? ' active' : '') + '" data-suite-cfg="holdSec:' + s + '">' + fa(s) + ' ثانیه</button>';
      }).join('') + '</div>' +
      '<div class="timer-ctrl cols-3">' +
        '<button class="btn btn-soft" data-suite-step="holdSec:-5">۵ ثانیه کمتر</button>' +
        '<div class="suite-cfg-val"><b>' + fa(c.holdSec) + '</b><span>ثانیه</span></div>' +
        '<button class="btn btn-soft" data-suite-step="holdSec:5">۵ ثانیه بیشتر</button>' +
      '</div>' +
      '<button class="btn btn-primary" data-suite-start="hold" style="width:100%">' + ICON.play + ' شروع نگه‌داشت (۳-۲-۱)</button>' +
      '</div>';
  }
  function emomPanelHTML() {
    var c = suite.cfg;
    var ints = [30, 45, 60, 90], rds = [5, 8, 10, 12, 15, 20];
    return (suite.active && suite.mode === 'emom' ? suiteLiveHTML() : '') +
      '<div class="suite-panel">' +
      '<div class="suite-note">EMOM: در ابتدای هر دقیقه/بازه یک ست انجام بده؛ شروع هر راند با بوق اعلام می‌شود.</div>' +
      '<div class="suite-cfg-label">فاصلهٔ هر راند (ثانیه)</div>' +
      '<div class="preset-row cols-4">' + ints.map(function (s) {
        return '<button class="preset-btn' + (c.emomInterval === s ? ' active' : '') + '" data-suite-cfg="emomInterval:' + s + '">' + fa(s) + ' ثانیه</button>';
      }).join('') + '</div>' +
      '<div class="suite-cfg-label">تعداد راند</div>' +
      '<div class="preset-row cols-6">' + rds.map(function (n) {
        return '<button class="preset-btn' + (c.emomRounds === n ? ' active' : '') + '" data-suite-cfg="emomRounds:' + n + '">' + fa(n) + '</button>';
      }).join('') + '</div>' +
      '<button class="btn btn-primary" data-suite-start="emom" style="width:100%">' + ICON.play + ' شروع EMOM (' + fa(c.emomInterval) + ' ثانیه در ' + fa(c.emomRounds) + ' راند)</button>' +
      '</div>';
  }
  function tabataPanelHTML() {
    var c = suite.cfg;
    var ws = [20, 30, 40], rs = [10, 15, 20], rds = [4, 8, 12];
    return (suite.active && suite.mode === 'tabata' ? suiteLiveHTML() : '') +
      '<div class="suite-panel">' +
      '<div class="suite-note">تابانا: کار شدید و استراحت کوتاه؛ پیش‌فرض ۲۰ ثانیه کار / ۱۰ ثانیه استراحت × ۸ راند.</div>' +
      '<div class="suite-cfg-label">کار (ثانیه)</div>' +
      '<div class="preset-row cols-3">' + ws.map(function (s) {
        return '<button class="preset-btn' + (c.tabataWork === s ? ' active' : '') + '" data-suite-cfg="tabataWork:' + s + '">' + fa(s) + ' ثانیه</button>';
      }).join('') + '</div>' +
      '<div class="suite-cfg-label">استراحت (ثانیه)</div>' +
      '<div class="preset-row cols-3">' + rs.map(function (s) {
        return '<button class="preset-btn' + (c.tabataRest === s ? ' active' : '') + '" data-suite-cfg="tabataRest:' + s + '">' + fa(s) + ' ثانیه</button>';
      }).join('') + '</div>' +
      '<div class="suite-cfg-label">تعداد راند</div>' +
      '<div class="preset-row cols-3">' + rds.map(function (n) {
        return '<button class="preset-btn' + (c.tabataRounds === n ? ' active' : '') + '" data-suite-cfg="tabataRounds:' + n + '">' + fa(n) + ' راند</button>';
      }).join('') + '</div>' +
      '<button class="btn btn-primary" data-suite-start="tabata" style="width:100%">' + ICON.play + ' شروع تابانا (' + fa(c.tabataWork) + ' ثانیه کار، ' + fa(c.tabataRest) + ' ثانیه استراحت، ' + fa(c.tabataRounds) + ' راند)</button>' +
      '</div>';
  }
  function timerSheetHTML() {
    var active = ui.timerTab || (suite.active ? suite.mode : 'rest');
    var body;
    if (active === 'hold') body = holdPanelHTML();
    else if (active === 'emom') body = emomPanelHTML();
    else if (active === 'tabata') body = tabataPanelHTML();
    else { active = 'rest'; body = restTimerBodyHTML(); }
    return '<div class="grabber"></div>' +
      '<div class="sheet-head"><div class="sheet-head-title"><span class="mini-chip amber">تایمر تمرین</span><span class="mini-chip" dir="ltr">TIMER SUITE</span></div>' +
      '<button class="icon-btn" data-close aria-label="بستن">' + ICON.close + '</button></div>' +
      timerTabsHTML(active) + body + '<div style="height:8px"></div>';
  }
  function refreshSheet(html) {
    var root = document.getElementById('sheetRoot');
    var sheet = root.querySelector('.sheet');
    var keep = sheet ? sheet.scrollTop : 0;
    root.innerHTML = '<div class="sheet-backdrop" data-backdrop="1"><div class="sheet" role="dialog" aria-modal="true">' + html + '</div></div>';
    var s2 = root.querySelector('.sheet'); if (s2) s2.scrollTop = keep;
  }
  function refreshTimerSheet() {
    if (!ui.sheet || ui.sheet.type !== 'timer') return;
    refreshSheet(timerSheetHTML());
    updateTimerLiveUI(); updateSuiteLiveUI();
  }
  function openTimerModal(tab) {
    if (tab) ui.timerTab = tab;
    else if (suite.active) ui.timerTab = suite.mode;
    else ui.timerTab = 'rest';
    if (ui.timerTab === 'rest' && !timer.active) {
      timer.preset = timer.preset || 60;
      startTimer(timer.preset, timer.next);
    }
    openSheet(timerSheetHTML(), 'timer');
    updateTimerLiveUI(); updateSuiteLiveUI();
  }
  function rebuildTimerModal() { refreshTimerSheet(); }
  function timerModalHTML() { return timerSheetHTML(); }

  /* ------------------------------- view switching --------------------------- */
  function switchTab(tab) {
    if (ui.focus) { ui.focus = null; ui.focusPop = null; ui.focusPaused = false; renderFocus(); }
    ui.tab = tab;
    if (tab === 'today') ui.selectedDay = faDow(todayKey());
    ui.resetConfirm = false;
    renderAll();
    try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch (e) {}
  }
  function renderAll() {
    if (state.profile && !state.plan) regeneratePlan();
    document.body.classList.toggle('tab-today', ui.tab === 'today');
    var map = { today: 'view-today', plan: 'view-plan', records: 'view-records', streak: 'view-streak', care: 'view-care' };
    Object.keys(map).forEach(function (k) { document.getElementById(map[k]).hidden = (k !== ui.tab); });
    var navBtns = document.querySelectorAll('.nav-btn');
    for (var i = 0; i < navBtns.length; i++) navBtns[i].classList.toggle('active', navBtns[i].getAttribute('data-tab') === ui.tab);
    if (ui.tab === 'today') renderToday();
    else if (ui.tab === 'plan') renderPlan();
    else if (ui.tab === 'records') renderRecords();
    else if (ui.tab === 'care') renderCare();
    else renderStreak();
    updateHeaderChips();
    renderTimerBarHost();
    if (ui.focus) renderFocus(true);
    syncBackButton();
  }

  /* -------------------------------- event wiring ---------------------------- */
  function onDocumentClick(ev) {
    ensureAudio();
    var t = ev.target && ev.target.closest ? ev.target.closest('button, [data-anim], [data-day], [data-plan-day], [data-tier], [data-backdrop], [data-care-toggle], [data-focus-pop-backdrop]') : null;
    if (!t) return;

    // backdrop click closes the sheet
    if (t.hasAttribute('data-backdrop') && ev.target === t) { closeSheet(); return; }

    // nav tabs
    if (t.matches('.nav-btn[data-tab]')) { switchTab(t.getAttribute('data-tab')); return; }

    // v1.4 Focus Flow overlay
    if (t.hasAttribute('data-focus-open')) { openFocus(t.getAttribute('data-focus-open')); return; }
    if (t.hasAttribute('data-focus-close')) { closeFocus(); return; }
    if (t.hasAttribute('data-focus-pop-backdrop')) { if (ev.target === t) { ui.focusPop = null; renderFocus(true); } return; }
    if (t.hasAttribute('data-focus-pop-close')) { ui.focusPop = null; renderFocus(true); return; }
    if (t.hasAttribute('data-focus-jump')) {
      if (!ui.focus) return;
      ui.focus.exId = t.getAttribute('data-focus-jump'); ui.focusPop = null; ui.focusPaused = false;
      renderFocus(); haptic('select');
      return;
    }
    if (t.hasAttribute('data-focus-prev') || t.hasAttribute('data-focus-next')) {
      if (!ui.focus) return;
      var todayN = todayKey();
      var dayN = getSelectedDayObj(faDow(todayN), todayN);
      var posN = focusFindPos(dayN, ui.focus.exId);
      var npN = t.hasAttribute('data-focus-prev') ? posN - 1 : posN + 1;
      if (npN >= 0 && npN < dayN.items.length) {
        ui.focus.exId = dayN.items[npN].id; ui.focusPop = null; ui.focusPaused = false;
        renderFocus(); haptic('select');
      }
      return;
    }
    if (t.hasAttribute('data-focus-stage')) { toggleFocusStage(); return; }
    if (t.hasAttribute('data-focus-dial')) {
      var cD = focusCtx(); if (!cD || cD.exDone) return;
      cD.d.v = clamp((cD.d.v === null ? 0 : +cD.d.v) + (+t.getAttribute('data-focus-dial')), 0, 999);
      haptic('select');
      var dvF = document.getElementById('focusDialVal'); if (dvF) dvF.textContent = fa(cD.d.v);
      return;
    }
    if (t.hasAttribute('data-focus-pop')) {
      if (!ui.focus) return;
      var pf = t.getAttribute('data-focus-pop');
      ui.focusPop = (ui.focusPop === pf) ? null : pf;
      renderFocus(true); haptic('select');
      return;
    }
    if (t.hasAttribute('data-focus-load')) {
      var cL = focusCtx(); if (!cL || cL.exDone) return;
      cL.d.load = t.getAttribute('data-focus-load');
      if (cL.d.load === 'kg' && !cL.d.kg) cL.d.kg = 5;
      haptic('select'); renderFocus(true);
      return;
    }
    if (t.hasAttribute('data-focus-kg')) {
      var cK = focusCtx(); if (!cK || cK.exDone) return;
      cK.d.kg = clamp((+cK.d.kg || 0) + (+t.getAttribute('data-focus-kg')), 0, 300);
      haptic('select'); renderFocus(true);
      return;
    }
    if (t.hasAttribute('data-focus-band')) {
      var cB = focusCtx(); if (!cB || cB.exDone) return;
      cB.d.band = t.getAttribute('data-focus-band');
      haptic('select'); renderFocus(true);
      return;
    }
    if (t.hasAttribute('data-focus-rpe')) {
      var cR = focusCtx(); if (!cR || cR.exDone) return;
      var rvF = +t.getAttribute('data-focus-rpe');
      cR.d.rpe = rvF ? (cR.d.rpe === rvF ? null : rvF) : null;
      ui.focusPop = null; haptic('select'); renderFocus(true);
      return;
    }
    if (t.hasAttribute('data-focus-rest')) {
      if (timer.active) { openTimerModal('rest'); return; }
      var cT = focusCtx(); if (!cT) return;
      startTimer(cT.item.rest, nextUp(cT.day, cT.lg, cT.item.id));
      haptic('select');
      return;
    }
    if (t.hasAttribute('data-focus-hold')) {
      var cH = focusCtx(); if (!cH || cH.exDone) return;
      var targetH = clamp(Math.round(+cH.d.v || targetOf(cH.item)), 3, 600);
      var exIdH = cH.item.id, idxH = cH.idx;
      suiteStartHold(targetH, { label: 'نگه‌داشت | ' + cH.ex.fa + ' | ست ' + fa(idxH + 1), hint: cH.ex.fa, onDone: function (sec) {
        var todayH = todayKey();
        var dayH = getSelectedDayObj(faDow(todayH), todayH);
        var itH = findItem(dayH, exIdH); if (!itH) return;
        var lgH = ensureLog(todayH);
        var dH = getDraft(itH, BY[exIdH], idxH, lgH);
        dH.v = Math.max(1, Math.round(sec));
        if (ui.focus) renderFocus(true);
        toast('زمان نگه‌داشت در دیال ثبت شد: ' + fa(Math.round(sec)) + ' ثانیه', 'success');
      } });
      return;
    }
    if (t.hasAttribute('data-focus-cta')) { focusLogCurrent(); return; }
    if (t.hasAttribute('data-focus-end')) { closeFocus(); openFeedbackModal(todayKey()); return; }

    // v1.4 Bento filter chips + timeline expand/detail
    if (t.hasAttribute('data-tfilter')) { ui.todayFilter = t.getAttribute('data-tfilter'); ui.todayOpen = null; haptic('select'); renderTodayKeepScroll(); return; }
    if (t.hasAttribute('data-detail')) {
      var exD = t.getAttribute('data-detail');
      ui.todayOpen = exD;
      ui.expand[exD] = !ui.expand[exD];
      haptic('select'); renderTodayKeepScroll();
      return;
    }
    if (t.hasAttribute('data-collapse')) {
      var exC = t.getAttribute('data-collapse');
      ui.todayOpen = null; ui.expand[exC] = false;
      renderTodayKeepScroll();
      return;
    }

    // close buttons
    if (t.hasAttribute('data-close')) { closeSheet(); return; }

    // onboarding segmented / toggles / steps / footer
    if (t.hasAttribute('data-oseg') && ui.onb) {
      var seg = t.getAttribute('data-oseg').split(':');
      if (seg[0] === 'gender') ui.onb.draft.gender = seg[1] === 'female' ? 'female' : 'male';
      else ui.onb.draft[seg[0]] = +seg[1];
      renderOnboarding();
      return;
    }
    if (t.hasAttribute('data-oinj') && ui.onb) {
      var oz = t.getAttribute('data-oinj');
      var di = ui.onb.draft.injuries || (ui.onb.draft.injuries = {});
      if (di[oz]) delete di[oz]; else di[oz] = { severity: 'mild', note: '' };
      renderOnboarding();
      return;
    }
    if (t.hasAttribute('data-otoggle') && ui.onb) {
      var ok = t.getAttribute('data-otoggle');
      ui.onb.draft[ok] = !ui.onb.draft[ok];
      renderOnboarding();
      return;
    }
    if (t.hasAttribute('data-ostep') && ui.onb) {
      var parts = t.getAttribute('data-ostep').split(':');
      var key = parts[0], dir = +parts[1];
      var meta = fieldMeta(key);
      var stepSize = meta ? meta.step : 1;
      var input = document.querySelector('.step-input[data-okey="' + key + '"]');
      var base = input ? (+input.value || 0) : (ui.onb.draft[key] || 0);
      var nv = clampDraftField(key, base + dir * stepSize);
      if (input) input.value = nv;
      if (key === 'age' || key === 'height' || key === 'weight') updateBmiLive();
      return;
    }
    if (t.hasAttribute('data-onb') && ui.onb) {
      var act = t.getAttribute('data-onb');
      if (act === 'next') { if (ui.onb.step < 3) { ui.onb.step++; renderOnboarding(); document.getElementById('onboardRoot').scrollTop = 0; } }
      else if (act === 'prev') { if (ui.onb.step > 1) { ui.onb.step--; renderOnboarding(); document.getElementById('onboardRoot').scrollTop = 0; } }
      else if (act === 'submit') submitOnboarding();
      else if (act === 'cancel') closeOnboarding();
      return;
    }

    // records PR steppers
    if (t.hasAttribute('data-pr') && state.profile) {
      var pr = t.getAttribute('data-pr').split(':');
      changePr(pr[0], +pr[1]);
      return;
    }
    if (t.hasAttribute('data-pgender') && state.profile) { changeGender(t.getAttribute('data-pgender')); return; }
    if (t.hasAttribute('data-rec-toggle')) { ui.advOpen = !ui.advOpen; renderRecords(); return; }

    // care tab (SVG body hotspots + zone chips + severity + remove)
    if (t.hasAttribute('data-care-toggle') && state.profile) { toggleCareZone(t.getAttribute('data-care-toggle')); return; }
    if (t.hasAttribute('data-care-sev') && state.profile) {
      var csv = t.getAttribute('data-care-sev').split(':');
      setCareSeverity(csv[0], csv[1]);
      return;
    }
    if (t.hasAttribute('data-care-remove') && state.profile) { removeCareZone(t.getAttribute('data-care-remove')); return; }

    // timer modal controls
    if (t.hasAttribute('data-preset')) { startTimer(+t.getAttribute('data-preset'), timer.next); return; }
    if (t.hasAttribute('data-tadj')) { timerAdjust(+t.getAttribute('data-tadj')); return; }
    if (t.hasAttribute('data-tpause')) { timerPause(); return; }
    if (t.hasAttribute('data-tskip')) { stopTimer(); return; }
    if (t.hasAttribute('data-ttoggle')) {
      var tk = t.getAttribute('data-ttoggle');
      state.settings[tk] = !state.settings[tk];
      saveState();
      t.classList.toggle('on', !!state.settings[tk]);
      t.setAttribute('aria-checked', String(!!state.settings[tk]));
      haptic('select');
      return;
    }

    // timer suite (v1.3): tabs, config, hold / emom / tabata controls
    if (t.hasAttribute('data-ttab')) {
      ui.timerTab = t.getAttribute('data-ttab');
      if (ui.timerTab === 'rest' && !timer.active) {
        timer.preset = timer.preset || 60;
        startTimer(timer.preset, timer.next);
      }
      refreshTimerSheet();
      return;
    }
    if (t.hasAttribute('data-suite-step')) {
      var ss = t.getAttribute('data-suite-step').split(':');
      suite.cfg[ss[0]] = clamp((+suite.cfg[ss[0]] || 30) + (+ss[1]), 5, 600);
      haptic('select'); refreshTimerSheet();
      return;
    }
    if (t.hasAttribute('data-suite-cfg')) {
      var sc = t.getAttribute('data-suite-cfg').split(':');
      var sv = +sc[1];
      if (['holdSec', 'emomInterval', 'emomRounds', 'tabataWork', 'tabataRest', 'tabataRounds'].indexOf(sc[0]) !== -1) suite.cfg[sc[0]] = sv;
      haptic('select'); refreshTimerSheet();
      return;
    }
    if (t.hasAttribute('data-suite-start')) {
      var sm = t.getAttribute('data-suite-start');
      if (sm === 'hold') suiteStartHold(suite.cfg.holdSec, { label: 'نگه‌داشت' });
      else if (sm === 'emom') suiteStartEmom(suite.cfg.emomInterval, suite.cfg.emomRounds);
      else if (sm === 'tabata') suiteStartTabata(suite.cfg.tabataWork, suite.cfg.tabataRest, suite.cfg.tabataRounds);
      return;
    }
    if (t.hasAttribute('data-suite-pause')) { suitePause(); return; }
    if (t.hasAttribute('data-suite-stop')) { suiteStop(); return; }
    if (t.hasAttribute('data-suite-early')) { suiteEndHoldEarly(); return; }
    if (t.hasAttribute('data-suite-open')) { ui.timerTab = suite.mode || 'rest'; openTimerModal(ui.timerTab); return; }

    // today per-set logger (v1.3)
    if (t.hasAttribute('data-expand')) {
      var exd = t.getAttribute('data-expand');
      ui.todayOpen = exd;
      ui.expand[exd] = false;
      haptic('select'); renderTodayKeepScroll();
      return;
    }
    if (t.hasAttribute('data-logset')) {
      var lk = t.getAttribute('data-logset').split(':');
      var exIdL = lk[0], idxL = +lk[1];
      var todayL = todayKey();
      var dayL = getSelectedDayObj(faDow(todayL), todayL);
      var itemL = findItem(dayL, exIdL);
      if (itemL) {
        var lgL = ensureLog(todayL);
        if (idxL < (lgL.sets[exIdL] || []).length) logSet(exIdL, idxL, null);
        else {
          var dL = getDraft(itemL, BY[exIdL], idxL, lgL);
          logSet(exIdL, idxL, { type: dL.type, v: dL.v, load: dL.load, kg: dL.kg, band: dL.band, rpe: dL.rpe });
        }
      }
      return;
    }
    if (t.hasAttribute('data-slt')) {
      var ap = t.getAttribute('data-slt').split(':');
      var dayT = getSelectedDayObj(faDow(todayKey()), todayKey());
      var itemT = findItem(dayT, ap[0]); if (!itemT) return;
      var dT = getDraft(itemT, BY[ap[0]], +ap[1], ensureLog(todayKey()));
      dT.type = ap[2]; haptic('select'); renderTodayKeepScroll();
      return;
    }
    if (t.hasAttribute('data-slv')) {
      var av = t.getAttribute('data-slv').split(':');
      var dayV = getSelectedDayObj(faDow(todayKey()), todayKey());
      var itemV = findItem(dayV, av[0]); if (!itemV) return;
      var dV = getDraft(itemV, BY[av[0]], +av[1], ensureLog(todayKey()));
      dV.v = clamp((dV.v === null ? 0 : +dV.v) + (+av[2]), 0, 999); haptic('select'); renderTodayKeepScroll();
      return;
    }
    if (t.hasAttribute('data-slload')) {
      var al = t.getAttribute('data-slload').split(':');
      var dayLo = getSelectedDayObj(faDow(todayKey()), todayKey());
      var itemLo = findItem(dayLo, al[0]); if (!itemLo) return;
      var dLo = getDraft(itemLo, BY[al[0]], +al[1], ensureLog(todayKey()));
      dLo.load = al[2]; haptic('select'); renderTodayKeepScroll();
      return;
    }
    if (t.hasAttribute('data-slband')) {
      var ab = t.getAttribute('data-slband').split(':');
      var dayB = getSelectedDayObj(faDow(todayKey()), todayKey());
      var itemB = findItem(dayB, ab[0]); if (!itemB) return;
      var dB = getDraft(itemB, BY[ab[0]], +ab[1], ensureLog(todayKey()));
      dB.band = ab[2]; haptic('select'); renderTodayKeepScroll();
      return;
    }
    if (t.hasAttribute('data-slkg')) {
      var ak = t.getAttribute('data-slkg').split(':');
      var dayK = getSelectedDayObj(faDow(todayKey()), todayKey());
      var itemK = findItem(dayK, ak[0]); if (!itemK) return;
      var dK = getDraft(itemK, BY[ak[0]], +ak[1], ensureLog(todayKey()));
      dK.kg = clamp((+dK.kg || 0) + (+ak[2]), 0, 300); haptic('select'); renderTodayKeepScroll();
      return;
    }
    if (t.hasAttribute('data-slrpe')) {
      var ar = t.getAttribute('data-slrpe').split(':');
      var dayR = getSelectedDayObj(faDow(todayKey()), todayKey());
      var itemR = findItem(dayR, ar[0]); if (!itemR) return;
      var dR = getDraft(itemR, BY[ar[0]], +ar[1], ensureLog(todayKey()));
      var rv = +ar[2];
      dR.rpe = (dR.rpe === rv) ? null : rv; haptic('select'); renderTodayKeepScroll();
      return;
    }
    if (t.hasAttribute('data-holdstart')) {
      var ah = t.getAttribute('data-holdstart').split(':');
      var exH = BY[ah[0]]; var idxH = +ah[1];
      var dayH = getSelectedDayObj(faDow(todayKey()), todayKey());
      var itemH = findItem(dayH, ah[0]); if (!itemH) return;
      var dH = getDraft(itemH, exH, idxH, ensureLog(todayKey()));
      var targetH = clamp(Math.round(+dH.v || targetOf(itemH)), 3, 600);
      var heldId = ah[0], heldIdx = idxH;
      suiteStartHold(targetH, { label: 'نگه‌داشت | ' + exH.fa + ' | ست ' + fa(heldIdx + 1), hint: exH.fa, onDone: function (sec) { completeHoldSet(heldId, heldIdx, sec); } });
      return;
    }

    // feedback & share
    if (t.hasAttribute('data-fb-feel')) { if (ui.feedback) { ui.feedback.feel = t.getAttribute('data-fb-feel'); haptic('select'); refreshSheet(feedbackHTML()); } return; }
    if (t.hasAttribute('data-fb-submit')) { submitFeedback(); return; }
    if (t.hasAttribute('data-share-file')) { shareImageFile(); return; }
    if (t.hasAttribute('data-export-share')) { shareBackupFile(); return; }
    if (t.hasAttribute('data-export-copy')) { if (ui.backupExport) copyText(ui.backupExport.text); return; }

    // plan segments, equipment, deload, routines
    if (t.hasAttribute('data-plan-seg')) { ui.planSeg = t.getAttribute('data-plan-seg'); haptic('select'); renderPlan(); return; }
    if (t.hasAttribute('data-equip') && state.profile) { toggleEquip(t.getAttribute('data-equip')); return; }
    if (t.hasAttribute('data-routine-new')) { openRoutineEditor(null); return; }
    if (t.hasAttribute('data-routine-edit')) { openRoutineEditor(t.getAttribute('data-routine-edit')); return; }
    if (t.hasAttribute('data-routine-dup')) { routineDuplicate(t.getAttribute('data-routine-dup')); return; }
    if (t.hasAttribute('data-routine-del')) { ui.routineDel = t.getAttribute('data-routine-del'); renderPlan(); return; }
    if (t.hasAttribute('data-routine-del-yes')) { routineDelete(t.getAttribute('data-routine-del-yes')); return; }
    if (t.hasAttribute('data-routine-del-no')) { ui.routineDel = null; renderPlan(); return; }
    if (t.hasAttribute('data-routine-start')) { startRoutine(t.getAttribute('data-routine-start'), false); return; }
    if (t.hasAttribute('data-routine-start-yes')) { startRoutine(t.getAttribute('data-routine-start-yes'), true); return; }
    if (t.hasAttribute('data-rt-add')) { routineAdd(t.getAttribute('data-rt-add')); return; }
    if (t.hasAttribute('data-rt-step')) { var rs = t.getAttribute('data-rt-step').split(':'); routineStep(rs[0], rs[1], +rs[2]); return; }
    if (t.hasAttribute('data-rt-move')) { var rm = t.getAttribute('data-rt-move').split(':'); routineMove(rm[0], rm[1]); return; }
    if (t.hasAttribute('data-rt-remove')) { routineRemove(t.getAttribute('data-rt-remove')); return; }
    if (t.hasAttribute('data-rt-ss')) { var rss = t.getAttribute('data-rt-ss').split(':'); routineToggleSS(rss[0], rss[1] || ''); return; }
    if (t.hasAttribute('data-rt-save')) { routineSave(); return; }

    // tier / plan expand
    if (t.hasAttribute('data-tier')) {
      var tn = +t.getAttribute('data-tier');
      ui.tierOpen = (ui.tierOpen === tn) ? null : tn;
      renderPlan();
      return;
    }
    if (t.hasAttribute('data-plan-day')) {
      var pd = +t.getAttribute('data-plan-day');
      ui.planOpenDay = (ui.planOpenDay === pd) ? null : pd;
      renderPlan();
      return;
    }

    // day strip
    if (t.hasAttribute('data-day')) {
      ui.selectedDay = +t.getAttribute('data-day');
      renderToday();
      syncBackButton();
      return;
    }

    // set pills
    if (t.hasAttribute('data-set') && t.hasAttribute('data-ex')) {
      quickLogSet(t.getAttribute('data-ex'), +t.getAttribute('data-set'));
      return;
    }

    // open exercise animation
    if (t.hasAttribute('data-anim')) {
      openExerciseModal(t.getAttribute('data-anim'));
      return;
    }

    // named actions
    if (t.hasAttribute('data-action')) {
      var actn = t.getAttribute('data-action');
      if (actn === 'goto-streak') switchTab('streak');
      else if (actn === 'goto-today') { switchTab('today'); }
      else if (actn === 'goto-care') switchTab('care');
      else if (actn === 'reassess') openOnboarding(true);
      else if (actn === 'open-timer') openTimerModal();
      else if (actn === 'hero-start') openFocus('__first');
      else if (actn === 'reset-show') { ui.resetConfirm = true; renderRecords(); }
      else if (actn === 'reset-no') { ui.resetConfirm = false; renderRecords(); }
      else if (actn === 'reset-yes') {
        try { localStorage.removeItem(KEY); } catch (e) {}
        tgTry(function () { var T = getTG(); if (cloudOk(T)) T.CloudStorage.removeItem(KEY, function () {}); });
        state = defaultState();
        ui.resetConfirm = false;
        ui.selectedDay = null;
        ui.drafts = {}; ui.expand = {}; ui.timerTab = null;
        suiteStop(); resetRestTimer();
        closeSheet();
        renderAll();
        openOnboarding(false);
        toast('داده‌ها پاک شد؛ بیا از اول شروع کنیم', 'warn');
      }
      else if (actn === 'use-freeze') useFreeze(t.getAttribute('data-daykey'));
      else if (actn === 'finish-session') {
        var todayF = todayKey();
        var lgF = state.logs[todayF];
        if (!lgF || FEAT.sumCounts(lgF) === 0) { toast('هنوز ستی ثبت نکردی', 'warn'); return; }
        if (!lgF.endedAt) lgF.endedAt = Date.now();
        if (!lgF.titleFa) { var dayF = getSelectedDayObj(faDow(todayF), todayF); lgF.titleFa = dayF ? dayF.titleFa : 'جلسهٔ تمرین'; }
        saveState();
        openFeedbackModal(todayF);
      }
      else if (actn === 'share-card') openShareModal(t.getAttribute('data-daykey'));
      else if (actn === 'exit-routine') exitRoutine();
      else if (actn === 'toggle-deload') toggleDeload();
      else if (actn === 'toggle-supersets') toggleSupersets();
      else if (actn === 'export-json') openExportSheet('json');
      else if (actn === 'export-csv') openExportSheet('csv');
      else if (actn === 'import-pick') { var fi = document.getElementById('importFile'); if (fi) { fi.value = ''; fi.click(); } }
      else if (actn === 'import-text') openImportTextSheet();
      else if (actn === 'import-text-confirm') { var ita = document.getElementById('importTextArea'); if (ita) openImportConfirm(ita.value || ''); }
      else if (actn === 'import-confirm') confirmImport();
      return;
    }
  }

  function handleNewFieldInput(el) {
    if (!el || !el.classList) return false;
    if (el.classList.contains('ex-note-input')) {
      var exId = el.getAttribute('data-exnote');
      if (exId && BY[exId]) { state.exNotes[exId] = String(el.value || '').slice(0, 80); saveState(); }
      return true;
    }
    if (el.hasAttribute('data-slvin')) {
      var p = el.getAttribute('data-slvin').split(':');
      var day = getSelectedDayObj(faDow(todayKey()), todayKey());
      var item = findItem(day, p[0]); if (!item) return true;
      var d = getDraft(item, BY[p[0]], +p[1], ensureLog(todayKey()));
      var raw = el.value === '' ? 0 : Number(el.value);
      if (!isNaN(raw)) d.v = clamp(Math.round(raw), 0, 999);
      return true;
    }
    if (el.hasAttribute('data-slkginput')) {
      var pk = el.getAttribute('data-slkginput').split(':');
      var dayK = getSelectedDayObj(faDow(todayKey()), todayKey());
      var itemK = findItem(dayK, pk[0]); if (!itemK) return true;
      var dk = getDraft(itemK, BY[pk[0]], +pk[1], ensureLog(todayKey()));
      var rawK = el.value === '' ? 0 : Number(el.value);
      if (!isNaN(rawK)) dk.kg = clamp(Math.round(rawK), 0, 300);
      return true;
    }
    if (el.hasAttribute('data-rt-name')) {
      if (ui.routineDraft) ui.routineDraft.name = String(el.value || '').slice(0, 60);
      return true;
    }
    if (el.hasAttribute('data-rt-search')) {
      ui.routineSearch = String(el.value || '');
      var q = ui.routineSearch.trim().toLowerCase();
      var rows = document.querySelectorAll('.rt-pick-row');
      for (var i = 0; i < rows.length; i++) {
        var s = rows[i].getAttribute('data-search') || '';
        rows[i].hidden = !!(q && s.indexOf(q) === -1);
      }
      return true;
    }
    if (el.hasAttribute('data-fb-note')) { if (ui.feedback) ui.feedback.note = String(el.value || '').slice(0, 120); return true; }
    return false;
  }
  function onDocumentInput(ev) {
    var el = ev.target;
    if (!el || !el.classList) return;
    if (handleNewFieldInput(el)) return;
    if (el.classList.contains('care-note')) {
      var cz = el.getAttribute('data-care-note');
      if (cz && state.profile && state.profile.injuries && state.profile.injuries[cz]) {
        state.profile.injuries[cz].note = String(el.value || '').slice(0, 80);
        saveState();
      }
      return;
    }
    if (!el.classList.contains('step-input') || !ui.onb) return;
    var key = el.getAttribute('data-okey');
    if (!key) return;
    var raw = el.value === '' ? 0 : Number(el.value);
    var clamped = clampDraftField(key, isNaN(raw) ? 0 : raw);
    if (String(clamped) !== el.value && (raw > 0 && clamped !== raw)) el.value = clamped;
    if (key === 'age' || key === 'height' || key === 'weight') updateBmiLive();
  }
  function onDocumentChange(ev) {
    var el = ev.target;
    if (!el || !el.classList) return;
    if (el.id === 'importFile' && el.files && el.files[0]) {
      var file = el.files[0];
      if (file.size > 5 * 1024 * 1024) { toast('حجم فایل بیشتر از ۵ مگابایت است', 'error'); return; }
      var rd = new FileReader();
      rd.onload = function () { openImportConfirm(String(rd.result || '')); };
      rd.onerror = function () { toast('خواندن فایل ممکن نشد', 'error'); };
      rd.readAsText(file);
      return;
    }
    if (el.hasAttribute('data-chart-ex')) {
      ui.chartEx = el.value;
      renderRecords();
      return;
    }
    if (handleNewFieldInput(el)) return;
    if (el.classList.contains('care-note')) {
      var cz = el.getAttribute('data-care-note');
      if (cz && state.profile && state.profile.injuries && state.profile.injuries[cz]) {
        state.profile.injuries[cz].note = String(el.value || '').slice(0, 80);
        saveState();
      }
      return;
    }
    if (!el.classList.contains('step-input') || !ui.onb) return;
    var key = el.getAttribute('data-okey');
    var clamped = clampDraftField(key, el.value === '' ? 0 : Number(el.value));
    el.value = clamped;
    if (key === 'age' || key === 'height' || key === 'weight') updateBmiLive();
  }
  function onDocumentKeydown(ev) {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target && ev.target.closest) {
      var hz = ev.target.closest('[data-care-toggle]');
      if (hz && state.profile) { ev.preventDefault(); toggleCareZone(hz.getAttribute('data-care-toggle')); return; }
    }
    if (ev.key === 'Escape') {
      if (ui.sheet) closeSheet();
      else if (ui.onb && ui.onb.editing) closeOnboarding();
    }
  }

  /* ---------------------------------- boot ---------------------------------- */
  function boot() {
    applyTelegramChrome();
    ui.selectedDay = faDow(todayKey());
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('input', onDocumentInput);
    document.addEventListener('change', onDocumentChange);
    document.addEventListener('keydown', onDocumentKeydown);
    setInterval(function () { timerTick(); suiteTick(); }, 200);

    renderAll();
    tryCloudHydrate();

    if (!state.profile) {
      // First load: launch the 3-step assessment immediately
      openOnboarding(false);
    }
  }

  // small public hook (used by QA / debugging; harmless in production)
  window.CalApp = {
    get state() { return state; },
    ui: ui,
    renderAll: renderAll,
    switchTab: switchTab,
    openExerciseModal: openExerciseModal,
    openTimerModal: openTimerModal,
    openOnboarding: openOnboarding,
    startTimer: startTimer,
    selectDay: function (wd) { ui.selectedDay = wd; renderToday(); },
    computeStreak: computeStreak,
    suite: suite,
    timer: timer,
    logSet: logSet,
    quickLogSet: quickLogSet,
    openFeedbackModal: openFeedbackModal,
    openShareModal: openShareModal,
    openExportSheet: openExportSheet,
    openImportConfirm: openImportConfirm,
    regeneratePlan: regeneratePlan,
    toggleEquip: toggleEquip,
    toggleDeload: toggleDeload,
    getTodayDay: function () { return getSelectedDayObj(faDow(todayKey()), todayKey()); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
