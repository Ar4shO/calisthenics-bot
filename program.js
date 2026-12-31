/* ==========================================================================
   program.js — v1.1: biometric scoring, 6-zone injury/care swaps & 4-tier plan
   ========================================================================== */
(function () {
  'use strict';

  var EX = window.CAL_EXERCISES;
  var BY = window.CAL_EX_BY_ID;

  var TIERS = [
    {
      n: 1, fa: 'سطح ۱ — مبتدی', en: 'Beginner', shortFa: 'مبتدی',
      criteriaFa: 'شروع از صفر؛ یادگیری الگوی حرکت و ساخت پایه',
      gateFa: 'امتیاز کمتر از ۲۵'
    },
    {
      n: 2, fa: 'سطح ۲ — مقدماتی رو به بالا', en: 'Novice+', shortFa: 'مقدماتی رو به بالا',
      criteriaFa: 'امتیاز ۲۵ به بالا با رکوردهای پایهٔ متعادل',
      gateFa: 'امتیاز ۲۵ به بالا'
    },
    {
      n: 3, fa: 'سطح ۳ — متوسط', en: 'Intermediate', shortFa: 'متوسط',
      criteriaFa: 'امتیاز ۵۰ به بالا؛ بارفیکس و دیپ قابل‌قبول',
      gateFa: 'امتیاز ۵۰ به بالا'
    },
    {
      n: 4, fa: 'سطح ۴ — پیشرفته', en: 'Advanced', shortFa: 'پیشرفته',
      criteriaFa: 'امتیاز ۷۵ به بالا؛ قدرت نسبی بالا در کل بدن',
      gateFa: 'امتیاز ۷۵ به بالا'
    }
  ];

  /* 6 body zones (bilingual Persian + English) */
  var ZONES = [
    { id: 'wrist', fa: 'مچ دست', en: 'Wrist' },
    { id: 'shoulder', fa: 'شانه', en: 'Shoulder' },
    { id: 'elbow', fa: 'آرنج', en: 'Elbow' },
    { id: 'back', fa: 'کمر', en: 'Lower Back' },
    { id: 'knee', fa: 'زانو', en: 'Knee' },
    { id: 'calf', fa: 'ساق و مچ پا', en: 'Calf & Ankle' }
  ];
  var ZONE_BY = {};
  ZONES.forEach(function (z) { ZONE_BY[z.id] = z; });

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function toFa(n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[+d]; }); }
  function num(v) { v = Number(v); return isFinite(v) ? v : 0; }
  function round1(v) { return Math.round(v * 10) / 10; }
  function zoneFa(id) { return ZONE_BY[id] ? ZONE_BY[id].fa : id; }
  function zoneListFa(ids) { return (ids || []).map(zoneFa).join('، '); }

  var SQUAT_FROM_COMFORT = { 1: 10, 2: 20, 3: 35, 4: 50 };

  /* --------------------------- v1.3 equipment model ----------------------------- */
  var EQUIP_DEFAULT = { bar: true, dip: true, rings: false, bands: false, weight: false };
  function normalizeEquipment(e) {
    var out = { bar: true, dip: true, rings: false, bands: false, weight: false };
    if (e && typeof e === 'object') {
      out.bar = !!e.bar; out.dip = !!e.dip; out.rings = !!e.rings; out.bands = !!e.bands; out.weight = !!e.weight;
    }
    return out;
  }
  function equipOk(id, p) {
    var ex = BY[id]; if (!ex) return false;
    var eq = (p && p.equipment) ? normalizeEquipment(p.equipment) : EQUIP_DEFAULT;
    var need = ex.equipment || [];
    var alt = ex.altEquip || [];
    for (var i = 0; i < need.length; i++) {
      var t = need[i];
      if (t === 'bar' && !eq.bar) return false;
      if (t === 'dip' && !(eq.dip || (alt.indexOf('rings') !== -1 && eq.rings))) return false;
      if (t === 'rings' && !eq.rings) return false;
    }
    return true;
  }
  function categoryKey(ex) {
    if (!ex) return null;
    if (ex.category === 'pull' || ex.category === 'push' || ex.category === 'core' || ex.category === 'legs') return ex.category;
    if (ex.category === 'skill') {
      var roles = ex.roles || [];
      for (var i = 0; i < roles.length; i++) if (roles[i].indexOf('pull') !== -1) return 'pull';
      return 'push';
    }
    return null;
  }

  /* ----------------------------- profile normalization --------------------------- */
  function normalizeProfile(p) {
    if (!p || typeof p !== 'object') return null;
    var out = {};
    out.equipment = normalizeEquipment(p.equipment);
    out.gender = (p.gender === 'female') ? 'female' : 'male';
    out.age = clamp(Math.round(num(p.age) || 25), 14, 75);
    out.height = clamp(Math.round(num(p.height) || 175), 135, 215);
    out.weight = clamp(Math.round(num(p.weight) || 70), 35, 160);
    out.pull = clamp(Math.round(num(p.pull)), 0, 40);
    out.dip = clamp(Math.round(num(p.dip)), 0, 50);
    out.push = clamp(Math.round(num(p.push)), 0, 100);
    if (p.squatMax === undefined && p.squatComfort !== undefined) {
      var c = clamp(Math.round(num(p.squatComfort)) || 2, 1, 4);
      out.squatMax = SQUAT_FROM_COMFORT[c];
    } else {
      out.squatMax = clamp(Math.round(num(p.squatMax)), 0, 150);
    }
    out.plank = clamp(Math.round(num(p.plank) / 5) * 5, 0, 300);
    out.hsHold = clamp(Math.round(num(p.hsHold) / 5) * 5, 0, 120);
    out.hspu = clamp(Math.round(num(p.hspu)), 0, 20);
    out.mu = clamp(Math.round(num(p.mu)), 0, 15);
    out.days = clamp(Math.round(num(p.days) || 4), 3, 6);
    out.injuries = {};
    if (p.injuries && typeof p.injuries === 'object') {
      ZONES.forEach(function (z) {
        var inj = p.injuries[z.id];
        if (inj && (inj.severity === 'avoid' || inj.severity === 'mild')) {
          out.injuries[z.id] = { severity: inj.severity, note: String(inj.note || '').slice(0, 80) };
        }
      });
    } else if (p.calfSafe) {
      // v1.0 migration: calf protection toggle becomes a full calf/ankle avoidance
      out.injuries.calf = { severity: 'avoid', note: '' };
    }
    out.assessedAt = p.assessedAt || new Date().toISOString();
    out.v = '1.4';
    return out;
  }

  function bmiOf(p) {
    var h = num(p && p.height) || 175, w = num(p && p.weight) || 70;
    return round1(w / Math.pow(h / 100, 2));
  }
  function bmiLabel(bmi) {
    if (bmi < 18.5) return 'کمتر از محدودهٔ معمول';
    if (bmi < 25) return 'در محدودهٔ معمول';
    if (bmi < 30) return 'کمی بالاتر از معمول';
    return 'بالاتر از محدودهٔ معمول';
  }
  function faNum(v) { return toFa(String(v).replace('.', '٫')); }

  /* ---------------------------------- assessment -------------------------------- */
  function adjustInfo(p) {
    var gender = p.gender === 'female' ? 'female' : 'male';
    var age = num(p.age) || 25, height = num(p.height) || 175, weight = num(p.weight) || 70;
    var bmi = round1(weight / Math.pow(height / 100, 2));
    var gFactor = gender === 'female' ? 1.35 : 1;
    var wExtra = clamp(Math.max((weight - 75) / 35, (bmi - 24) / 8, 0), 0, 1);
    var wFactor = 1 + 0.18 * wExtra;
    var aExtra = clamp((age - 35) / 25, 0, 1);
    var aFactor = 1 + 0.15 * aExtra;
    var gPct = gender === 'female' ? 35 : 0;
    var wPct = Math.round(0.18 * wExtra * 100);
    var aPct = Math.round(0.15 * aExtra * 100);
    var upperF = gFactor * wFactor;
    var parts = [];
    if (gPct) parts.push('جنسیت زن — ضریب ' + faNum('1.35') + ' بالاتنه');
    if (wPct > 0) parts.push('وزن ' + toFa(weight) + ' کیلوگرم با BMI ' + faNum(bmi) + ' — ' + toFa(wPct) + '٪');
    if (aPct > 0) parts.push('سن ' + toFa(age) + ' — ' + toFa(aPct) + '٪');
    var adjFa = parts.length
      ? 'تعدیل امتیاز: ' + parts.join(' | ')
      : 'امتیاز خام بدون تعدیل حساب شد (مرد، ' + toFa(age) + ' سال، ' + toFa(weight) + ' کیلوگرم).';
    return {
      gender: gender, age: age, height: height, weight: weight, bmi: bmi, bmiLabel: bmiLabel(bmi),
      gFactor: gFactor, wFactor: wFactor, aFactor: aFactor, upperF: upperF,
      gPct: gPct, wPct: wPct, aPct: aPct, adjFa: adjFa, hasAdj: parts.length > 0
    };
  }

  function assess(p) {
    p = p || {};
    var pull = num(p.pull), dip = num(p.dip), push = num(p.push), plank = num(p.plank),
      squatMax = p.squatMax !== undefined ? num(p.squatMax) : (SQUAT_FROM_COMFORT[clamp(Math.round(num(p.squatComfort)) || 2, 1, 4)]),
      hs = num(p.hsHold), hspu = num(p.hspu), mu = num(p.mu);
    var adj = adjustInfo(p);

    // core 90 points, each component capped at its own weight; upper-body scaled by gender & weight/BMI
    var cPull = Math.min(26, 26 * Math.min(pull, 16) / 16 * adj.upperF);
    var cDip = Math.min(20, 20 * Math.min(dip, 25) / 25 * adj.upperF);
    var cPush = Math.min(20, 20 * Math.min(push, 40) / 40 * adj.upperF);
    var cSquat = 14 * Math.min(squatMax, 60) / 60;
    var cPlank = 10 * Math.min(plank, 180) / 180;
    var core = clamp((cPull + cDip + cPush + cSquat + cPlank) * adj.aFactor, 0, 90);
    // optional advanced bonus (10 points)
    var cHs = 3 * Math.min(hs, 60) / 60;
    var cHspu = 3.5 * Math.min(hspu, 8) / 8;
    var cMu = 3.5 * Math.min(mu, 5) / 5;
    var adv = cHs + cHspu + cMu;
    var score = round1(clamp(core + adv, 0, 100));

    var tier = 1;
    if (score >= 25) tier = 2;
    if (score >= 50) tier = 3;
    if (score >= 75) tier = 4;

    // push / pull balance (same fair upper-body scaling on both sides)
    var pushIdx = clamp(100 * (0.50 * Math.min(push, 40) / 40 + 0.35 * Math.min(dip, 25) / 25 + 0.15 * Math.min(hspu, 8) / 8) * adj.upperF, 0, 100);
    var pullIdx = clamp(100 * (0.75 * Math.min(pull, 16) / 16 + 0.25 * Math.min(mu, 5) / 5) * adj.upperF, 0, 100);
    var diff = pushIdx - pullIdx;
    var imbalance;
    if (diff >= 18) {
      imbalance = {
        type: 'push_dominant', diff: Math.round(diff),
        titleFa: 'فشار از کشش جلوتره',
        tipFa: 'نسبت به فشار، کششت عقبه (' + toFa(Math.round(diff)) + ' امتیاز فاصله). این هفته روی بارفیکس کامل و رو کشیده چند ست اضافه گذاشتم تا تعادل برگرده.'
      };
    } else if (diff <= -18) {
      imbalance = {
        type: 'pull_dominant', diff: Math.round(-diff),
        titleFa: 'کشش از فشار جلوتره',
        tipFa: 'نسبت به کشش، فشاری عقبه (' + toFa(Math.round(-diff)) + ' امتیاز فاصله). این هفته شنا سوئدی، دیپ و پایک‌پوش‌آپ یک ست بیشتر دارند تا فشار عقب نماند.'
      };
    } else {
      imbalance = {
        type: 'balanced', diff: Math.round(Math.abs(diff)),
        titleFa: 'تعادل کشش و فشار خوبه',
        tipFa: 'اختلاف کشش و فشار فقط ' + toFa(Math.round(Math.abs(diff))) + ' امتیازه؛ همین روند متعادل را ادامه بده.'
      };
    }

    // next tier hint
    var THRESH = [0, 25, 50, 75];
    var nextHintFa;
    if (tier < 4) {
      var need = Math.max(1, Math.ceil(THRESH[tier] - score));
      var focus;
      if (tier === 1) {
        if (pull < 3) focus = 'بارفیکس کامل را به ۳ تکرار برسان';
        else if (push < 10) focus = 'شنا سوئدی کامل را به ۱۰ تکرار برسان';
        else focus = 'روی تکرار شنا، دیپ و اسکات کار کن';
      } else if (tier === 2) {
        if (dip < 8) focus = 'دیپ پارالل را به ۸ تکرار برسان';
        else if (push < 20) focus = 'شنا سوئدی کامل را به ۲۰ تکرار برسان';
        else if (pull < 6) focus = 'بارفیکس کامل را به ۶ تکرار برسان';
        else focus = 'روی اسکات وزن بدن و پلانک کار کن';
      } else {
        if (pull < 12) focus = 'بارفیکس کامل را به ۱۲ تکرار برسان';
        else if (dip < 15) focus = 'دیپ پارالل را به ۱۵ تکرار برسان';
        else focus = 'روی تکرار شنا، اسکات و پلانک کار کن';
      }
      nextHintFa = 'برای سطح ' + toFa(tier + 1) + ' حدود ' + toFa(need) + ' امتیاز دیگر لازم داری؛ ' + focus + '.';
    } else {
      nextHintFa = 'در بالاترین سطح هستی — روی کیفیت، تکرار بیشتر و مهارت‌های پیشرفته کار کن.';
    }

    return {
      score: score,
      tier: tier,
      tierInfo: TIERS[tier - 1],
      pushIdx: Math.round(pushIdx),
      pullIdx: Math.round(pullIdx),
      imbalance: imbalance,
      nextHintFa: nextHintFa,
      adj: adj,
      adjFa: adj.adjFa,
      bmi: adj.bmi,
      bmiLabel: adj.bmiLabel,
      breakdown: {
        pull: round1(cPull), dip: round1(cDip), push: round1(cPush),
        squat: round1(cSquat), plank: round1(cPlank), advanced: round1(adv)
      }
    };
  }

  /* ---------------------------------- exercise picking --------------------------- */
  var GATES = {
    pullup: function (p) { return num(p.pull) >= 4; },
    dip: function (p) { return num(p.dip) >= 4; },
    diamond_pushup: function (p) { return num(p.push) >= 12; },
    pike_pushup: function (p) { return num(p.push) >= 12; },
    handstand: function (p) { return num(p.hsHold) >= 8; },
    tuck_front_lever: function (p) { return num(p.pull) >= 5; },
    archer_pullup: function (p) { return num(p.pull) >= 7; },
    explosive_pullup: function (p) { return num(p.pull) >= 12; },
    muscleup: function (p) { return num(p.mu) >= 2; },
    hspu: function (p) { return num(p.hspu) >= 2; },
    lsit: function (p) { return num(p.plank) >= 20; },
    archer_pushup: function (p) { return num(p.push) >= 18; },
    pseudo_planche: function (p) { return num(p.push) >= 20; },
    bulgarian_split_squat: function (p) { return (p.squatMax !== undefined ? num(p.squatMax) : 20) >= 20; },
    hanging_knee_raise: function (p) { return num(p.plank) >= 10; },
    hollow_hold: function (p) { return num(p.plank) >= 10; },
    tuck_lsit: function (p) { return num(p.plank) >= 10; }
  };
  function gateOk(id, p) { return GATES[id] ? GATES[id](p) : true; }

  var ROLE_PREFS = {
    pull_main: {
      1: ['inv_row', 'neg_pullup', 'scap_pullup'],
      2: ['pullup', 'neg_pullup', 'inv_row'],
      3: ['pullup', 'archer_pullup', 'neg_pullup'],
      4: ['archer_pullup', 'explosive_pullup', 'pullup', 'muscleup']
    },
    pull_main_alt: {
      1: ['neg_pullup', 'inv_row'],
      2: ['neg_pullup', 'pullup', 'inv_row'],
      3: ['archer_pullup', 'pullup', 'neg_pullup'],
      4: ['explosive_pullup', 'muscleup', 'archer_pullup', 'pullup']
    },
    pull_acc: {
      1: ['inv_row', 'scap_pullup'],
      2: ['inv_row', 'scap_pullup'],
      3: ['scap_pullup', 'inv_row'],
      4: ['scap_pullup', 'inv_row']
    },
    pull_hold: { 1: ['dead_hang'], 2: ['dead_hang'], 3: ['dead_hang'], 4: ['dead_hang'] },
    skill_pull: {
      1: ['scap_pullup', 'dead_hang'],
      2: ['tuck_front_lever', 'dead_hang', 'scap_pullup'],
      3: ['tuck_front_lever', 'dead_hang', 'scap_pullup'],
      4: ['tuck_front_lever', 'muscleup', 'dead_hang']
    },
    push_main: {
      1: ['incline_pushup', 'knee_pushup'],
      2: ['pushup', 'dip', 'bench_dip'],
      3: ['dip', 'pushup', 'bench_dip'],
      4: ['dip', 'pseudo_planche', 'pushup']
    },
    push_main_alt: {
      1: ['bench_dip', 'knee_pushup'],
      2: ['pike_pushup', 'diamond_pushup', 'bench_dip'],
      3: ['hspu', 'pike_pushup', 'diamond_pushup'],
      4: ['hspu', 'pike_pushup']
    },
    push_acc: {
      1: ['knee_pushup', 'bench_dip'],
      2: ['diamond_pushup', 'pushup', 'incline_pushup'],
      3: ['diamond_pushup', 'pushup'],
      4: ['diamond_pushup', 'archer_pushup']
    },
    push_acc2: {
      1: ['bench_dip', 'incline_pushup'],
      2: ['pike_pushup', 'diamond_pushup'],
      3: ['archer_pushup', 'pseudo_planche', 'pike_pushup'],
      4: ['pseudo_planche', 'archer_pushup']
    },
    skill_push: {
      1: ['planche_lean'],
      2: ['handstand', 'planche_lean'],
      3: ['handstand', 'planche_lean'],
      4: ['hspu', 'handstand']
    },
    core_a: {
      1: ['plank'],
      2: ['hollow_hold', 'plank'],
      3: ['hollow_hold', 'hanging_knee_raise'],
      4: ['hanging_knee_raise', 'hollow_hold']
    },
    core_b: {
      1: ['side_plank'],
      2: ['hanging_knee_raise', 'side_plank'],
      3: ['hanging_knee_raise', 'lsit', 'tuck_lsit'],
      4: ['lsit', 'hanging_knee_raise']
    },
    core_c: {
      1: ['arch_hold'],
      2: ['tuck_lsit', 'arch_hold'],
      3: ['lsit', 'tuck_lsit'],
      4: ['lsit', 'tuck_lsit']
    },
    legs_main: {
      1: ['squat', 'assisted_squat'],
      2: ['squat', 'assisted_squat'],
      3: ['bulgarian_split_squat', 'squat'],
      4: ['bulgarian_split_squat', 'squat']
    },
    legs_glute: { 1: ['glute_bridge'], 2: ['glute_bridge'], 3: ['glute_bridge'], 4: ['glute_bridge'] },
    legs_acc: {
      1: ['reverse_lunge', 'hip_hinge'],
      2: ['reverse_lunge', 'hip_hinge'],
      3: ['calf_raise', 'hip_hinge'],
      4: ['calf_raise', 'hip_hinge']
    },
    legs_acc2: {
      1: ['hip_hinge', 'side_leg_raise'],
      2: ['hip_hinge', 'side_leg_raise'],
      3: ['side_leg_raise', 'hip_hinge'],
      4: ['side_leg_raise', 'hip_hinge']
    }
  };

  function roleCat(role) {
    if (!role) return null;
    if (role === 'warmup' || role === 'recovery') return 'warmup';
    if (role.indexOf('pull') !== -1) return 'pull';
    if (role.indexOf('push') !== -1) return 'push';
    if (role.indexOf('core') !== -1) return 'core';
    if (role.indexOf('legs') !== -1) return 'legs';
    return null;
  }

  // normal (no injury, equipment-aware) pick
  function pick(role, tier, p, used) {
    var list = (ROLE_PREFS[role] && ROLE_PREFS[role][tier]) || [];
    var i, id;
    for (i = 0; i < list.length; i++) {
      id = list[i];
      if (!used[id] && gateOk(id, p) && equipOk(id, p)) return id;
    }
    for (i = 0; i < EX.length; i++) {
      var ex = EX[i];
      if (ex.roles.indexOf(role) !== -1 && ex.level <= tier && gateOk(ex.id, p) && equipOk(ex.id, p) && !used[ex.id]) return ex.id;
    }
    for (i = 0; i < EX.length; i++) {
      var ex2 = EX[i];
      if (ex2.roles.indexOf(role) !== -1 && ex2.level <= tier && equipOk(ex2.id, p) && !used[ex2.id]) return ex2.id;
    }
    return null;
  }

  function stressOf(id) { return (BY[id] && BY[id].stress) || []; }
  function isSafe(id, avoid) {
    var st = stressOf(id);
    for (var i = 0; i < st.length; i++) if (avoid[st[i]]) return false;
    return true;
  }
  function avoidZonesOf(id, avoid) {
    return stressOf(id).filter(function (z) { return !!avoid[z]; });
  }
  function mildZonesOf(id, injuries) {
    return stressOf(id).filter(function (z) { return !!(injuries && injuries[z] && injuries[z].severity === 'mild'); });
  }

  // safe pick: preference order identical to pick(), filtered by active avoid zones AND owned equipment
  function pickSafe(role, tier, p, used, avoid, normalId) {
    var i, ex;
    if (normalId && !used[normalId] && isSafe(normalId, avoid) && equipOk(normalId, p)) return normalId;
    // day warm-ups are never replaced by an unrelated warm-up; they are simply dropped
    if (role === 'warmup') return null;
    var list = (ROLE_PREFS[role] && ROLE_PREFS[role][tier]) || [];
    for (i = 0; i < list.length; i++) {
      var lid = list[i];
      if (!used[lid] && gateOk(lid, p) && equipOk(lid, p) && isSafe(lid, avoid)) return lid;
    }
    for (i = 0; i < EX.length; i++) {
      ex = EX[i];
      if (ex.roles.indexOf(role) !== -1 && ex.level <= tier && gateOk(ex.id, p) && equipOk(ex.id, p) && isSafe(ex.id, avoid) && !used[ex.id]) return ex.id;
    }
    for (i = 0; i < EX.length; i++) {
      ex = EX[i];
      if (ex.roles.indexOf(role) !== -1 && ex.level <= tier && equipOk(ex.id, p) && isSafe(ex.id, avoid) && !used[ex.id]) return ex.id;
    }
    for (i = 0; i < EX.length; i++) {
      ex = EX[i];
      if (ex.roles.indexOf(role) !== -1 && equipOk(ex.id, p) && isSafe(ex.id, avoid) && !used[ex.id]) return ex.id;
    }
    // category fallback
    var cat = roleCat(role);
    var allowSkill = role.indexOf('skill') !== -1;
    for (i = 0; i < EX.length; i++) {
      ex = EX[i];
      if (used[ex.id] || !equipOk(ex.id, p) || !isSafe(ex.id, avoid)) continue;
      if (ex.category !== cat && !(allowSkill && ex.category === 'skill')) continue;
      if (ex.level <= tier && gateOk(ex.id, p)) return ex.id;
    }
    for (i = 0; i < EX.length; i++) {
      ex = EX[i];
      if (used[ex.id] || !equipOk(ex.id, p) || !isSafe(ex.id, avoid)) continue;
      if (ex.category !== cat && !(allowSkill && ex.category === 'skill')) continue;
      if (ex.level <= tier) return ex.id;
    }
    // any safe non-warmup in leg/core first, then any safe (recovery may fall back too)
    if (cat !== 'warmup' || role === 'recovery') {
      var prefCats = ['legs', 'core', 'pull', 'push', 'skill'];
      for (var c = 0; c < prefCats.length; c++) {
        for (i = 0; i < EX.length; i++) {
          ex = EX[i];
          if (used[ex.id] || !equipOk(ex.id, p) || !isSafe(ex.id, avoid)) continue;
          if (ex.category === prefCats[c] && ex.level <= tier) return ex.id;
        }
      }
      for (i = 0; i < EX.length; i++) {
        ex = EX[i];
        if (!used[ex.id] && equipOk(ex.id, p) && isSafe(ex.id, avoid)) return ex.id;
      }
    }
    return null;
  }

  /* ---------------------------------- prescriptions ----------------------------- */
  var PER_SIDE = { side_plank: 1, side_leg_raise: 1, reverse_lunge: 1, bulgarian_split_squat: 1 };

  function presc(id, p, tier) {
    var ex = BY[id];
    var S = tier >= 3 ? 4 : 3;
    var sq = clamp(num(p.squatMax) || 20, 0, 60);
    var sets = S, reps = null, hold = null, rest = ex.rest_s;
    function cl(v, a, b) { return clamp(Math.round(v), a, b); }
    switch (id) {
      case 'shoulder_circles': case 'wrist_rocks': case 'cat_cow': sets = 1; reps = 8; rest = 20; break;
      case 'deep_squat': sets = 1; hold = 20; rest = 20; break;
      case 'dead_hang': sets = tier >= 3 ? 3 : 2; hold = cl(10 + num(p.pull) * 2, 10, 45); rest = 60; break;
      case 'scap_pullup': reps = cl(5 + num(p.pull) * 0.6, 5, 12); rest = 60; break;
      case 'inv_row': reps = cl(6 + num(p.pull) * 1.2, 6, 15); rest = 75; break;
      case 'neg_pullup': reps = tier >= 2 ? 4 : 3; rest = 75; break;
      case 'pullup': reps = cl(num(p.pull) * 0.6, 2, 12); rest = 90; break;
      case 'explosive_pullup': reps = cl(num(p.pull) * 0.35, 2, 6); sets = 3; rest = 120; break;
      case 'archer_pullup': reps = cl(num(p.pull) * 0.4, 2, 8); sets = 3; rest = 105; break;
      case 'tuck_front_lever': sets = 3; hold = cl(num(p.pull) * 1.2 + 2, 4, 20); rest = 105; break;
      case 'muscleup': sets = 3; reps = cl(num(p.mu) * 0.6, 1, 5); rest = 120; break;
      case 'incline_pushup': reps = cl(num(p.push) * 0.8, 6, 15); sets = 3; rest = 60; break;
      case 'knee_pushup': reps = cl(num(p.push) * 0.9, 6, 15); sets = 3; rest = 60; break;
      case 'pushup': reps = cl(num(p.push) * 0.6, 4, 15); rest = 75; break;
      case 'diamond_pushup': reps = cl(num(p.push) * 0.4, 4, 12); sets = 3; rest = 75; break;
      case 'archer_pushup': reps = cl(num(p.push) * 0.32, 3, 8); sets = 3; rest = 90; break;
      case 'pseudo_planche': reps = cl(num(p.push) * 0.28, 3, 8); sets = 3; rest = 90; break;
      case 'planche_lean': sets = 3; hold = cl(num(p.push) * 0.6, 8, 25); rest = 90; break;
      case 'bench_dip': reps = cl((num(p.push) + num(p.dip)) * 0.5, 6, 15); sets = 3; rest = 75; break;
      case 'dip': reps = cl(num(p.dip) * 0.65, 4, 12); rest = 90; break;
      case 'pike_pushup': reps = cl(num(p.push) * 0.45, 5, 12); sets = 3; rest = 75; break;
      case 'handstand': sets = 3; hold = cl(num(p.hsHold) * 0.65, 10, 45); rest = 90; break;
      case 'hspu': sets = 3; reps = cl(num(p.hspu) * 0.6, 2, 8); rest = 105; break;
      case 'plank': sets = 3; hold = cl(num(p.plank) * 0.75, 15, 60); rest = 45; break;
      case 'side_plank': sets = 3; hold = cl(num(p.plank) * 0.55, 10, 40); rest = 45; break;
      case 'hollow_hold': sets = 3; hold = cl(num(p.plank) * 0.55, 10, 45); rest = 60; break;
      case 'arch_hold': sets = 3; hold = cl(num(p.plank) * 0.6, 12, 45); rest = 45; break;
      case 'hanging_knee_raise': sets = 3; reps = cl(num(p.plank) * 0.25 + 4, 6, 14); rest = 60; break;
      case 'tuck_lsit': sets = 3; hold = cl(num(p.plank) * 0.4 + 4, 6, 25); rest = 75; break;
      case 'lsit': sets = 3; hold = cl(num(p.plank) * 0.25 + 4, 5, 20); rest = 90; break;
      case 'assisted_squat': sets = 3; reps = cl(10 + sq * 0.22, 10, 20); rest = 60; break;
      case 'squat': sets = 3; reps = cl(8 + sq * 0.28, 10, 22); rest = 75; break;
      case 'reverse_lunge': sets = 3; reps = cl(6 + sq * 0.2, 8, 14); rest = 75; break;
      case 'bulgarian_split_squat': sets = 3; reps = cl(5 + sq * 0.18, 6, 12); rest = 90; break;
      case 'glute_bridge': sets = 3; reps = cl(10 + sq * 0.2, 12, 18); rest = 45; break;
      case 'hip_hinge': sets = 3; reps = cl(8 + sq * 0.12, 10, 14); rest = 45; break;
      case 'side_leg_raise': sets = 3; reps = cl(8 + sq * 0.16, 10, 16); rest = 45; break;
      case 'calf_raise': sets = 3; reps = cl(12 + sq * 0.16, 14, 22); rest = 45; break;
    }
    var out = { sets: sets, rest: rest };
    if (hold !== null) out.hold = hold; else out.reps = reps;
    if (PER_SIDE[id]) out.perSide = true;
    return out;
  }

  /* ---------------------------------- day templates ----------------------------- */
  /* supersets: pairs of slot indexes (relative to slots[]) shown as A1/A2.
     Pairs are always non-competing (accessory + core or pull + push antagonist). */
  var TEMPLATES = {
    pull: { fa: 'کشش بالاتنه', en: 'Pull Day', warmups: ['shoulder_circles', 'wrist_rocks'], slots: ['pull_main', 'pull_acc', 'skill_pull', 'core_a', 'pull_hold'], supersets: [[1, 3]] },
    push: { fa: 'فشار بالاتنه', en: 'Push Day', warmups: ['wrist_rocks', 'shoulder_circles'], slots: ['push_main', 'push_acc', 'skill_push', 'core_a', 'push_acc2'], supersets: [[1, 3]] },
    legs: { fa: 'پا و شکم', en: 'Legs & Core', warmups: ['cat_cow', 'deep_squat'], slots: ['legs_main', 'legs_glute', 'legs_acc', 'core_a', 'core_b'], supersets: [[1, 3]] },
    pullSkill: { fa: 'کشش و اسکیل', en: 'Pull + Skill', warmups: ['shoulder_circles', 'wrist_rocks'], slots: ['skill_pull', 'pull_main_alt', 'pull_acc', 'core_a', 'pull_hold'], supersets: [[2, 3]] },
    pushSkill: { fa: 'فشار و اسکیل', en: 'Push + Skill', warmups: ['wrist_rocks', 'cat_cow'], slots: ['skill_push', 'push_main_alt', 'push_acc', 'push_acc2', 'core_b'], supersets: [[2, 4]] },
    coreMob: { fa: 'شکم و تحرک', en: 'Core & Mobility', warmups: ['cat_cow', 'shoulder_circles'], slots: ['core_a', 'core_b', 'core_c', 'legs_glute', 'legs_acc2'], supersets: [[1, 4]] },
    fullA: { fa: 'تمام بدن — کشش', en: 'Full Body A', enSub: 'Pull Focus', warmups: ['shoulder_circles', 'cat_cow'], slots: ['pull_main', 'push_main', 'legs_main', 'core_a', 'pull_acc'], supersets: [[4, 3]] },
    fullB: { fa: 'تمام بدن — فشار', en: 'Full Body B', enSub: 'Push Focus', warmups: ['wrist_rocks', 'shoulder_circles'], slots: ['push_main', 'pull_main', 'legs_glute', 'core_b', 'push_acc'], supersets: [[4, 3]] },
    fullC: { fa: 'تمام بدن — پا و مهارت', en: 'Full Body C', enSub: 'Legs & Skill', warmups: ['cat_cow', 'deep_squat'], slots: ['legs_main', 'legs_acc', 'core_a', 'skill_pull', 'core_b'], supersets: [[1, 4]] },
    fullMix: { fa: 'تمام بدن', en: 'Full Body', warmups: ['shoulder_circles', 'wrist_rocks'], slots: ['pull_main', 'push_main', 'pull_acc', 'push_acc', 'core_a'], supersets: [[2, 3]] }
  };

  // weekday index: 0 = شنبه ... 6 = جمعه
  var SPLITS = {
    3: [[0, 'fullA'], [2, 'fullB'], [4, 'fullC']],
    4: [[0, 'pull'], [1, 'push'], [3, 'legs'], [5, 'fullMix']],
    5: [[0, 'pull'], [1, 'push'], [3, 'legs'], [4, 'pullSkill'], [5, 'pushSkill']],
    6: [[0, 'pull'], [1, 'push'], [2, 'legs'], [3, 'pullSkill'], [4, 'pushSkill'], [5, 'coreMob']]
  };

  var RECOVERY_ITEMS = ['shoulder_circles', 'wrist_rocks', 'cat_cow', 'deep_squat'];

  function itemSeconds(it) {
    var work = it.hold !== undefined ? it.hold : it.reps * 3;
    return it.sets * (work + it.rest);
  }

  function finalizeDay(day) {
    var totalSets = 0, sec = 0;
    day.items.forEach(function (it) { totalSets += it.sets; sec += itemSeconds(it); });
    day.totalSets = totalSets;
    day.durationMin = Math.max(5, Math.round(sec / 60 / 5) * 5);
    return day;
  }

  function generate(p, opts) {
    opts = opts || {};
    p = normalizeProfile(p) || normalizeProfile({});
    var a = assess(p);
    var tier = a.tier;
    var split = SPLITS[clamp(num(p.days) || 4, 3, 6)] || SPLITS[4];
    var map = {};
    split.forEach(function (pair) { map[pair[0]] = pair[1]; });

    var injuries = p.injuries || {};
    var avoid = {}, mild = {};
    Object.keys(injuries).forEach(function (z) {
      if (injuries[z] && injuries[z].severity === 'avoid') avoid[z] = true;
      if (injuries[z] && injuries[z].severity === 'mild') mild[z] = true;
    });
    var hasAvoid = Object.keys(avoid).length > 0;
    var hasMild = Object.keys(mild).length > 0;
    var adaptive = opts.adaptive || {};
    var deloadOn = !!opts.deload;
    var supersetsOn = opts.supersets !== false;

    var swapsMap = {}, mildMap = {};
    var days = [];

    function addSafeItem(day, role, normalId, usedSafe, p_, tier_) {
      var safeId = pickSafe(role, tier_, p_, usedSafe, avoid, normalId);
      if (!safeId) return null;
      if (usedSafe[safeId]) return null;
      usedSafe[safeId] = 1;
      var pr = presc(safeId, p_, tier_);
      var item = { id: safeId, sets: pr.sets, rest: pr.rest };
      if (pr.hold !== undefined) item.hold = pr.hold; else item.reps = pr.reps;
      if (pr.perSide) item.perSide = true;
      if (normalId && safeId !== normalId) {
        var az = avoidZonesOf(normalId, avoid);
        var eqSwap = !equipOk(normalId, p_);
        if (az.length || eqSwap) {
          item.swappedFrom = normalId;
          if (az.length) item.swapZones = az;
          if (eqSwap) item.swapEquip = true;
          var key = normalId + '>' + safeId;
          if (!swapsMap[key]) swapsMap[key] = { from: normalId, to: safeId, zones: az, equip: eqSwap };
          else if (eqSwap) swapsMap[key].equip = true;
        }
      }
      day.items.push(item);
      return item;
    }

    function applyAdaptation(day) {
      day.items.forEach(function (it) {
        var ex = BY[it.id]; if (!ex || ex.category === 'warmup') return;
        var cat = categoryKey(ex);
        var ad = cat && adaptive[cat];
        if (!ad || (ad.lastFeel !== 'easy' && ad.lastFeel !== 'hard')) return;
        if (ad.lastFeel === 'hard') {
          if (it.hold !== undefined) it.hold = Math.max(4, Math.round(it.hold * 0.9));
          else it.reps = Math.max(1, Math.round(it.reps * 0.9));
          it.rest = it.rest + 15;
          it.adapt = 'down';
          it.adaptNote = 'بر اساس بازخورد جلسهٔ قبل: ۱۰٪ سبک‌تر';
        } else {
          if (it.hold !== undefined) it.hold = it.hold + 2;
          else it.reps = it.reps + 1;
          if ((ad.easyStreak || 0) >= 2) it.sets = Math.min(5, it.sets + 1);
          it.adapt = 'up';
          it.adaptNote = it.hold !== undefined ? 'بر اساس بازخورد جلسهٔ قبل: ۲ ثانیه افزایش' : 'بر اساس بازخورد جلسهٔ قبل: ۱ تکرار افزایش';
        }
      });
    }

    function applyDeload(day) {
      if (!deloadOn) return;
      day.items.forEach(function (it) {
        var ex = BY[it.id];
        if (ex && ex.category === 'warmup') return;
        it.sets = Math.max(1, Math.round(it.sets * 0.65));
        if (it.hold !== undefined) it.hold = Math.max(5, Math.round(it.hold * 0.85));
        else it.reps = Math.max(1, Math.round(it.reps * 0.85));
        it.deload = true;
      });
      day.deload = true;
    }

    for (var wd = 0; wd < 7; wd++) {
      var key = map[wd];
      if (key) {
        var tpl = TEMPLATES[key];
        var day = { idx: wd, type: 'workout', key: key, titleFa: tpl.fa, titleEn: tpl.en, titleEnSub: tpl.enSub || '', items: [] };
        var usedSafe = {}, usedNormal = {};
        // warmups
        tpl.warmups.forEach(function (id) { usedNormal[id] = 1; addSafeItem(day, 'warmup', id, usedSafe, p, tier); });
        // main slots (track each slot's item for supersets)
        var slotItems = [];
        tpl.slots.forEach(function (role, si) {
          var nid = pick(role, tier, p, usedNormal);
          if (nid) usedNormal[nid] = 1;
          slotItems[si] = addSafeItem(day, role, nid, usedSafe, p, tier);
        });
        // supersets A1 / A2
        if (supersetsOn && tpl.supersets) {
          var letterIdx = 0;
          tpl.supersets.forEach(function (pair) {
            var ia = slotItems[pair[0]], ib = slotItems[pair[1]];
            if (ia && ib && ia !== ib) {
              var L = String.fromCharCode(65 + (letterIdx++));
              ia.ss = L; ia.ssOrder = 1;
              ib.ss = L; ib.ssOrder = 2;
              ia.ssRest = 20; // short transition pause between A1 and A2
              ib.ssPartner = ia.id;
            }
          });
        }
        // imbalance volume fix: +1 set on the lagging side's main/accessory lifts
        if (a.imbalance.type !== 'balanced') {
          var lagRoles = a.imbalance.type === 'push_dominant' ? ['pull_main', 'pull_acc', 'pull_main_alt', 'skill_pull'] : ['push_main', 'push_acc', 'push_acc2', 'push_main_alt'];
          day.items.forEach(function (it) {
            var ex = BY[it.id];
            if (!ex || ex.category === 'warmup') return;
            var hit = ex.roles.some(function (r) { return lagRoles.indexOf(r) !== -1; });
            if (hit) it.sets = Math.min(5, it.sets + 1);
          });
        }
        // mild zones: reduce volume ~28% (min 1 set)
        if (hasMild) {
          day.items.forEach(function (it) {
            var mz = mildZonesOf(it.id, injuries);
            if (!mz.length) return;
            it.mildZones = mz;
            var before = it.sets;
            it.sets = Math.max(1, Math.round(before * 0.72));
            if (it.sets < before) {
              if (!mildMap[it.id]) mildMap[it.id] = { id: it.id, zones: mz, before: before, after: it.sets };
            }
          });
        }
        applyAdaptation(day);
        applyDeload(day);
        days.push(finalizeDay(day));
      } else {
        var rec = { idx: wd, type: 'recovery', key: 'recovery', titleFa: 'ریکاوری فعال', titleEn: 'Active Rest', titleEnSub: '', items: [] };
        var usedRS = {};
        RECOVERY_ITEMS.forEach(function (id) { addSafeItem(rec, 'recovery', id, usedRS, p, tier); });
        applyDeload(rec);
        if (hasMild) {
          rec.items.forEach(function (it) {
            var mz = mildZonesOf(it.id, injuries);
            if (!mz.length) return;
            it.mildZones = mz;
            var b = it.sets;
            it.sets = Math.max(1, Math.round(b * 0.72));
            if (it.sets < b && !mildMap[it.id]) mildMap[it.id] = { id: it.id, zones: mz, before: b, after: it.sets };
          });
        }
        days.push(finalizeDay(rec));
      }
    }

    var swaps = Object.keys(swapsMap).map(function (k) { return swapsMap[k]; });
    var mildList = Object.keys(mildMap).map(function (k) { return mildMap[k]; });

    return {
      v: '1.4',
      level: tier,
      days: days,
      daysPerWeek: clamp(num(p.days) || 4, 3, 6),
      score: a.score,
      calvesSwaps: swaps.length,
      deload: deloadOn,
      equipment: normalizeEquipment(p.equipment),
      care: {
        active: Object.keys(injuries).length > 0,
        avoidZones: Object.keys(avoid),
        mildZones: Object.keys(mild),
        swaps: swaps,
        mild: mildList,
        hasAvoid: hasAvoid
      }
    };
  }

  function exercisesByTier() {
    var out = { 1: [], 2: [], 3: [], 4: [] };
    EX.forEach(function (e) { (out[e.level] = out[e.level] || []).push(e); });
    return out;
  }

  function fmtPrescription(it) {
    var s = toFa(it.sets) + ' ست | ';
    if (it.hold !== undefined) s += toFa(it.hold) + ' ثانیه';
    else s += toFa(it.reps) + ' تکرار';
    if (it.perSide) s += ' هر طرف';
    return s;
  }

  window.CalProgram = {
    TIERS: TIERS,
    ZONES: ZONES,
    ZONE_BY: ZONE_BY,
    EQUIP_DEFAULT: EQUIP_DEFAULT,
    normalizeEquipment: normalizeEquipment,
    equipOk: equipOk,
    categoryKey: categoryKey,
    assess: assess,
    adjustInfo: adjustInfo,
    normalizeProfile: normalizeProfile,
    bmiOf: bmiOf,
    bmiLabel: bmiLabel,
    faNum: faNum,
    zoneFa: zoneFa,
    zoneListFa: zoneListFa,
    generate: generate,
    TEMPLATES: TEMPLATES,
    presc: presc,
    exercisesByTier: exercisesByTier,
    fmtPrescription: fmtPrescription,
    PER_SIDE: PER_SIDE,
    toFa: toFa
  };
})();
