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
    tgTry(function () { T.setHeaderColor && T.setHeaderColor('#0D1117'); });
    tgTry(function () { T.setBackgroundColor && T.setBackgroundColor('#0D1117'); });
    // subtle themeParams adaptation: only adopt a dark bg_color if Telegram provides one
    tgTry(function () {
      var bg = T.themeParams && T.themeParams.bg_color;
      if (bg && /^#([0-9a-f]{6})$/i.test(bg)) {
        var r = parseInt(bg.slice(1, 3), 16), g = parseInt(bg.slice(3, 5), 16), b = parseInt(bg.slice(5, 7), 16);
        var lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum < 0.2) {
          document.documentElement.style.setProperty('--bg', bg);
          document.body.style.background = 'radial-gradient(620px 430px at 88% -8%, rgba(45,212,191,0.15), transparent 62%), radial-gradient(520px 380px at 4% 2%, rgba(249,115,22,0.09), transparent 60%), ' + bg;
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
  var DEFAULT_SETTINGS = { autoRest: true, sound: true };

  function defaultState() {
    return { v: 2, profile: null, plan: null, logs: {}, settings: { autoRest: true, sound: true }, freezes: [], onboardedAt: null };
  }
  function normalizeState(s) {
    var d = defaultState();
    if (!s || typeof s !== 'object') return d;
    var prof = s.profile ? P.normalizeProfile(s.profile) : null;
    var plan = (s.plan && s.plan.v === '1.1' && s.plan.care) ? s.plan : (prof ? P.generate(prof) : null);
    return {
      v: 2,
      profile: prof,
      plan: plan,
      logs: (s.logs && typeof s.logs === 'object') ? s.logs : {},
      settings: Object.assign({}, DEFAULT_SETTINGS, s.settings || {}),
      freezes: Array.isArray(s.freezes) ? s.freezes : [],
      onboardedAt: s.onboardedAt || null
    };
  }
  function loadLocalState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        var norm = normalizeState(parsed);
        // seamless v1.0 -> v1.1 migration: persist the normalized state once
        if (parsed && parsed.profile && parsed.profile.v !== '1.1') {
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
  function saveState() {
    var json = JSON.stringify(state);
    try { localStorage.setItem(KEY, json); } catch (e) {}
    // safe CloudStorage sync (Telegram limit ~4096 chars per key)
    if (cloudTimer) clearTimeout(cloudTimer);
    cloudTimer = setTimeout(function () {
      if (json.length > 3900) return;
      tgTry(function () {
        var T = getTG();
        if (cloudOk(T)) T.CloudStorage.setItem(KEY, json, function () {});
      });
    }, 900);
  }
  function tryCloudHydrate() {
    tgTry(function () {
      var T = getTG();
      if (!cloudOk(T)) return;
      var done = false;
      var to = setTimeout(function () { done = true; }, 1600);
      T.CloudStorage.getItem(KEY, function (err, val) {
        if (done) return;
        done = true; clearTimeout(to);
        if (err || !val) return;
        try {
          var cloud = normalizeState(JSON.parse(val));
          if (cloud.profile && !state.profile) {
            state = cloud;
            if (state.profile && !state.plan) state.plan = P.generate(state.profile);
            try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
            ui.selectedDay = faDow(todayKey());
            renderAll();
          }
        } catch (e) {}
      });
    });
  }

  var state = loadLocalState() || defaultState();
  if (state.profile && !state.plan) state.plan = P.generate(state.profile);

  var ui = {
    tab: 'today',
    selectedDay: null,
    planOpenDay: null,
    tierOpen: null,
    resetConfirm: false,
    advOpen: false,
    sheet: null,
    onb: null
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

  /* ---------------------------------- timer --------------------------------- */
  var timer = { active: false, running: false, finished: false, totalMs: 0, remainingMs: 0, endAt: 0, preset: 60, next: null };
  var TBAR_R = 17, TMOD_R = 94;
  var TBAR_C = 2 * Math.PI * TBAR_R, TMOD_C = 2 * Math.PI * TMOD_R;

  function startTimer(sec, next) {
    sec = clamp(Math.round(sec || 60), 5, 600);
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
    renderTimerBarHost();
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
  }
  function renderTimerBarHost() {
    var host = document.getElementById('timerBarHost');
    var chip = document.getElementById('timerChip');
    document.body.classList.toggle('has-timer', !!timer.active);
    if (chip) chip.hidden = !timer.active;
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
    var need = !!(ui.sheet || ui.onb || ui.tab !== 'today' || (state.profile && ui.selectedDay !== null && ui.selectedDay !== faDow(todayKey())));
    tgTry(function () { if (need) T.BackButton.show(); else T.BackButton.hide(); });
  }
  function handleBack() {
    if (ui.sheet) { closeSheet(); return; }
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
    return { gender: 'male', age: 25, height: 175, weight: 70, pull: 0, dip: 0, push: 10, squatMax: 20, plank: 30, hsHold: 0, hspu: 0, mu: 0, days: 4, injuries: {}, injOpen: false };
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
      assessedAt: new Date().toISOString()
    });
    state.profile = prof;
    state.plan = P.generate(prof);
    if (!state.onboardedAt) state.onboardedAt = todayKey();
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
      chip.hidden = !timer.active;
      if (timer.active) document.getElementById('timerChipNum').textContent = fmtTime(timer.remainingMs);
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
  function exCardHTML(item, ex, idx, counts, interactive, isDone) {
    var done = (counts[item.id] || 0) >= item.sets;
    var warm = ex.category === 'warmup';
    var swapped = item.swappedFrom ? BY[item.swappedFrom] : null;
    var swapZones = (item.swapZones && item.swapZones.length) ? P.zoneListFa(item.swapZones) : '';
    var mildZones = (item.mildZones && item.mildZones.length) ? P.zoneListFa(item.mildZones) : '';
    var presc = P.fmtPrescription(item);
    return '<div class="ex-card' + (done ? ' is-done' : '') + '" data-excard="' + item.id + '">' +
      '<div class="ex-top">' +
        '<button class="ex-thumb" data-anim="' + item.id + '" aria-label="نمایش انیمیشن ' + esc(ex.fa) + '">' + Anim.thumbHTML(ex) + '</button>' +
        '<div class="ex-body">' +
          '<button class="ex-title-btn" data-anim="' + item.id + '">' +
            '<div class="ex-name"><span class="ex-idx">' + fa(idx + 1) + '</span><span>' + esc(ex.fa) + '</span>' + (swapped ? '<span class="badge-safe">جایگزین ایمن</span>' : '') + (mildZones ? '<span class="badge-caution">احتیاط</span>' : '') + '</div>' +
            '<div class="ex-en" dir="ltr" lang="en">' + esc(ex.en) + '</div>' +
          '</button>' +
          '<div class="ex-meta">' +
            '<span class="mini-chip teal">' + presc + '</span>' +
            '<span class="mini-chip">استراحت ' + fa(item.rest) + ' ثانیه</span>' +
            (warm ? '' : '<span class="mini-chip">' + esc(ex.equipment_fa) + '</span>') +
          '</div>' +
          (swapped ? '<div class="swap-note">جایگزین ایمن' + (swapZones ? ' ' + esc(swapZones) : '') + ' به‌جای «' + esc(swapped.fa) + '» — <span dir="ltr">' + esc(swapped.en) + '</span></div>' : '') +
          (mildZones ? '<div class="mild-note">احتیاط ' + esc(mildZones) + ': ست‌ها سبک‌تر شد؛ فقط بدون درد انجام بده</div>' : '') +
        '</div>' +
      '</div>' +
      '<div class="ex-sets" role="group" aria-label="ست‌های ' + esc(ex.fa) + '">' + setPillsHTML(item, counts[item.id], interactive) + '</div>' +
      '</div>';
  }

  function renderToday() {
    var el = document.getElementById('view-today');
    if (!state.profile || !state.plan) { el.innerHTML = emptyIntroHTML(); return; }
    var today = todayKey(), todayW = faDow(today);
    if (ui.selectedDay === null || ui.selectedDay === undefined) ui.selectedDay = todayW;
    var selW = ui.selectedDay, isToday = selW === todayW;
    var selKey = isToday ? today : addDays(today, selW - todayW);
    var day = state.plan.days[selW];
    var log = state.logs[isToday ? today : selKey] || { counts: {} };
    var counts = log.counts || {};
    var doneSets = 0;
    day.items.forEach(function (it) { doneSets += Math.min(it.sets, counts[it.id] || 0); });
    var isDone = !!(state.logs[selKey] && state.logs[selKey].done);
    var a = P.assess(state.profile);
    var streak = computeStreak();

    // day strip
    var strip = '<div class="day-strip">' + WD_SHORT.map(function (s, i) {
      var d = state.plan.days[i];
      var dk = addDays(today, i - todayW);
      var dDone = !!(state.logs[dk] && state.logs[dk].done);
      return '<button class="day-pill' + (d.type === 'recovery' ? ' recovery' : '') + (i === todayW ? ' today' : '') + (i === selW ? ' active' : '') + (dDone ? ' done' : '') + '" data-day="' + i + '" aria-label="' + WD_FA[i] + '"><span>' + s + '</span><i class="dp-dot"></i></button>';
    }).join('') + '</div>';

    // greeting
    var name = userName();
    var greet = '<div class="greet-row"><div><div class="greet-fa">سلام ' + esc(name || 'قهرمان') + ' 👋</div><div class="greet-sub">' +
      (isToday ? 'امروز ' + WD_FA[todayW] : 'پیش‌نمایش ' + WD_FA[selW]) + ' | ' + esc(careSummaryText()) + '</div></div>' +
      '<span class="mini-chip teal">سطح ' + fa(a.tier) + ' — ' + a.tierInfo.shortFa + '</span></div>';

    var pct = day.totalSets ? Math.round(doneSets / day.totalSets * 100) : 0;
    var chips = '<div class="hero-chips">' +
      '<span class="mini-chip ' + (day.type === 'workout' ? 'teal' : 'amber') + '">' + (day.type === 'workout' ? 'روز تمرین' : 'ریکاوری فعال') + '</span>' +
      '<span class="mini-chip">≈ ' + fa(day.durationMin) + ' دقیقه</span>' +
      '<span class="mini-chip">' + fa(day.items.length) + ' حرکت</span>' +
      '<span class="mini-chip">' + fa(day.totalSets) + ' ست</span>' +
      '</div>';
    var hero = '<div class="hero' + (day.type === 'recovery' ? ' recovery' : '') + '">' +
      '<div class="hero-top">' + chips + '</div>' +
      '<h2 class="hero-title">' + esc(day.titleFa) + '</h2>' +
      '<div class="hero-en" dir="ltr" lang="en">' + esc(day.titleEn) + '</div>' +
      (day.type === 'recovery' ? '<div class="note-line">روز بین تمرین‌هاست؛ این جلسهٔ سبک را انجام بده یا استراحت کن — استریک نمی‌شکنه.</div>' : '') +
      '<div class="hero-progress"><div class="progress"><i style="width:' + pct + '%"></i></div>' +
      '<div class="hero-progress-label"><span>' + (isToday ? 'پیشرفت امروز' : 'ست‌های ثبت‌شدهٔ این روز') + '</span><span><b>' + fa(doneSets) + '</b> از ' + fa(day.totalSets) + ' ست</span></div></div>' +
      (isDone ? '<div class="done-banner"><span class="db-ico">✓</span><div>' + (isToday ? 'تمرین امروز کامل شد! استریک فعلی: ' + fa(streak.current) + ' روز 🔥' : 'این روز کامل ثبت شده ✓') + '</div></div>' : '') +
      (isToday
        ? (isDone
          ? '<div class="hero-actions"><button class="btn btn-soft" data-action="open-timer">' + ICON.timer + ' تایمر استراحت</button></div>'
          : '<div class="hero-actions"><button class="btn btn-primary" data-action="hero-start">' + ICON.play + ' شروع تمرین</button><button class="btn btn-soft icon-only" data-action="open-timer" aria-label="تایمر استراحت">' + ICON.timer + '</button></div>')
        : '') +
      '</div>';
    var preview = isToday ? '' : '<div class="preview-note"><span>فقط تمرین امروز قابل تیک زدن است</span><button data-day="' + todayW + '">برگشت به امروز</button></div>';

    // cards
    var cards = '';
    var hadWarm = false, hadMain = false;
    var warmCount = day.items.filter(function (it) { return BY[it.id].category === 'warmup'; }).length;
    var mainCount = day.items.length - warmCount;
    day.items.forEach(function (item, idx) {
      var ex = BY[item.id];
      var warm = ex.category === 'warmup';
      if (warm && !hadWarm) { if (warmCount) cards += secHead('گرم‌کردن', 'Warm-up', warmCount); hadWarm = true; }
      if (!warm && !hadMain) { cards += secHead(day.type === 'recovery' ? 'ریکاوری فعال' : 'تمرین اصلی', day.type === 'recovery' ? 'Active Recovery' : 'Main Workout', mainCount); hadMain = true; }
      cards += exCardHTML(item, ex, idx, counts, isToday, isDone);
    });

    el.innerHTML = strip + greet + preview + hero + cards;
  }

  function handleSet(exId, idx) {
    if (!state.profile) return;
    var today = todayKey(), todayW = faDow(today);
    if (ui.selectedDay !== todayW) return;
    var day = state.plan.days[todayW];
    var item = null;
    for (var i = 0; i < day.items.length; i++) if (day.items[i].id === exId) item = day.items[i];
    if (!item) return;
    var lg = state.logs[today] || (state.logs[today] = { counts: {} });
    if (!lg.counts) lg.counts = {};
    var cur = lg.counts[exId] || 0;
    if (idx < cur) {
      lg.counts[exId] = idx;
      if (lg.done) { lg.done = false; lg.type = null; lg.doneAt = null; }
      haptic('select');
      saveState(); renderToday(); updateHeaderChips();
      return;
    }
    if (idx !== cur || cur >= item.sets) return;
    lg.counts[exId] = cur + 1;
    haptic('light');
    ensureAudio();
    var allDone = day.items.every(function (it) { return (lg.counts[it.id] || 0) >= it.sets; });
    if (allDone) {
      lg.done = true; lg.type = day.type; lg.doneAt = Date.now(); lg.totalSets = day.totalSets;
      saveState();
      haptic('success');
      renderToday(); updateHeaderChips(); syncBackButton();
      toast('🔥 تمرین امروز کامل شد! استریک: ' + fa(computeStreak().current) + ' روز', 'success');
      return;
    }
    if (cur + 1 === item.sets) { haptic('success'); toast('«' + BY[exId].fa + '» کامل شد ✓', 'success'); }
    saveState();
    renderToday(); updateHeaderChips();
    if (state.settings.autoRest) {
      var next = nextUp(day, lg, exId);
      startTimer(item.rest, next);
    }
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

  /* -------------------------------- PLAN tab -------------------------------- */
  function renderPlan() {
    var el = document.getElementById('view-plan');
    if (!state.profile || !state.plan) { el.innerHTML = emptyIntroHTML(); return; }
    var p = state.profile, a = P.assess(p), plan = state.plan;
    var tiers = P.exercisesByTier();
    var html = '';

    html += '<div class="level-card"><div class="lc-top"><div class="lc-tier"><span class="tier-num">' + fa(a.tier) + '</span>' +
      '<div><div class="lc-fa">' + a.tierInfo.fa + '</div><div class="lc-en" dir="ltr">' + a.tierInfo.en + '</div></div></div>' +
      '<div class="lc-score"><b>' + fa(Math.round(a.score)) + '</b><span>امتیاز از ۱۰۰</span></div></div>' +
      '<div class="progress"><i style="width:' + Math.round(a.score) + '%"></i></div>' +
      '<div class="lc-hint">' + esc(a.nextHintFa) + '</div>' +
      '<div class="lc-actions"><button class="btn btn-soft btn-sm" data-action="reassess">بازارزیابی رکوردها</button><button class="btn btn-soft btn-sm" data-action="goto-today">رفتن به امروز</button><button class="btn btn-soft btn-sm" data-action="goto-care">مراقبت و جایگزین‌ها</button></div></div>';

    html += '<div class="imbalance-card' + (a.imbalance.type === 'balanced' ? '' : ' warn') + '"><span class="ic">' + (a.imbalance.type === 'balanced' ? '⚖️' : '🎯') + '</span>' +
      '<div><b>' + esc(a.imbalance.titleFa) + '</b>' + esc(a.imbalance.tipFa) + '</div></div>';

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
          '<span class="di-main"><span class="di-fa">' + esc(ex.fa) + '</span><span class="di-en" dir="ltr" lang="en">' + esc(ex.en) + '</span></span>' +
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
    el.innerHTML = html;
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
      creditsCardHTML();
  }
  function changePr(key, delta) {
    var p = state.profile; if (!p) return;
    var m = PR_BY_KEY[key]; if (!m) return;
    p[key] = clamp((+p[key] || 0) + delta * m.step, m.min, m.max);
    p.assessedAt = new Date().toISOString();
    state.plan = P.generate(p);
    saveState();
    haptic('select');
    renderRecords(); updateHeaderChips();
    toast('برنامه با رکورد جدید به‌روز شد', 'success');
  }
  function changeGender(g) {
    var p = state.profile; if (!p) return;
    p.gender = g === 'female' ? 'female' : 'male';
    p.assessedAt = new Date().toISOString();
    state.plan = P.generate(p);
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

    el.innerHTML = hero + status + heatCard + bars + stats + freezeCard;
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
              '<span class="sr-zone">' + esc(P.zoneListFa(s.zones)) + '</span>' +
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
    state.plan = P.generate(state.profile);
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

  /* ------------------------------- timer modal ------------------------------ */
  function timerModalHTML() {
    var rem = Math.max(0, timer.remainingMs);
    var pct = timer.totalMs ? clamp(rem / timer.totalMs, 0, 1) : 0;
    var presets = [30, 60, 90, 120, 180];
    return '<div class="grabber"></div>' +
      '<div class="sheet-head"><div class="sheet-head-title"><span class="mini-chip amber">تایمر استراحت</span><span class="mini-chip" dir="ltr">REST TIMER</span></div>' +
      '<button class="icon-btn" data-close aria-label="بستن">' + ICON.close + '</button></div>' +
      '<div class="timer-modal">' +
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
  function openTimerModal() {
    if (!timer.active) {
      timer.preset = timer.preset || 60;
      startTimer(timer.preset, timer.next);
    }
    openSheet(timerModalHTML(), 'timer');
    updateTimerLiveUI();
  }
  function rebuildTimerModal() {
    if (!ui.sheet || ui.sheet.type !== 'timer') return;
    var root = document.getElementById('sheetRoot');
    var sheet = root.querySelector('.sheet');
    var keep = sheet ? sheet.scrollTop : 0;
    root.innerHTML = '<div class="sheet-backdrop" data-backdrop="1"><div class="sheet" role="dialog" aria-modal="true">' + timerModalHTML() + '</div></div>';
    var s2 = root.querySelector('.sheet'); if (s2) s2.scrollTop = keep;
  }

  /* ------------------------------- view switching --------------------------- */
  function switchTab(tab) {
    ui.tab = tab;
    if (tab === 'today') ui.selectedDay = faDow(todayKey());
    ui.resetConfirm = false;
    renderAll();
    try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch (e) {}
  }
  function renderAll() {
    if (state.profile && !state.plan) state.plan = P.generate(state.profile);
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
    syncBackButton();
  }

  /* -------------------------------- event wiring ---------------------------- */
  function onDocumentClick(ev) {
    ensureAudio();
    var t = ev.target && ev.target.closest ? ev.target.closest('button, [data-anim], [data-day], [data-plan-day], [data-tier], [data-backdrop], [data-care-toggle]') : null;
    if (!t) return;

    // backdrop click closes the sheet
    if (t.hasAttribute('data-backdrop') && ev.target === t) { closeSheet(); return; }

    // nav tabs
    if (t.matches('.nav-btn[data-tab]')) { switchTab(t.getAttribute('data-tab')); return; }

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
      handleSet(t.getAttribute('data-ex'), +t.getAttribute('data-set'));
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
      else if (actn === 'hero-start') heroStart();
      else if (actn === 'reset-show') { ui.resetConfirm = true; renderRecords(); }
      else if (actn === 'reset-no') { ui.resetConfirm = false; renderRecords(); }
      else if (actn === 'reset-yes') {
        try { localStorage.removeItem(KEY); } catch (e) {}
        tgTry(function () { var T = getTG(); if (cloudOk(T)) T.CloudStorage.removeItem(KEY, function () {}); });
        state = defaultState();
        ui.resetConfirm = false;
        ui.selectedDay = null;
        closeSheet();
        renderAll();
        openOnboarding(false);
        toast('داده‌ها پاک شد؛ بیا از اول شروع کنیم', 'warn');
      }
      else if (actn === 'use-freeze') useFreeze(t.getAttribute('data-daykey'));
      return;
    }
  }

  function onDocumentInput(ev) {
    var el = ev.target;
    if (!el || !el.classList) return;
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
    setInterval(timerTick, 200);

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
    computeStreak: computeStreak
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
