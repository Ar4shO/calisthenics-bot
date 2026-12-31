/* ==========================================================================
   features.js — v1.3 pure logic for the Calisthenics Telegram Mini App
   - PR detection & previous-session lookup
   - End-of-session feedback category mapping
   - 4 interactive skill progression trees
   - Inline SVG progress charts (weekly volume + per-exercise trend)
   - JSON backup / CSV (UTF-8 BOM) export + backup validation
   - 1080x1350 Persian RTL share card rendered on <canvas> with local Vazirmatn
   No external dependencies, no fake data: every number comes from state.
   ========================================================================== */
(function () {
  'use strict';

  var BY = window.CAL_EX_BY_ID;
  var EX = window.CAL_EXERCISES;
  var P = window.CalProgram;

  /* -------------------------------- utilities ------------------------------- */
  function toFa(v) { return String(v === undefined || v === null ? '' : v).replace(/[0-9]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[+d]; }); }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function dateKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayKey() { return dateKey(new Date()); }
  function parseKey(k) { var a = String(k).split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function addDays(k, n) { var d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); }
  function faDow(k) { return (parseKey(k).getDay() + 1) % 7; } // 0 = شنبه ... 6 = جمعه
  function isoWeekKey(k) {
    var d = parseKey(k);
    var t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var dayNum = (t.getDay() + 6) % 7;
    t.setDate(t.getDate() - dayNum + 3);
    var firstThu = new Date(t.getFullYear(), 0, 4);
    var fday = (firstThu.getDay() + 6) % 7;
    firstThu.setDate(firstThu.getDate() - fday + 3);
    var week = 1 + Math.round((t - firstThu) / (7 * 86400000));
    return t.getFullYear() + '-W' + pad2(week);
  }
  function jalaliParts(k) {
    try {
      var d = parseKey(k);
      var parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).formatToParts(d);
      var o = {};
      parts.forEach(function (p) { if (p.type && p.type !== 'literal') o[p.type] = p.value; });
      return o;
    } catch (e) { return null; }
  }
  /* Always weekday, day, month, year — e.g. «پنجشنبه ۱۰ دی ۱۴۰۵» (never the scrambled Intl order). */
  function jalaliDate(k) {
    var p = jalaliParts(k);
    if (p && p.weekday && p.day && p.month && p.year) {
      return String(p.weekday).replace(/[،,]/g, '').trim() + ' ' + String(p.day).trim() + ' ' + String(p.month).trim() + ' ' + String(p.year).trim();
    }
    try {
      var d = parseKey(k);
      return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(d);
    } catch (e) { return k; }
  }
  function shortJalali(k) {
    try {
      var d = parseKey(k);
      var f = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { month: 'numeric', day: 'numeric' }).format(d);
      return f;
    } catch (e) { return k; }
  }
  function fmtClock(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return toFa(m + ':' + (s < 10 ? '0' : '') + s);
  }

  /* ------------------------------ set formatting ---------------------------- */
  var BAND_FA = { light: 'سبک', medium: 'متوسط', heavy: 'سنگین' };
  var LOAD_FA = { bw: 'وزن بدن', kg: 'وزنه اضافه', band: 'کش کمکی' };
  var TYPE_FA = { warm: 'گرم‌کردن', main: 'اصلی', fail: 'ناتوانی' };
  function bandFa(b) { return BAND_FA[b] || BAND_FA.medium; }
  function loadFa(s) {
    if (!s) return LOAD_FA.bw;
    if (s.load === 'kg') return 'وزنه اضافه ' + toFa(s.kg || 0) + ' کیلوگرم';
    if (s.load === 'band') return 'کش کمکی ' + bandFa(s.band);
    return LOAD_FA.bw;
  }
  function valueText(ex, v) {
    if (v === null || v === undefined || isNaN(+v)) return '—';
    return toFa(Math.round(+v)) + (ex && ex.is_hold ? ' ثانیه' : ' تکرار');
  }
  function fmtSetFa(ex, set) {
    if (!set) return '—';
    var out = valueText(ex, set.v);
    if (set.load === 'kg' && set.kg) out += ' | ' + toFa(set.kg) + ' کیلوگرم اضافه';
    else if (set.load === 'band') out += ' | کش ' + bandFa(set.band);
    return out;
  }
  function loadKey(set) {
    if (!set) return 'bw';
    if (set.load === 'kg') return 'kg:' + Math.max(0, Math.round(+set.kg || 0));
    if (set.load === 'band') return 'band:' + (set.band || 'medium');
    return 'bw';
  }

  /* ------------------------- profile baseline records ----------------------- */
  var PROFILE_BASE = {
    pullup: 'pull', dip: 'dip', pushup: 'push', squat: 'squatMax', plank: 'plank',
    handstand: 'hsHold', hspu: 'hspu', muscleup: 'mu'
  };
  /* Copies real assessment values and logged history into state.records (only when better).
     Never creates records out of thin air: legacy (value-unknown) rows are ignored. */
  function seedRecords(state) {
    if (!state || !state.profile) return;
    state.records = state.records || {};
    function put(exId, key, v, kg, at) {
      var rec = state.records[exId] || (state.records[exId] = {});
      var cur = rec[key];
      if (!cur) { rec[key] = { v: v, kg: kg || 0, at: at || null, baseline: true }; return; }
      if ((kg || 0) > (+cur.kg || 0) || ((kg || 0) === (+cur.kg || 0) && v > (+cur.v || 0))) {
        cur.v = (kg || 0) === (+cur.kg || 0) ? Math.max(v, +cur.v || 0) : v;
        cur.kg = kg || 0;
        cur.at = at || cur.at || null;
      }
    }
    Object.keys(PROFILE_BASE).forEach(function (exId) {
      var pv = +state.profile[PROFILE_BASE[exId]] || 0;
      if (pv > 0) put(exId, 'bw', pv, 0, state.profile.assessedAt || state.onboardedAt || null);
    });
    var logs = state.logs || {};
    Object.keys(logs).forEach(function (dk) {
      var lg = logs[dk]; if (!lg || !lg.sets) return;
      Object.keys(lg.sets).forEach(function (exId) {
        (lg.sets[exId] || []).forEach(function (s) {
          if (!s || s.legacy || s.v === null || s.v === undefined || isNaN(+s.v) || s.type === 'warm') return;
          var v = Math.round(+s.v); if (v <= 0) return;
          put(exId, loadKey(s), v, s.load === 'kg' ? Math.max(0, Math.round(+s.kg || 0)) : 0, s.at || null);
        });
      });
    });
  }

  /* --------------------------- live PR detection ---------------------------- */
  /* Mutates state.records. Returns { isPR, text, exId, loadKey, prev }. */
  function checkPR(state, exId, set) {
    var ex = BY[exId];
    if (!ex || !set) return { isPR: false };
    if (set.type === 'warm' || ex.category === 'warmup') return { isPR: false };
    if (set.v === null || set.v === undefined || isNaN(+set.v)) return { isPR: false };
    var v = Math.round(+set.v);
    if (v <= 0) return { isPR: false };
    state.records = state.records || {};
    var exRec = state.records[exId] || (state.records[exId] = {});
    var key = loadKey(set);
    var cur = exRec[key] || null;
    var prevTxt = cur && cur.v ? valueText(ex, cur.v) + (key.indexOf('kg:') === 0 && cur.kg ? ' با ' + toFa(cur.kg) + ' کیلو' : '') : '—';
    var isPR = false, stored = null;
    if (set.load === 'kg') {
      var kg = Math.max(0, Math.round(+set.kg || 0));
      if (!cur) {
        isPR = kg > 0; // first weighted record for this exact weight
        stored = { v: v, kg: kg, at: set.at || Date.now() };
      } else if (kg > (+cur.kg || 0) || (kg === (+cur.kg || 0) && v > (+cur.v || 0))) {
        isPR = true;
        stored = { v: (kg === (+cur.kg || 0)) ? Math.max(v, +cur.v || 0) : v, kg: kg, at: set.at || Date.now() };
      }
    } else {
      if (!cur || v > (+cur.v || 0)) {
        isPR = true;
        stored = { v: v, kg: 0, at: set.at || Date.now() };
      }
    }
    if (!isPR) return { isPR: false };
    stored.baseline = false;
    exRec[key] = stored;
    var text = ex.fa + ': ' + fmtSetFa(ex, set) + (cur && cur.v ? ' | قبلی: ' + prevTxt : '');
    return { isPR: true, exId: exId, loadKey: key, text: text, prev: cur };
  }

  /* ------------------------- previous session lookup ------------------------ */
  /* Returns the matching (or best) set from the latest earlier session that logged exId. */
  function prevSet(state, exId, beforeDayKey, idx) {
    var keys = Object.keys(state.logs || {});
    var earlier = [];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k >= beforeDayKey) continue;
      var lg = state.logs[k];
      if (!lg || !lg.sets || !Array.isArray(lg.sets[exId])) continue;
      earlier.push(k);
    }
    earlier.sort();
    for (var e = earlier.length - 1; e >= 0; e--) {
      var arr = (state.logs[earlier[e]].sets[exId] || []).filter(function (s) {
        return s && s.v !== null && s.v !== undefined && !s.legacy && !isNaN(+s.v);
      });
      if (!arr.length) continue;
      var pick = (idx !== undefined && idx >= 0 && idx < arr.length) ? arr[idx] : arr[0];
      var best = arr.reduce(function (a, b) { return (+b.v > +a.v) ? b : a; }, arr[0]);
      return { date: earlier[e], set: pick, best: best, idx: idx < arr.length ? idx : null };
    }
    return null;
  }
  function prevLabel(state, exId, beforeDayKey, idx) {
    var ex = BY[exId];
    var pr = prevSet(state, exId, beforeDayKey, idx);
    if (!pr) return '—';
    var s = pr.set;
    var out = fmtSetFa(ex, s);
    if (s.type === 'fail') out = 'ناتوانی | ' + out;
    return out;
  }

  /* --------------------------- session categories --------------------------- */
  function categoriesOfIds(ids) {
    var set = {};
    (ids || []).forEach(function (id) {
      var ex = BY[id]; if (!ex) return;
      var c = P.categoryKey(ex);
      if (c) set[c] = true;
    });
    return Object.keys(set);
  }
  function categoriesOfDay(day) {
    if (!day || !day.items) return [];
    return categoriesOfIds(day.items.filter(function (it) { return BY[it.id] && BY[it.id].category !== 'warmup'; }).map(function (it) { return it.id; }));
  }

  /* ------------------------ skill progression trees ------------------------- */
  var PROFILE_METRIC = PROFILE_BASE;
  /* best bodyweight-only metric for an exercise: max of profile baseline, bw records and logged bw sets */
  function bestBw(state, exId) {
    var best = 0, src = '';
    if (state.profile && PROFILE_METRIC[exId]) {
      var pv = +state.profile[PROFILE_METRIC[exId]] || 0;
      if (pv > best) { best = pv; src = 'baseline'; }
    }
    if (state.records && state.records[exId] && state.records[exId].bw) {
      var rv = +state.records[exId].bw.v || 0;
      if (rv > best) { best = rv; src = 'pr'; }
    }
    var logs = state.logs || {};
    Object.keys(logs).forEach(function (dk) {
      var lg = logs[dk]; if (!lg || !lg.sets || !Array.isArray(lg.sets[exId])) return;
      lg.sets[exId].forEach(function (s) {
        if (!s || s.legacy || s.v === null || s.v === undefined) return;
        if (s.type === 'warm') return;
        if (s.load !== 'bw') return; // weighted / band-assisted reps do not unlock bodyweight skill gates
        var v = +s.v || 0;
        if (v > best) { best = v; src = 'log'; }
      });
    });
    return { v: best, src: src };
  }

  var SKILL_TREES = [
    {
      id: 'muscleup', fa: 'ماسل‌آپ', en: 'Muscle-up', desc: 'از بارفیکس کامل تا ماسل‌آپ تمیز روی میله',
      nodes: [
        { exId: 'pullup', target: 8, unit: 'تکرار', titleFa: 'بارفیکس کامل — ۸ تکرار تمیز' },
        { exId: 'explosive_pullup', target: 3, unit: 'تکرار', titleFa: 'بارفیکس انفجاری — ۳ تکرار' },
        { exId: 'muscleup', target: 1, unit: 'تکرار', titleFa: 'ماسل‌آپ — ۱ تکرار' },
        { exId: 'muscleup', target: 3, unit: 'تکرار', titleFa: 'ماسل‌آپ — ۳ تکرار پشت‌سرهم' }
      ]
    },
    {
      id: 'frontlever', fa: 'تیغهٔ جلو', en: 'Front Lever', desc: 'از آویزان کامل تا فرانت لور جمع و کامل',
      nodes: [
        { exId: 'dead_hang', target: 20, unit: 'ثانیه', titleFa: 'آویزان کامل — ۲۰ ثانیه' },
        { exId: 'scap_pullup', target: 8, unit: 'تکرار', titleFa: 'بارفیکس کتفی — ۸ تکرار' },
        { exId: 'tuck_front_lever', target: 10, unit: 'ثانیه', titleFa: 'فرانت لور جمع — ۱۰ ثانیه' },
        { exId: 'tuck_front_lever', target: 30, unit: 'ثانیه', titleFa: 'فرانت لور جمع — ۳۰ ثانیه (پلهٔ آخر به‌سوی کامل)' }
      ]
    },
    {
      id: 'planche', fa: 'پلانچ', en: 'Planche', desc: 'از لین پلانچ تا پلانچ کامل روی دست‌ها',
      nodes: [
        { exId: 'planche_lean', target: 15, unit: 'ثانیه', titleFa: 'لین پلانچ — ۱۵ ثانیه' },
        { exId: 'pseudo_planche', target: 8, unit: 'تکرار', titleFa: 'شنا سوئدی پلانچ — ۸ تکرار' },
        { exId: 'planche_lean', target: 30, unit: 'ثانیه', titleFa: 'لین پلانچ — ۳۰ ثانیه' },
        { exId: 'planche_lean', target: 45, unit: 'ثانیه', titleFa: 'لین پلانچ — ۴۵ ثانیه (آمادگی پلانچ کامل)' }
      ]
    },
    {
      id: 'hspu', fa: 'هندستند پوش‌آپ', en: 'Handstand Push-up', desc: 'از پایک پوش‌آپ تا شنا روی دست کامل',
      nodes: [
        { exId: 'pike_pushup', target: 10, unit: 'تکرار', titleFa: 'پایک پوش‌آپ — ۱۰ تکرار' },
        { exId: 'handstand', target: 30, unit: 'ثانیه', titleFa: 'هندستند روی دیوار — ۳۰ ثانیه' },
        { exId: 'hspu', target: 1, unit: 'تکرار', titleFa: 'شنا سوئدی روی دست — ۱ تکرار' },
        { exId: 'hspu', target: 5, unit: 'تکرار', titleFa: 'شنا سوئدی روی دست — ۵ تکرار' }
      ]
    }
  ];

  function skillProgress(state) {
    return SKILL_TREES.map(function (tree) {
      var firstOpen = -1;
      var nodes = tree.nodes.map(function (n, i) {
        var b = bestBw(state, n.exId);
        var done = b.v >= n.target;
        var status;
        if (done) status = 'done';
        else if (firstOpen === -1) { status = 'current'; firstOpen = i; }
        else status = 'locked';
        return { exId: n.exId, target: n.target, unit: n.unit, titleFa: n.titleFa, best: b.v, done: done, status: status };
      });
      if (firstOpen === -1) firstOpen = nodes.length - 1;
      var doneCount = nodes.filter(function (n) { return n.done; }).length;
      return { id: tree.id, fa: tree.fa, en: tree.en, desc: tree.desc, nodes: nodes, doneCount: doneCount, currentIndex: firstOpen };
    });
  }

  /* ------------------------------- charts (SVG) ------------------------------ */
  function sumCounts(lg) {
    var n = 0, c = (lg && lg.counts) || {};
    Object.keys(c).forEach(function (id) { n += (+c[id] || 0); });
    return n;
  }
  function weeklyVolumeData(state) {
    var today = todayKey();
    var map = {};
    Object.keys(state.logs || {}).forEach(function (k) {
      var lg = state.logs[k]; if (!lg) return;
      var wk = isoWeekKey(k);
      map[wk] = (map[wk] || 0) + sumCounts(lg);
    });
    var out = [];
    for (var i = 7; i >= 0; i--) {
      var sample = addDays(today, -7 * i);
      var wk = isoWeekKey(sample);
      out.push({ week: wk, label: shortJalali(sample), sets: map[wk] || 0, now: i === 0 });
    }
    return out;
  }
  function weeklyVolumeChartHTML(state) {
    var data = weeklyVolumeData(state);
    var total = data.reduce(function (a, b) { return a + b.sets; }, 0);
    if (total === 0) {
      return '<div class="chart-empty">هنوز ستی ثبت نشده؛ با کامل کردن اولین جلسه، نمودار حجم تمرین هفتگی اینجا شکل می‌گیرد.</div>';
    }
    var W = 330, H = 176, baseY = 128, topY = 16, padR = 10, padL = 8;
    var plotW = W - padL - padR, slot = plotW / data.length, bw = Math.min(24, slot - 10);
    var max = Math.max.apply(null, data.map(function (d) { return d.sets; }).concat([1]));
    var bars = '', labels = '', values = '';
    data.forEach(function (d, i) {
      // RTL: oldest week on the right, current week on the left
      var x = padL + (data.length - 1 - i) * slot + (slot - bw) / 2;
      var h = d.sets > 0 ? Math.max(4, Math.round((d.sets / max) * (baseY - topY))) : 2;
      var y = baseY - h;
      var fill = d.now ? 'url(#calRing)' : '#2A3D52';
      bars += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h + '" rx="6" fill="' + fill + '"/>';
      values += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 5).toFixed(1) + '" text-anchor="middle" class="chart-val">' + toFa(d.sets) + '</text>';
      labels += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (baseY + 18) + '" text-anchor="middle" class="chart-lab">' + esc(d.label) + '</text>';
    });
    return '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="نمودار حجم تمرین هفتگی در ۸ هفتهٔ اخیر">' +
      '<line x1="' + padL + '" y1="' + baseY + '" x2="' + (W - padR) + '" y2="' + baseY + '" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>' +
      bars + values + labels + '</svg>' +
      '<div class="chart-foot"><span>مجموع ۸ هفته: <b>' + toFa(total) + '</b> ست</span><span>هفتهٔ جاری با رنگ زمردی</span></div>';
  }

  function exerciseSessions(state, exId) {
    var out = [];
    var keys = Object.keys(state.logs || {}).sort();
    keys.forEach(function (k) {
      var lg = state.logs[k]; if (!lg || !lg.sets || !Array.isArray(lg.sets[exId])) return;
      var vals = lg.sets[exId].filter(function (s) { return s && !s.legacy && s.v !== null && s.v !== undefined && !isNaN(+s.v) && s.type !== 'warm'; });
      if (!vals.length) return;
      var bestSet = vals.reduce(function (a, b) { return (+b.v > +a.v) ? b : a; }, vals[0]);
      out.push({ date: k, v: +bestSet.v, kg: bestSet.load === 'kg' ? +bestSet.kg || 0 : 0 });
    });
    return out;
  }
  function trendOptions(state) {
    var counts = {};
    Object.keys(state.logs || {}).forEach(function (k) {
      var lg = state.logs[k]; if (!lg || !lg.sets) return;
      Object.keys(lg.sets).forEach(function (id) {
        if (!BY[id] || !Array.isArray(lg.sets[id])) return;
        var has = lg.sets[id].some(function (s) { return s && !s.legacy && s.v !== null && s.v !== undefined && !isNaN(+s.v) && s.type !== 'warm'; });
        if (has) counts[id] = (counts[id] || 0) + 1;
      });
    });
    return Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
  }
  function exerciseTrendChartHTML(state, exId) {
    var ex = BY[exId];
    if (!ex) return '<div class="chart-empty">یک حرکت را انتخاب کن تا روند بهترین ست هر جلسه‌ات را ببینی.</div>';
    var all = exerciseSessions(state, exId);
    if (all.length < 2) {
      return '<div class="chart-empty">برای نمودار روند «' + esc(ex.fa) + '» حداقل ۲ جلسهٔ ثبت‌شده لازم است (فعلاً ' + toFa(all.length) + ' جلسه). داده‌ای جعل نمی‌کنیم؛ بعد از جلسهٔ بعدی نمودار اینجا ساخته می‌شود.</div>';
    }
    var pts = all.slice(-10);
    var W = 330, H = 186, padR = 34, padL = 12, topY = 18, baseY = 146;
    var plotW = W - padL - padR;
    var max = Math.max.apply(null, pts.map(function (p) { return p.v; }).concat([1]));
    var min = Math.min.apply(null, pts.map(function (p) { return p.v; }));
    var span = Math.max(1, max - min);
    var stepX = pts.length > 1 ? plotW / (pts.length - 1) : 0;
    var coords = pts.map(function (p, i) {
      var x = padL + i * stepX;
      var y = baseY - ((p.v - min) / span) * (baseY - topY - 10) - 5;
      return { x: x, y: y, p: p };
    });
    var poly = coords.map(function (c) { return c.x.toFixed(1) + ',' + c.y.toFixed(1); }).join(' ');
    var dots = '', labs = '';
    coords.forEach(function (c, i) {
      var isLast = i === coords.length - 1;
      dots += '<circle cx="' + c.x.toFixed(1) + '" cy="' + c.y.toFixed(1) + '" r="' + (isLast ? 5.5 : 4) + '" fill="' + (isLast ? '#19E28B' : '#0F1820') + '" stroke="#19E28B" stroke-width="2"/>';
      dots += '<text x="' + c.x.toFixed(1) + '" y="' + (c.y - 10).toFixed(1) + '" text-anchor="middle" class="chart-val">' + toFa(c.p.v) + '</text>';
      if (i === 0 || i === coords.length - 1 || pts.length <= 5) {
        labs += '<text x="' + c.x.toFixed(1) + '" y="' + (baseY + 20) + '" text-anchor="' + (i === 0 ? 'start' : (isLast ? 'end' : 'middle')) + '" class="chart-lab">' + esc(shortJalali(c.p.date)) + '</text>';
      }
    });
    return '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="نمودار روند حرکت ' + esc(ex.fa) + '">' +
      '<line x1="' + padL + '" y1="' + baseY + '" x2="' + (W - padR) + '" y2="' + baseY + '" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>' +
      '<line x1="' + padL + '" y1="' + topY + '" x2="' + (W - padR) + '" y2="' + topY + '" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3 4"/>' +
      '<polyline points="' + poly + '" fill="none" stroke="url(#calRing)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>' +
      dots + labs + '</svg>' +
      '<div class="chart-foot"><span>' + (ex.is_hold ? 'ثانیه' : 'تکرار') + ' بهترین ست هر جلسه | ' + toFa(pts.length) + ' جلسهٔ آخر</span><span>کمینه ' + toFa(min) + ' | بیشینه ' + toFa(max) + '</span></div>';
  }

  /* --------------------------- backup / CSV export --------------------------- */
  function buildBackup(state) {
    return JSON.stringify({
      app: 'calisthenics-telegram-miniapp',
      exportVersion: 3,
      exportedAt: new Date().toISOString(),
      state: state
    }, null, 2);
  }
  function csvCell(v) {
    var s = String(v === undefined || v === null ? '' : v);
    if (/[",\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function historyCSV(state) {
    var rows = [];
    rows.push(['تاریخ', 'روز هفته', 'حرکت', 'English', 'شماره ست', 'نوع ست', 'مقدار', 'یکا', 'نوع بار', 'وزنه اضافه کیلوگرم', 'کش کمکی', 'RPE', 'ساعت ثبت', 'یادداشت جلسه']);
    var WD = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
    Object.keys(state.logs || {}).sort().forEach(function (dk) {
      var lg = state.logs[dk]; if (!lg || !lg.sets) return;
      Object.keys(lg.sets).forEach(function (exId) {
        var ex = BY[exId]; if (!ex) return;
        (lg.sets[exId] || []).forEach(function (s, i) {
          if (!s) return;
          var at = s.at ? new Date(s.at) : null;
          var timeStr = at ? pad2(at.getHours()) + ':' + pad2(at.getMinutes()) : '';
          rows.push([
            dk, WD[faDow(dk)], ex.fa, ex.en, i + 1,
            TYPE_FA[s.type] || 'اصلی',
            (s.v === null || s.v === undefined) ? '' : s.v,
            ex.is_hold ? 'ثانیه' : 'تکرار',
            LOAD_FA[s.load] || 'وزن بدن',
            s.load === 'kg' ? (s.kg || 0) : '',
            s.load === 'band' ? bandFa(s.band) : '',
            s.rpe || '',
            timeStr,
            s.legacy ? 'ثبت قدیمی نسخهٔ قبل (فقط تعداد ست)' : ''
          ]);
        });
      });
    });
    return '\uFEFF' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
  }
  function validateBackup(obj) {
    if (!obj || typeof obj !== 'object') return { ok: false, error: 'فایل JSON معتبر نیست' };
    var st = (obj.state && typeof obj.state === 'object') ? obj.state : obj;
    if (!st.profile || typeof st.profile !== 'object') return { ok: false, error: 'فایل پشتیبان مشخصات فردی (profile) ندارد' };
    if (!st.logs || typeof st.logs !== 'object') return { ok: false, error: 'فایل پشتیبان تاریخچهٔ تمرین (logs) ندارد' };
    var logDays = Object.keys(st.logs).length;
    var sets = 0;
    Object.keys(st.logs).forEach(function (k) { sets += sumCounts(st.logs[k]); });
    var routines = Array.isArray(st.customRoutines) ? st.customRoutines.length : 0;
    return { ok: true, raw: st, summary: { logDays: logDays, sets: sets, routines: routines, hasPlan: !!st.plan } };
  }

  /* ------------------------------ share card -------------------------------- */
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function fitText(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    var t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1);
    return t + '…';
  }
  function wrapLines(ctx, text, maxWidth, maxLines) {
    var words = String(text).split(/\s+/), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = words[i];
        if (lines.length === maxLines) break;
      } else cur = test;
    }
    if (lines.length < maxLines && cur) lines.push(cur);
    if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
      lines[maxLines - 1] = fitText(ctx, lines[maxLines - 1] + '…', maxWidth);
    }
    return lines;
  }
  function shareStats(state, dayKey, streak) {
    var lg = (state.logs || {})[dayKey] || null;
    var sets = lg ? sumCounts(lg) : 0;
    var sec = null;
    if (lg && lg.startedAt) {
      var end = lg.endedAt || lg.doneAt || null;
      if (end && end >= lg.startedAt) sec = Math.round((end - lg.startedAt) / 1000);
    }
    var day = null;
    if (lg && lg.routineName) day = { titleFa: lg.routineName, titleEn: 'Custom Routine' };
    else if (state.plan && state.plan.days) {
      var planDay = state.plan.days[faDow(dayKey)];
      day = planDay || null;
      // migrated v1.3 logs carry only titleFa — pick the new English day name from the plan when it matches
      if (lg && lg.titleFa && planDay && lg.titleFa === planDay.titleFa && !lg.titleEn) lg.titleEn = planDay.titleEn;
    }
    var a = state.profile ? P.assess(state.profile) : null;
    return {
      dayKey: dayKey,
      dateFa: jalaliDate(dayKey),
      titleFa: (lg && lg.titleFa) || (day ? day.titleFa : 'جلسهٔ تمرین'),
      titleEn: (lg && lg.titleEn) || (day && day.titleEn) || 'Workout',
      sets: sets,
      timeSec: sec,
      prs: (lg && Array.isArray(lg.prs)) ? lg.prs : [],
      streak: streak || 0,
      tier: a ? { n: a.tier, fa: a.tierInfo.fa, en: a.tierInfo.en } : null,
      feedback: lg && lg.feedback ? lg.feedback : null
    };
  }
  var FEEL_FA = { easy: 'خیلی راحت', ok: 'متعادل', hard: 'سنگین بود' };
  function renderShareCard(state, dayKey, opts) {
    opts = opts || {};
    var st = shareStats(state, dayKey, opts.streak);
    var fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    var loads = [];
    try {
      if (document.fonts && document.fonts.load) {
        loads = [
          document.fonts.load('400 34px Vazirmatn'),
          document.fonts.load('700 40px Vazirmatn'),
          document.fonts.load('800 64px Vazirmatn')
        ];
      }
    } catch (e) { loads = []; }
    return fontsReady.then(function () { return Promise.all(loads); }).catch(function () {})
      .then(function () { return drawShareCard(st); });
  }
  function drawShareCard(st) {
    var W = 1080, H = 1350;
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');

    // background
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#080E14');
    bg.addColorStop(0.55, '#0C141B');
    bg.addColorStop(1, '#0A1117');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    var g1 = ctx.createRadialGradient(940, 120, 20, 940, 120, 620);
    g1.addColorStop(0, 'rgba(25,226,139,0.26)');
    g1.addColorStop(1, 'rgba(25,226,139,0)');
    ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
    var g2 = ctx.createRadialGradient(90, 1260, 20, 90, 1260, 560);
    g2.addColorStop(0, 'rgba(25,226,139,0.10)');
    g2.addColorStop(1, 'rgba(25,226,139,0)');
    ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);

    // frame
    roundRect(ctx, 34, 34, W - 68, H - 68, 52);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(25,226,139,0.32)';
    ctx.stroke();

    var RIGHT = W - 92, LEFT = 92;
    ctx.textBaseline = 'alphabetic';
    ctx.direction = 'rtl';

    // brand block (top right)
    var logo = ctx.createLinearGradient(RIGHT - 96, 84, RIGHT, 180);
    logo.addColorStop(0, '#19E28B'); logo.addColorStop(1, '#3EF0A3');
    roundRect(ctx, RIGHT - 96, 84, 96, 96, 26);
    ctx.fillStyle = logo; ctx.fill();
    ctx.strokeStyle = '#04241A'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(RIGHT - 76, 112); ctx.lineTo(RIGHT - 20, 112); ctx.stroke();
    ctx.beginPath(); ctx.arc(RIGHT - 48, 124, 9, 0, Math.PI * 2); ctx.fillStyle = '#04241A'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(RIGHT - 48, 138); ctx.lineTo(RIGHT - 48, 158);
    ctx.moveTo(RIGHT - 48, 144); ctx.lineTo(RIGHT - 72, 120);
    ctx.moveTo(RIGHT - 48, 144); ctx.lineTo(RIGHT - 24, 120);
    ctx.moveTo(RIGHT - 48, 158); ctx.lineTo(RIGHT - 62, 178);
    ctx.moveTo(RIGHT - 48, 158); ctx.lineTo(RIGHT - 34, 178);
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#EEF4FA';
    ctx.font = '800 62px Vazirmatn';
    ctx.fillText('کلیستنیکس', RIGHT - 122, 142);
    ctx.direction = 'ltr';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8D9BAD';
    ctx.font = '700 24px Vazirmatn';
    ctx.fillText('CALISTHENICS', RIGHT - 124, 180);
    ctx.direction = 'rtl';

    // date pill (top left)
    ctx.font = '500 30px Vazirmatn';
    var dateTxt = fitText(ctx, st.dateFa, 430);
    var dw = ctx.measureText(dateTxt).width + 56;
    roundRect(ctx, LEFT, 98, dw, 64, 32);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#B7C4D3';
    ctx.textAlign = 'center';
    ctx.fillText(dateTxt, LEFT + dw / 2, 140);

    // tier badge
    if (st.tier) {
      var tierTxt = st.tier.fa;
      ctx.font = '700 34px Vazirmatn';
      var tw = ctx.measureText(tierTxt).width + 64;
      roundRect(ctx, RIGHT - tw, 246, tw, 72, 36);
      ctx.fillStyle = 'rgba(25,226,139,0.14)'; ctx.fill();
      ctx.strokeStyle = 'rgba(25,226,139,0.5)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#7DF5C2';
      ctx.textAlign = 'right';
      ctx.fillText(tierTxt, RIGHT - 32, 294);
    }

    // workout title
    ctx.fillStyle = '#EEF4FA';
    ctx.font = '800 78px Vazirmatn';
    ctx.textAlign = 'right';
    var titleLines = wrapLines(ctx, st.titleFa, W - 190, 2);
    var ty = 430;
    titleLines.forEach(function (ln) { ctx.fillText(ln, RIGHT, ty); ty += 92; });
    ctx.direction = 'ltr';
    ctx.fillStyle = '#19E28B';
    ctx.font = '700 30px Vazirmatn';
    ctx.fillText(fitText(ctx, st.titleEn, W - 200), RIGHT, ty - 26);
    ctx.direction = 'rtl';

    // divider
    var dy = Math.max(ty + 14, 610);
    var dvg = ctx.createLinearGradient(RIGHT, 0, LEFT, 0);
    dvg.addColorStop(0, 'rgba(25,226,139,0.55)');
    dvg.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.fillStyle = dvg; ctx.fillRect(LEFT, dy, RIGHT - LEFT, 3);

    // stat boxes (right → left: sets, time, streak)
    var stats = [
      { v: toFa(st.sets), l: 'ست کامل‌شده' },
      { v: st.timeSec === null ? '—' : fmtClock(st.timeSec), l: 'زمان جلسه' },
      { v: toFa(st.streak), l: 'روز استریک' }
    ];
    var gap = 22, boxW = (RIGHT - LEFT - 2 * gap) / 3, boxY = dy + 44, boxH = 200;
    stats.forEach(function (s, i) {
      var x = RIGHT - (i + 1) * boxW - i * gap;
      roundRect(ctx, x, boxY, boxW, boxH, 30);
      ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = i === 2 ? '#FDBA74' : '#EEF4FA';
      ctx.font = '800 70px Vazirmatn';
      ctx.fillText(fitText(ctx, s.v, boxW - 28), x + boxW / 2, boxY + 112);
      ctx.fillStyle = '#8D9BAD';
      ctx.font = '500 28px Vazirmatn';
      ctx.fillText(s.l, x + boxW / 2, boxY + 166);
    });

    // PR box
    var prY = boxY + boxH + 36, prH = 266;
    roundRect(ctx, LEFT, prY, RIGHT - LEFT, prH, 30);
    ctx.fillStyle = 'rgba(245,158,11,0.08)'; ctx.fill();
    ctx.strokeStyle = 'rgba(245,158,11,0.32)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FCD34D';
    ctx.font = '700 34px Vazirmatn';
    ctx.fillText('رکوردهای جدید این جلسه', RIGHT - 34, prY + 58);
    var prList = st.prs.slice(0, 2);
    if (prList.length) {
      prList.forEach(function (p, i) {
        ctx.fillStyle = '#FDE68A';
        ctx.font = '500 27px Vazirmatn';
        var txt = 'رکورد تازه: ' + (p.text || '');
        ctx.fillText(fitText(ctx, txt, RIGHT - LEFT - 70), RIGHT - 34, prY + 106 + i * 42);
      });
      if (st.prs.length > 2) {
        ctx.fillStyle = '#8D9BAD'; ctx.font = '500 24px Vazirmatn';
        ctx.fillText('و ' + toFa(st.prs.length - 2) + ' رکورد دیگر در این جلسه', RIGHT - 34, prY + 106 + 2 * 42);
      }
    } else {
      ctx.fillStyle = '#8D9BAD';
      ctx.font = '500 28px Vazirmatn';
      ctx.fillText('بدون رکورد جدید — جلسهٔ منظم و تمیز', RIGHT - 34, prY + 114);
    }
    if (st.feedback && st.feedback.feel) {
      ctx.fillStyle = '#8D9BAD';
      ctx.font = '500 25px Vazirmatn';
      ctx.fillText('بازخورد جلسه: ' + (FEEL_FA[st.feedback.feel] || st.feedback.feel), RIGHT - 34, prY + prH - 22);
    }

    // footer
    ctx.textAlign = 'right';
    ctx.fillStyle = '#617084';
    ctx.font = '500 26px Vazirmatn';
    ctx.fillText('مینی‌اپ تلگرام کلیستنیکس | همهٔ اعداد از جلسهٔ ثبت‌شدهٔ خودت', RIGHT, H - 76);
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    ctx.fillText(fitText(ctx, st.dayKey, 260), LEFT, H - 76);
    ctx.direction = 'rtl';

    return canvas.toDataURL('image/png');
  }

  window.CalFeatures = {
    toFa: toFa, esc: esc, pad2: pad2, dateKey: dateKey, todayKey: todayKey, parseKey: parseKey, addDays: addDays,
    faDow: faDow, isoWeekKey: isoWeekKey, jalaliDate: jalaliDate, shortJalali: shortJalali, fmtClock: fmtClock,
    valueText: valueText, fmtSetFa: fmtSetFa, loadKey: loadKey, bandFa: bandFa, loadFa: loadFa, TYPE_FA: TYPE_FA, FEEL_FA: FEEL_FA,
    seedRecords: seedRecords, checkPR: checkPR, prevSet: prevSet, prevLabel: prevLabel,
    categoriesOfIds: categoriesOfIds, categoriesOfDay: categoriesOfDay,
    SKILL_TREES: SKILL_TREES, skillProgress: skillProgress, bestBw: bestBw,
    sumCounts: sumCounts, weeklyVolumeData: weeklyVolumeData, weeklyVolumeChartHTML: weeklyVolumeChartHTML,
    exerciseSessions: exerciseSessions, trendOptions: trendOptions, exerciseTrendChartHTML: exerciseTrendChartHTML,
    buildBackup: buildBackup, historyCSV: historyCSV, validateBackup: validateBackup,
    shareStats: shareStats, renderShareCard: renderShareCard
  };
})();
