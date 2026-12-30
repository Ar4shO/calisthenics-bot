/* ==========================================================================
   program.js — Assessment scoring, imbalance detection & 4-tier plan generator
   ========================================================================== */
(function () {
  'use strict';

  var EX = window.CAL_EXERCISES;
  var BY = window.CAL_EX_BY_ID;

  var TIERS = [
    {
      n: 1, fa: 'سطح ۱ — مبتدی', en: 'Beginner', shortFa: 'مبتدی',
      criteriaFa: 'شروع از صفر؛ یادگیری الگوی حرکت و ساخت پایه',
      gateFa: 'بدون پیش‌نیاز'
    },
    {
      n: 2, fa: 'سطح ۲ — مقدماتی رو به بالا', en: 'Novice+', shortFa: 'مقدماتی رو به بالا',
      criteriaFa: '۳ بارفیکس، ۱۰ شنا، ۴ دیپ و امتیاز ۲۲ به بالا',
      gateFa: 'حداقل ۳ بارفیکس، ۱۰ شنا و امتیاز ۲۲'
    },
    {
      n: 3, fa: 'سطح ۳ — متوسط', en: 'Intermediate', shortFa: 'متوسط',
      criteriaFa: '۶ بارفیکس، ۸ دیپ، ۲۰ شنا و امتیاز ۴۵ به بالا',
      gateFa: 'حداقل ۶ بارفیکس، ۸ دیپ، ۲۰ شنا و امتیاز ۴۵'
    },
    {
      n: 4, fa: 'سطح ۴ — پیشرفته', en: 'Advanced', shortFa: 'پیشرفته',
      criteriaFa: '۱۲ بارفیکس، ۱۵ دیپ، ۳۵ شنا، HSPU یا ماسل‌آپ و امتیاز ۷۲ به بالا',
      gateFa: 'حداقل ۱۲ بارفیکس، ۱۵ دیپ، ۳۵ شنا، HSPU یا ماسل‌آپ و امتیاز ۷۲'
    }
  ];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function round5(v) { return Math.round(v); }
  function toFa(n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[+d]; }); }

  function num(v) { v = Number(v); return isFinite(v) ? v : 0; }

  /* ---------------------------------- assessment -------------------------------- */
  function assess(p) {
    var pull = num(p.pull), dip = num(p.dip), push = num(p.push), plank = num(p.plank),
      hs = num(p.hsHold), hspu = num(p.hspu), mu = num(p.mu), sq = clamp(num(p.squatComfort) || 1, 1, 4);

    var score =
      25 * Math.min(pull, 16) / 16 +
      20 * Math.min(dip, 20) / 20 +
      20 * Math.min(push, 40) / 40 +
      12 * Math.min(plank, 120) / 120 +
      8 * Math.min(hs, 60) / 60 +
      6 * Math.min(hspu, 8) / 8 +
      6 * Math.min(mu, 5) / 5 +
      3 * (sq - 1) / 3;
    score = Math.round(score * 10) / 10;

    var tier = 1;
    if (pull >= 3 && push >= 10 && score >= 22) tier = 2;
    if (pull >= 6 && dip >= 8 && push >= 20 && score >= 45) tier = 3;
    if (pull >= 12 && dip >= 15 && push >= 35 && score >= 72 && (hspu >= 3 || mu >= 2)) tier = 4;

    var pushIdx = 100 * (0.50 * Math.min(push, 40) / 40 + 0.35 * Math.min(dip, 20) / 20 + 0.15 * Math.min(hspu, 8) / 8);
    var pullIdx = 100 * (0.75 * Math.min(pull, 16) / 16 + 0.25 * Math.min(mu, 5) / 5);
    var diff = pushIdx - pullIdx;
    var imbalance;
    if (diff >= 18) {
      imbalance = {
        type: 'push_dominant',
        diff: Math.round(diff),
        titleFa: 'فشار از کشش جلوتره',
        tipFa: 'نسبت به فشار، کششت عقبه (' + toFa(Math.round(diff)) + ' امتیاز فاصله). این هفته روی بارفیکس، رو کشیده و نگه‌داری آویزان ست اضافه گذاشتم تا تعادل برگرده.'
      };
    } else if (diff <= -18) {
      imbalance = {
        type: 'pull_dominant',
        diff: Math.round(-diff),
        titleFa: 'کشش از فشار جلوتره',
        tipFa: 'نسبت به کشش، فشاری عقبه (' + toFa(Math.round(-diff)) + ' امتیاز فاصله). این هفته شنا سوئدی، دیپ و پایک‌پوش‌آپ یک ست بیشتر دارند تا فشار عقب نماند.'
      };
    } else {
      imbalance = {
        type: 'balanced',
        diff: Math.round(Math.abs(diff)),
        titleFa: 'تعادل کشش و فشار خوبه',
        tipFa: 'اختلاف کشش و فشار فقط ' + toFa(Math.round(Math.abs(diff))) + ' امتیازه؛ همین روند متعادل را ادامه بده.'
      };
    }

    // What is missing for the next tier (short coaching hint)
    var nextHintFa = '';
    if (tier < 4) {
      var miss = [];
      if (tier === 1) {
        if (pull < 3) miss.push(toFa(Math.ceil(3 - pull)) + ' بارفیکس');
        if (push < 10) miss.push(toFa(Math.ceil(10 - push)) + ' شنا');
        if (score < 22) miss.push('امتیاز ' + toFa(Math.ceil(22 - score)));
      } else if (tier === 2) {
        if (pull < 6) miss.push(toFa(Math.ceil(6 - pull)) + ' بارفیکس');
        if (dip < 8) miss.push(toFa(Math.ceil(8 - dip)) + ' دیپ');
        if (push < 20) miss.push(toFa(Math.ceil(20 - push)) + ' شنا');
        if (score < 45) miss.push('امتیاز ' + toFa(Math.ceil(45 - score)));
      } else {
        if (pull < 12) miss.push(toFa(Math.ceil(12 - pull)) + ' بارفیکس');
        if (dip < 15) miss.push(toFa(Math.ceil(15 - dip)) + ' دیپ');
        if (push < 35) miss.push(toFa(Math.ceil(35 - push)) + ' شنا');
        if (hspu < 3 && mu < 2) miss.push('HSPU یا ماسل‌آپ');
        if (score < 72) miss.push('امتیاز ' + toFa(Math.ceil(72 - score)));
      }
      nextHintFa = miss.length ? ('برای سطح ' + toFa(tier + 1) + ' هنوز ' + miss.join('، ') + ' مانده') : 'آمادهٔ سطح بعدی هستی';
    } else {
      nextHintFa = 'در بالاترین سطح هستی — روی کیفیت و تکرار بیشتر کار کن';
    }

    return {
      score: score,
      tier: tier,
      tierInfo: TIERS[tier - 1],
      pushIdx: Math.round(pushIdx),
      pullIdx: Math.round(pullIdx),
      imbalance: imbalance,
      nextHintFa: nextHintFa
    };
  }

  /* ---------------------------------- exercise picking --------------------------- */
  var GATES = {
    pullup: function (p) { return p.pull >= 4; },
    dip: function (p) { return p.dip >= 4; },
    diamond_pushup: function (p) { return p.push >= 12; },
    pike_pushup: function (p) { return p.push >= 12; },
    handstand: function (p) { return p.hsHold >= 8; },
    tuck_front_lever: function (p) { return p.pull >= 5; },
    archer_pullup: function (p) { return p.pull >= 7; },
    explosive_pullup: function (p) { return p.pull >= 12; },
    muscleup: function (p) { return p.mu >= 2; },
    hspu: function (p) { return p.hspu >= 2; },
    lsit: function (p) { return p.plank >= 20; },
    archer_pushup: function (p) { return p.push >= 18; },
    pseudo_planche: function (p) { return p.push >= 20; },
    bulgarian_split_squat: function (p) { return (p.squatComfort || 1) >= 2; },
    hanging_knee_raise: function (p) { return p.plank >= 10; },
    hollow_hold: function (p) { return p.plank >= 10; },
    tuck_lsit: function (p) { return p.plank >= 10; }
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

  function pick(role, tier, p, used) {
    var list = (ROLE_PREFS[role] && ROLE_PREFS[role][tier]) || [];
    var i, id;
    for (i = 0; i < list.length; i++) {
      id = list[i];
      if (!used[id] && gateOk(id, p)) return id;
    }
    for (i = 0; i < EX.length; i++) {
      var ex = EX[i];
      if (ex.roles.indexOf(role) !== -1 && ex.level <= tier && gateOk(ex.id, p) && !used[ex.id]) return ex.id;
    }
    for (i = 0; i < EX.length; i++) {
      var ex2 = EX[i];
      if (ex2.roles.indexOf(role) !== -1 && ex2.level <= tier && !used[ex2.id]) return ex2.id;
    }
    return null;
  }

  /* ---------------------------------- prescriptions ----------------------------- */
  var PER_SIDE = { side_plank: 1, side_leg_raise: 1, reverse_lunge: 1, bulgarian_split_squat: 1 };

  function presc(id, p, tier) {
    var ex = BY[id];
    var S = tier >= 3 ? 4 : 3;
    var sq = clamp(num(p.squatComfort) || 2, 1, 4);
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
      case 'assisted_squat': sets = 3; reps = cl(10 + sq * 2, 10, 18); rest = 60; break;
      case 'squat': sets = 3; reps = cl(8 + sq * 3, 10, 20); rest = 75; break;
      case 'reverse_lunge': sets = 3; reps = cl(6 + sq * 2, 8, 14); rest = 75; break;
      case 'bulgarian_split_squat': sets = 3; reps = cl(5 + sq * 2, 6, 12); rest = 90; break;
      case 'glute_bridge': sets = 3; reps = cl(10 + sq * 2, 12, 18); rest = 45; break;
      case 'hip_hinge': sets = 3; reps = cl(8 + sq, 10, 14); rest = 45; break;
      case 'side_leg_raise': sets = 3; reps = cl(8 + sq * 2, 10, 16); rest = 45; break;
      case 'calf_raise': sets = 3; reps = cl(12 + sq * 2, 14, 22); rest = 45; break;
    }
    var out = { sets: sets, rest: rest };
    if (hold !== null) out.hold = hold; else out.reps = reps;
    if (PER_SIDE[id]) out.perSide = true;
    return out;
  }

  /* ---------------------------------- day templates ----------------------------- */
  var TEMPLATES = {
    pull: { fa: 'کشش بالاتنه', en: 'Pull Strength', warmups: ['shoulder_circles', 'wrist_rocks'], slots: ['pull_main', 'pull_acc', 'skill_pull', 'core_a', 'pull_hold'] },
    push: { fa: 'فشار بالاتنه', en: 'Push Strength', warmups: ['wrist_rocks', 'shoulder_circles'], slots: ['push_main', 'push_acc', 'skill_push', 'core_a', 'push_acc2'] },
    legs: { fa: 'پا و مرکز بدن', en: 'Legs & Core', warmups: ['cat_cow', 'deep_squat'], slots: ['legs_main', 'legs_glute', 'legs_acc', 'core_a', 'core_b'] },
    pullSkill: { fa: 'کشش و مهارت', en: 'Pull + Skill', warmups: ['shoulder_circles', 'wrist_rocks'], slots: ['skill_pull', 'pull_main_alt', 'pull_acc', 'core_a', 'pull_hold'] },
    pushSkill: { fa: 'فشار و مهارت', en: 'Push + Skill', warmups: ['wrist_rocks', 'cat_cow'], slots: ['skill_push', 'push_main_alt', 'push_acc', 'push_acc2', 'core_b'] },
    coreMob: { fa: 'مرکز بدن و تحرک', en: 'Core & Mobility', warmups: ['cat_cow', 'shoulder_circles'], slots: ['core_a', 'core_b', 'core_c', 'legs_glute', 'legs_acc2'] },
    fullA: { fa: 'تمام بدن — کشش', en: 'Full Body · Pull Bias', warmups: ['shoulder_circles', 'cat_cow'], slots: ['pull_main', 'push_main', 'legs_main', 'core_a', 'pull_acc'] },
    fullB: { fa: 'تمام بدن — فشار', en: 'Full Body · Push Bias', warmups: ['wrist_rocks', 'shoulder_circles'], slots: ['push_main', 'pull_main', 'legs_glute', 'core_b', 'push_acc'] },
    fullC: { fa: 'تمام بدن — پا و مهارت', en: 'Full Body · Legs & Skill', warmups: ['cat_cow', 'deep_squat'], slots: ['legs_main', 'legs_acc', 'core_a', 'skill_pull', 'core_b'] },
    fullMix: { fa: 'تمام بدن — ترکیبی', en: 'Full Body · Mixed', warmups: ['shoulder_circles', 'wrist_rocks'], slots: ['pull_main', 'push_main', 'pull_acc', 'push_acc', 'core_a'] }
  };

  // weekday index: 0 = شنبه ... 6 = جمعه
  var SPLITS = {
    3: [[0, 'fullA'], [2, 'fullB'], [4, 'fullC']],
    4: [[0, 'pull'], [1, 'push'], [3, 'legs'], [5, 'fullMix']],
    5: [[0, 'pull'], [1, 'push'], [3, 'legs'], [4, 'pullSkill'], [5, 'pushSkill']],
    6: [[0, 'pull'], [1, 'push'], [2, 'legs'], [3, 'pullSkill'], [4, 'pushSkill'], [5, 'coreMob']]
  };

  var RECOVERY_ITEMS = ['shoulder_circles', 'wrist_rocks', 'cat_cow', 'deep_squat'];

  function addItem(day, id, p, tier) {
    var ex = BY[id];
    if (!ex) return;
    var swappedFrom = null;
    if (p.calfSafe && ex.calf_sensitive && ex.calf_alt_id) {
      var alt = ex.calf_alt_id;
      if (day.items.some(function (it) { return it.id === alt; })) return; // skip duplicate
      swappedFrom = ex.id;
      id = alt;
    }
    if (day.items.some(function (it) { return it.id === id; })) return;
    var pr = presc(id, p, tier);
    var item = { id: id, sets: pr.sets, rest: pr.rest };
    if (pr.hold !== undefined) item.hold = pr.hold; else item.reps = pr.reps;
    if (pr.perSide) item.perSide = true;
    if (swappedFrom) item.swappedFrom = swappedFrom;
    day.items.push(item);
  }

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

  function generate(p) {
    var a = assess(p);
    var tier = a.tier;
    var split = SPLITS[clamp(num(p.days) || 4, 3, 6)] || SPLITS[4];
    var map = {};
    split.forEach(function (pair) { map[pair[0]] = pair[1]; });
    var days = [];
    for (var wd = 0; wd < 7; wd++) {
      var key = map[wd];
      if (key) {
        var tpl = TEMPLATES[key];
        var day = { idx: wd, type: 'workout', key: key, titleFa: tpl.fa, titleEn: tpl.en, items: [] };
        var used = {};
        tpl.warmups.forEach(function (id) { addItem(day, id, p, tier); if (day.items.length) used[id] = 1; });
        tpl.slots.forEach(function (role) {
          var id = pick(role, tier, p, used);
          if (!id) return;
          used[id] = 1;
          addItem(day, id, p, tier);
        });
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
        days.push(finalizeDay(day));
      } else {
        var rec = { idx: wd, type: 'recovery', key: 'recovery', titleFa: 'ریکاوری فعال', titleEn: 'Active Recovery', items: [] };
        RECOVERY_ITEMS.forEach(function (id) { addItem(rec, id, p, tier); });
        days.push(finalizeDay(rec));
      }
    }
    return {
      level: tier,
      days: days,
      daysPerWeek: clamp(num(p.days) || 4, 3, 6),
      score: a.score,
      calvesSwaps: countSwaps(days)
    };
  }

  function countSwaps(days) {
    var n = 0;
    days.forEach(function (d) { d.items.forEach(function (it) { if (it.swappedFrom) n++; }); });
    return n;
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
    assess: assess,
    generate: generate,
    presc: presc,
    exercisesByTier: exercisesByTier,
    fmtPrescription: fmtPrescription,
    PER_SIDE: PER_SIDE,
    toFa: toFa
  };
})();
