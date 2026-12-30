/* ==========================================================================
   animations.js — Bespoke articulated-joint SVG animation engine
   --------------------------------------------------------------
   - 2-bone analytical IK rig (torso + head + 2 arms + 2 legs, feet & hands)
   - Every exercise gets its own keyframe timeline (start -> peak/hold -> return)
   - Interpolated with requestAnimationFrame by CalAnim.mount()
   - Apparatus (pull-up bar, dip bars, low row bar, wall, bench, pole, mat)
     is static and aligned with the hand / foot IK targets
   - Target muscle glow follows the joints every frame
   - CalAnim.audit() verifies mathematically that every limb reaches its
     target at every keyframe (max residual in px)
   ========================================================================== */
(function () {
  'use strict';

  var W = 320, H = 240;
  var DIM = {
    torso: 44, headOff: 15, headR: 10,
    uArm: 19, fArm: 17, hand: 6,     // arm reach = 42
    thigh: 24, shin: 24, foot: 10    // leg reach = 48
  };

  /* ------------------------------- math helpers ------------------------------- */
  function rad(d) { return d * Math.PI / 180; }
  function V(deg, len) { var r = rad(deg); return [Math.cos(r) * len, -Math.sin(r) * len]; }
  function ang(dx, dy) { return Math.atan2(-dy, dx) * 180 / Math.PI; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpP(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function f1(n) { return Math.round(n * 10) / 10; }

  function pair(v) {
    if (!Array.isArray(v)) return [v, v];
    if (Array.isArray(v[0])) return [v[0], v[1]];
    return [v, v];
  }
  function numPair(v) {
    if (Array.isArray(v)) return [v[0], v[1]];
    return [v, v];
  }

  /* --------------------------------- 2-bone IK --------------------------------- */
  function ik(P, T, l1, l2, bend) {
    var dx = T[0] - P[0], dy = T[1] - P[1];
    var d = Math.hypot(dx, dy) || 1e-6;
    var dMax = l1 + l2 - 0.02;
    var dMin = Math.abs(l1 - l2) + 0.02;
    var dc = clamp(d, dMin, dMax);
    var end = d <= dMax && d >= dMin ? [T[0], T[1]] : [P[0] + dx / d * dc, P[1] + dy / d * dc];
    var base = ang(dx, dy);
    var cosA = (l1 * l1 + dc * dc - l2 * l2) / (2 * l1 * dc);
    var a = Math.acos(clamp(cosA, -1, 1)) * 180 / Math.PI;
    var ea = base + bend * a;
    var E = [P[0] + Math.cos(rad(ea)) * l1, P[1] - Math.sin(rad(ea)) * l1];
    return { E: E, end: end, residual: Math.abs(d - dc) };
  }

  /* ----------------------------- pose normalization ---------------------------- */
  function normPose(raw, def) {
    raw = raw || {};
    var side = def.view === 'side';
    return {
      p: raw.p,
      ta: raw.ta,
      ht: raw.ht || 0,
      h: pair(raw.h),
      f: pair(raw.f),
      fa: numPair(raw.fa !== undefined ? raw.fa : def.fa),
      eb: numPair(raw.eb !== undefined ? raw.eb : def.eb),
      kb: numPair(raw.kb !== undefined ? raw.kb : def.kb),
      sw: side ? 0 : (raw.sw !== undefined ? raw.sw : def.sw),
      hw: side ? 0 : (raw.hw !== undefined ? raw.hw : def.hw),
      al: raw.al !== undefined ? raw.al : (def.al || 1)
    };
  }

  function interpPose(a, b, u) {
    return {
      p: lerpP(a.p, b.p, u),
      ta: lerp(a.ta, b.ta, u),
      ht: lerp(a.ht, b.ht, u),
      h: [lerpP(a.h[0], b.h[0], u), lerpP(a.h[1], b.h[1], u)],
      f: [lerpP(a.f[0], b.f[0], u), lerpP(a.f[1], b.f[1], u)],
      fa: [lerp(a.fa[0], b.fa[0], u), lerp(a.fa[1], b.fa[1], u)],
      eb: b.eb, kb: b.kb, sw: b.sw, hw: b.hw, al: b.al
    };
  }

  /* --------------------------------- solve rig --------------------------------- */
  function solve(pose) {
    var tdir = V(pose.ta, 1);
    var perp = V(pose.ta - 90, 1);
    var sc = [pose.p[0] + tdir[0] * DIM.torso, pose.p[1] + tdir[1] * DIM.torso];
    var hdir = V(pose.ta + pose.ht, 1);
    var head = [sc[0] + hdir[0] * DIM.headOff, sc[1] + hdir[1] * DIM.headOff];
    var l1a = DIM.uArm * pose.al, l2a = (DIM.fArm + DIM.hand) * pose.al;
    var J = { p: pose.p, sc: sc, head: head, ta: pose.ta, sh: [], el: [], wr: [], hand: [], hip: [], knee: [], ankle: [], toe: [], resid: [] };
    for (var i = 0; i < 2; i++) {
      var sgn = i === 0 ? -1 : 1;
      var S = [sc[0] + perp[0] * pose.sw * sgn, sc[1] + perp[1] * pose.sw * sgn];
      var Hp = [pose.p[0] + perp[0] * pose.hw * sgn, pose.p[1] + perp[1] * pose.hw * sgn];
      var arm = ik(S, pose.h[i], l1a, l2a, pose.eb[i]);
      var leg = ik(Hp, pose.f[i], DIM.thigh, DIM.shin, pose.kb[i]);
      var fr = DIM.fArm / (DIM.fArm + DIM.hand);
      var wr = [arm.E[0] + (arm.end[0] - arm.E[0]) * fr, arm.E[1] + (arm.end[1] - arm.E[1]) * fr];
      var ft = V(pose.fa[i], DIM.foot);
      var toe = [leg.end[0] + ft[0], leg.end[1] + ft[1]];
      J.sh.push(S); J.el.push(arm.E); J.wr.push(wr); J.hand.push(arm.end);
      J.hip.push(Hp); J.knee.push(leg.E); J.ankle.push(leg.end); J.toe.push(toe);
      J.resid.push(arm.residual, leg.residual);
    }
    return J;
  }

  /* --------------------------------- apparatus --------------------------------- */
  var FLOOR_Y = 214;
  var AP = {
    floor: function () {
      return '<line x1="14" y1="218" x2="306" y2="218" stroke="#25303E" stroke-width="2.5" stroke-linecap="round"/>' +
        '<rect x="40" y="210" width="240" height="8" rx="4" fill="rgba(45,212,191,0.07)" stroke="rgba(45,212,191,0.16)" stroke-width="1"/>';
    },
    matTop: function () {
      return '<rect x="46" y="16" width="228" height="208" rx="22" fill="rgba(45,212,191,0.06)" stroke="rgba(45,212,191,0.18)" stroke-width="1.5"/>' +
        '<line x1="160" y1="24" x2="160" y2="216" stroke="rgba(255,255,255,0.04)" stroke-width="1.5" stroke-dasharray="6 8"/>';
    },
    bar: function (o) {
      var s = '<line x1="' + o.x1 + '" y1="' + o.y + '" x2="' + o.x2 + '" y2="' + o.y + '" stroke="url(#calBar)" stroke-width="7" stroke-linecap="round"/>' +
        '<line x1="' + (o.x1 + 4) + '" y1="' + (o.y - 1.6) + '" x2="' + (o.x2 - 4) + '" y2="' + (o.y - 1.6) + '" stroke="rgba(255,255,255,0.35)" stroke-width="1.4" stroke-linecap="round"/>' +
        '<circle cx="' + o.x1 + '" cy="' + o.y + '" r="5" fill="#4C5F75"/><circle cx="' + o.x2 + '" cy="' + o.y + '" r="5" fill="#4C5F75"/>';
      if (o.posts) {
        s += '<line x1="' + (o.x1 + 6) + '" y1="' + o.y + '" x2="' + (o.x1 + 6) + '" y2="6" stroke="#37475B" stroke-width="4" stroke-linecap="round"/>' +
          '<line x1="' + (o.x2 - 6) + '" y1="' + o.y + '" x2="' + (o.x2 - 6) + '" y2="6" stroke="#37475B" stroke-width="4" stroke-linecap="round"/>';
      }
      if (o.lowLegs) {
        s += '<line x1="' + (o.x1 + 4) + '" y1="' + o.y + '" x2="' + (o.x1 + 10) + '" y2="218" stroke="#37475B" stroke-width="5" stroke-linecap="round"/>' +
          '<line x1="' + (o.x2 - 4) + '" y1="' + o.y + '" x2="' + (o.x2 - 10) + '" y2="218" stroke="#37475B" stroke-width="5" stroke-linecap="round"/>';
      }
      if (o.brackets) {
        s += '<line x1="' + (o.x1 + 4) + '" y1="' + o.y + '" x2="' + (o.x1 + 4) + '" y2="' + (o.y - 26) + '" stroke="#37475B" stroke-width="4" stroke-linecap="round"/>' +
          '<line x1="' + (o.x2 - 4) + '" y1="' + o.y + '" x2="' + (o.x2 - 4) + '" y2="' + (o.y - 26) + '" stroke="#37475B" stroke-width="4" stroke-linecap="round"/>' +
          '<line x1="' + (o.x1 - 12) + '" y1="' + (o.y - 26) + '" x2="' + (o.x1 + 8) + '" y2="' + (o.y - 26) + '" stroke="#37475B" stroke-width="4" stroke-linecap="round"/>' +
          '<line x1="' + (o.x2 - 8) + '" y1="' + (o.y - 26) + '" x2="' + (o.x2 + 12) + '" y2="' + (o.y - 26) + '" stroke="#37475B" stroke-width="4" stroke-linecap="round"/>';
      }
      return s;
    },
    dips: function (o) {
      var far = o.y - 9;
      return '<line x1="' + (o.x1 + 14) + '" y1="' + far + '" x2="' + (o.x2 - 14) + '" y2="' + far + '" stroke="#334255" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="' + (o.x1 + 14) + '" y1="' + far + '" x2="' + (o.x1 - 6) + '" y2="218" stroke="#2C3A4C" stroke-width="4.5" stroke-linecap="round"/>' +
        '<line x1="' + (o.x2 - 14) + '" y1="' + far + '" x2="' + (o.x2 + 6) + '" y2="218" stroke="#2C3A4C" stroke-width="4.5" stroke-linecap="round"/>' +
        '<line x1="' + o.x1 + '" y1="' + o.y + '" x2="' + o.x2 + '" y2="' + o.y + '" stroke="url(#calBar)" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="' + o.x1 + '" y1="' + (o.y - 1.5) + '" x2="' + o.x2 + '" y2="' + (o.y - 1.5) + '" stroke="rgba(255,255,255,0.32)" stroke-width="1.3" stroke-linecap="round"/>' +
        '<line x1="' + (o.x1 + 10) + '" y1="' + o.y + '" x2="' + (o.x1 - 12) + '" y2="218" stroke="#37475B" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="' + (o.x2 - 10) + '" y1="' + o.y + '" x2="' + (o.x2 + 12) + '" y2="218" stroke="#37475B" stroke-width="5" stroke-linecap="round"/>';
    },
    bench: function (o) {
      return '<rect x="' + (o.x1) + '" y="' + o.y + '" width="' + (o.x2 - o.x1) + '" height="8" rx="3.5" fill="#3B4C61"/>' +
        '<rect x="' + (o.x1 + 2) + '" y="' + (o.y + 1.5) + '" width="' + (o.x2 - o.x1 - 4) + '" height="2" rx="1" fill="rgba(255,255,255,0.18)"/>' +
        '<line x1="' + (o.x1 + 12) + '" y1="' + (o.y + 8) + '" x2="' + (o.x1 + 12) + '" y2="218" stroke="#37475B" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="' + (o.x2 - 12) + '" y1="' + (o.y + 8) + '" x2="' + (o.x2 - 12) + '" y2="218" stroke="#37475B" stroke-width="5" stroke-linecap="round"/>';
    },
    wall: function (o) {
      var s = '<line x1="' + o.x + '" y1="4" x2="' + o.x + '" y2="216" stroke="#42536A" stroke-width="5" stroke-linecap="round"/>';
      for (var y = 14; y < 212; y += 20) {
        s += '<line x1="' + (o.x + 4) + '" y1="' + y + '" x2="' + (o.x + 20) + '" y2="' + (y - 8) + '" stroke="rgba(66,83,106,0.55)" stroke-width="2" stroke-linecap="round"/>';
      }
      return s;
    },
    pole: function (o) {
      return '<line x1="' + o.x + '" y1="' + o.y1 + '" x2="' + o.x + '" y2="214" stroke="#4A5C72" stroke-width="8" stroke-linecap="round"/>' +
        '<line x1="' + (o.x - 12) + '" y1="214" x2="' + (o.x + 12) + '" y2="214" stroke="#37475B" stroke-width="6" stroke-linecap="round"/>';
    },
    diamond: function (o) {
      return '<path d="M ' + o.x + ' ' + (o.y - 11) + ' L ' + (o.x + 11) + ' ' + o.y + ' L ' + o.x + ' ' + (o.y + 11) + ' L ' + (o.x - 11) + ' ' + o.y + ' Z" fill="rgba(45,212,191,0.12)" stroke="rgba(45,212,191,0.55)" stroke-width="2"/>';
    }
  };

  function appStr(list) {
    var s = '';
    (list || ['floor']).forEach(function (a) {
      if (typeof a === 'string') { s += AP[a](); }
      else { s += AP[a.t](a); }
    });
    return s;
  }

  /* ------------------------------- target-muscle glow -------------------------- */
  function segEl(a, b, f, rx, ry) {
    var p = lerpP(a, b, f);
    var r = -ang(b[0] - a[0], b[1] - a[1]);
    return { x: p[0], y: p[1], rx: rx, ry: ry, rot: r };
  }

  function computeGlow(groups, J) {
    var out = [];
    groups.forEach(function (g) {
      var i;
      if (g === 'chest') out.push(segEl(J.p, J.sc, 0.68, 11, 8.5));
      else if (g === 'lats' || g === 'back') out.push(segEl(J.p, J.sc, 0.60, 13, 10.5));
      else if (g === 'upper_back') out.push(segEl(J.p, J.sc, 0.82, 12, 8.5));
      else if (g === 'traps') out.push({ x: J.sc[0], y: J.sc[1], rx: 13, ry: 8, rot: -J.ta });
      else if (g === 'shoulders') { for (i = 0; i < 2; i++) out.push({ x: J.sh[i][0], y: J.sh[i][1], rx: 8.5, ry: 8.5, rot: 0 }); }
      else if (g === 'biceps' || g === 'triceps') { for (i = 0; i < 2; i++) out.push(segEl(J.sh[i], J.el[i], 0.55, 8.5, 5.5)); }
      else if (g === 'forearms') { for (i = 0; i < 2; i++) out.push(segEl(J.el[i], J.wr[i], 0.5, 8, 5)); }
      else if (g === 'abs') out.push(segEl(J.p, J.sc, 0.40, 9, 12));
      else if (g === 'core') out.push(segEl(J.p, J.sc, 0.42, 11.5, 13));
      else if (g === 'obliques') out.push(segEl(J.p, J.sc, 0.42, 15, 9));
      else if (g === 'lower_back') out.push(segEl(J.p, J.sc, 0.22, 10.5, 9));
      else if (g === 'hip_flexors') out.push(segEl(J.p, J.sc, 0.16, 11, 10));
      else if (g === 'glutes') out.push({ x: J.p[0], y: J.p[1], rx: 13, ry: 12.5, rot: 0 });
      else if (g === 'quads' || g === 'hamstrings') { for (i = 0; i < 2; i++) out.push(segEl(J.hip[i], J.knee[i], 0.55, 11, 6.5)); }
      else if (g === 'calves') { for (i = 0; i < 2; i++) out.push(segEl(J.knee[i], J.ankle[i], 0.55, 10, 6)); }
    });
    return out;
  }

  /* --------------------------------- figure SVG -------------------------------- */
  var COL = {
    body: '#D8E4F1',
    far: '#9DB0C5',
    farSide: '#7C8FA5',
    shorts: '#22C7B4',
    shortsFar: '#178F83'
  };

  function P_lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }

  function line(a, b, w, color, op) {
    return '<line x1="' + f1(a[0]) + '" y1="' + f1(a[1]) + '" x2="' + f1(b[0]) + '" y2="' + f1(b[1]) + '" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round"' + (op !== undefined ? ' opacity="' + op + '"' : '') + '/>';
  }
  function lineB(a, b, w, color, op) {
    return '<line x1="' + f1(a[0]) + '" y1="' + f1(a[1]) + '" x2="' + f1(b[0]) + '" y2="' + f1(b[1]) + '" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="butt"' + (op !== undefined ? ' opacity="' + op + '"' : '') + '/>';
  }

  function renderFigure(J, anim, pulse) {
    var side = anim.view === 'side';
    var s = '';
    var gl = computeGlow(anim.glow || [], J);
    var k = 1 + 0.06 * Math.sin(pulse * Math.PI * 2);
    if (gl.length) {
      s += '<g filter="url(#calBlur)" opacity="0.9">';
      for (var g = 0; g < gl.length; g++) {
        var e = gl[g];
        s += '<ellipse cx="' + f1(e.x) + '" cy="' + f1(e.y) + '" rx="' + f1(e.rx * k) + '" ry="' + f1(e.ry * k) + '" fill="#2DD4BF" opacity="0.52" transform="rotate(' + f1(e.rot) + ' ' + f1(e.x) + ' ' + f1(e.y) + ')"/>';
      }
      s += '</g>';
    }

    function drawArm(i) {
      var c = COL.body;
      var o = '';
      o += line(J.sh[i], J.el[i], 10.5, c, 1);
      o += line(J.el[i], J.wr[i], 8.5, c, 1);
      o += '<circle cx="' + f1(J.hand[i][0]) + '" cy="' + f1(J.hand[i][1]) + '" r="4.6" fill="' + c + '"/>';
      return o;
    }
    function drawLeg(i) {
      var c = COL.body;
      var o = '';
      o += line(J.hip[i], J.knee[i], 12.5, c, 1);
      o += line(J.knee[i], J.ankle[i], 10.5, c, 1);
      // teal trainers on the feet
      o += line(J.ankle[i], J.toe[i], 7.5, COL.shorts, 1);
      return o;
    }

    // far-side limbs first (slightly offset + dimmed in side view for depth)
    if (side) {
      s += '<g transform="translate(-2.6 1.4)" opacity="0.48">' + drawLeg(0) + '</g>';
      s += '<g transform="translate(-2.4 1.2)" opacity="0.48">' + drawArm(0) + '</g>';
      s += drawLeg(1);
    } else {
      s += '<g opacity="0.96">' + drawLeg(0) + '</g>';
      s += '<g opacity="0.96">' + drawArm(0) + '</g>';
      s += drawLeg(1);
    }
    // torso
    var tc = COL.body;
    s += line(J.p, J.sc, 20.5, tc, 1);
    // slim teal waistband across the pelvis (flat ends = clean band)
    var wb0 = lerpP(J.p, J.sc, -0.02), wb1 = lerpP(J.p, J.sc, 0.05);
    s += lineB(wb0, wb1, 21.5, COL.shorts, 1);
    // neck + head
    var neck = lerpP(J.sc, J.head, 0.45);
    s += line(J.sc, neck, 6.5, tc, 1);
    s += '<circle cx="' + f1(J.head[0]) + '" cy="' + f1(J.head[1]) + '" r="' + DIM.headR + '" fill="' + tc + '"/>';
    // subtle head highlight (direction of gaze)
    var hd = [J.head[0] - J.sc[0], J.head[1] - J.sc[1]];
    var hl = Math.hypot(hd[0], hd[1]) || 1;
    s += '<circle cx="' + f1(J.head[0] + hd[0] / hl * 3.4) + '" cy="' + f1(J.head[1] + hd[1] / hl * 3.4) + '" r="5.6" fill="rgba(255,255,255,0.30)"/>';
    // near arm on top
    s += drawArm(1);
    return s;  }

  /* --------------------------------- animation specs --------------------------- */
  var ANIMS = {};

  function add(id, spec) {
    var def = spec.view === 'side'
      ? { view: 'side', sw: 0, hw: 0, eb: [-1, -1], kb: [1, 1], fa: -15 }
      : { view: 'front', sw: 13, hw: 9, eb: [1, -1], kb: [1, -1], fa: [-155, -25] };
    if (spec.sw !== undefined) def.sw = spec.sw;
    if (spec.hw !== undefined) def.hw = spec.hw;
    if (spec.eb !== undefined) def.eb = spec.eb;
    if (spec.kb !== undefined) def.kb = spec.kb;
    if (spec.fa !== undefined) def.fa = spec.fa;
    if (spec.al !== undefined) def.al = spec.al;
    var kf = [];
    var times = [];
    var acc = 0;
    spec.kf.forEach(function (k) {
      kf.push({ d: k[0], label: k[1], pose: normPose(k[2], def) });
      acc += k[0];
      times.push(acc);
    });
    ANIMS[id] = {
      id: id,
      view: spec.view || 'front',
      glow: spec.glow || [],
      apparatus: spec.apparatus || ['floor'],
      peak: spec.peak || 0,
      spin: spec.spin || 0,
      kf: kf,
      total: acc,
      ends: times,
      def: def,
      apStr: appStr(spec.apparatus || ['floor'])
    };
  }

  function sample(anim, t) {
    var T = anim.total;
    var x = ((t % T) + T) % T;
    var start = 0;
    for (var i = 0; i < anim.kf.length; i++) {
      var k = anim.kf[i];
      var end = start + k.d;
      if (x < end || i === anim.kf.length - 1) {
        var u = k.d > 0 ? clamp((x - start) / k.d, 0, 1) : 1;
        var e = u * u * (3 - 2 * u);
        var prev = anim.kf[(i - 1 + anim.kf.length) % anim.kf.length];
        var pose = interpPose(prev.pose, k.pose, e);
        return { pose: pose, label: k.label, idx: i, u: u };
      }
      start = end;
    }
    return { pose: anim.kf[0].pose, label: anim.kf[0].label, idx: 0, u: 0 };
  }

  function renderAt(id, t, pulse) {
    var anim = ANIMS[id];
    if (!anim) return '';
    var s = sample(anim, t);
    var J = solve(s.pose);
    var inner = anim.apStr + renderFigure(J, anim, pulse === undefined ? (t * 0.7) : pulse);
    return anim.spin ? '<g transform="rotate(' + anim.spin + ' 160 120)">' + inner + '</g>' : inner;
  }

  /* =================================== WARM-UP ================================== */

  add('shoulder_circles', {
    view: 'side', apparatus: ['floor'], glow: ['shoulders'], peak: 1,
    eb: [1, 1], kb: [1, 1], fa: -15,
    kf: [
      [0.45, 'چرخش رو به جلو', { p: [160, 161.5], ta: 90, ht: 0, h: [200, 118], f: [160, 209] }],
      [0.9, 'رو به بالا', { p: [160, 161.5], ta: 90, ht: -4, h: [160, 79], f: [160, 209] }],
      [0.9, 'رو به عقب', { p: [160, 161.5], ta: 90, ht: 3, h: [120, 116], f: [160, 209] }],
      [0.9, 'رو به پایین', { p: [160, 161.5], ta: 90, ht: 0, h: [160, 155], f: [160, 209] }]
    ]
  });

  add('wrist_rocks', {
    view: 'side', apparatus: ['floor'], glow: ['forearms'], peak: 1,
    eb: [-1, -1], kb: [1, 1], fa: 180,
    kf: [
      [0.9, 'عقب بردن وزن روی کف دست', { p: [148, 189], ta: 22, ht: -8, h: [201, 212], f: [124, 212] }],
      [1.0, 'جلو بردن وزن روی مچ', { p: [162, 189], ta: 16, ht: -4, h: [201, 212], f: [138, 212] }],
      [0.5, 'نگهداری ملایم روی مچ', { p: [162, 189], ta: 16, ht: -4, h: [201, 212], f: [138, 212] }],
      [1.0, 'برگشت به عقب', { p: [148, 189], ta: 22, ht: -8, h: [201, 212], f: [124, 212] }]
    ]
  });

  add('cat_cow', {
    view: 'side', apparatus: ['floor'], glow: ['back', 'abs'], peak: 1,
    eb: [-1, -1], kb: [1, 1], fa: 180,
    kf: [
      [0.5, 'وضعیت گاو (شکم پایین)', { p: [133, 186], ta: 19, ht: 32, h: [186, 212], f: [109, 210] }],
      [1.3, 'گرد کردن کمر (گربه)', { p: [131, 188], ta: 8, ht: -36, h: [186, 212], f: [107, 210] }],
      [0.5, 'نگهداری گربه', { p: [131, 188], ta: 8, ht: -36, h: [186, 212], f: [107, 210] }],
      [1.3, 'باز کردن سینه و کمر (گاو)', { p: [133, 186], ta: 19, ht: 32, h: [186, 212], f: [109, 210] }],
      [0.4, 'نگهداری گاو', { p: [133, 186], ta: 19, ht: 32, h: [186, 212], f: [109, 210] }]
    ]
  });

  add('deep_squat', {
    view: 'side', apparatus: ['floor'], glow: ['quads', 'glutes'], peak: 2,
    eb: [-1, -1], kb: [1, 1], fa: -15,
    kf: [
      [0.5, 'ایستاده', { p: [160, 161.5], ta: 90, ht: 0, h: [163, 159], f: [160, 209] }],
      [1.2, 'پایین رفتن در اسکات عمیق', { p: [146, 197], ta: 86, ht: 4, h: [184, 158], f: [162, 209] }],
      [1.5, 'نگهداری در اسکات عمیق', { p: [146, 197], ta: 86, ht: 4, h: [184, 158], f: [162, 209] }],
      [1.2, 'بالا آمدن', { p: [160, 161.5], ta: 90, ht: 0, h: [163, 159], f: [160, 209] }],
      [0.4, 'ایستاده', { p: [160, 161.5], ta: 90, ht: 0, h: [163, 159], f: [160, 209] }]
    ]
  });

  /* ===================================== PULL =================================== */

  add('dead_hang', {
    view: 'front', apparatus: ['floor', { t: 'bar', y: 36, x1: 96, x2: 224, posts: true }],
    glow: ['lats', 'forearms'], peak: 1, eb: [1, -1], kb: [1, -1], fa: [-115, -65],
    kf: [
      [0.8, 'آویزان کامل', { p: [160, 119.2], ta: 90, ht: 6, h: [[132, 36], [188, 36]], f: [[153, 167], [167, 167]] }],
      [2.2, 'نفس و رها کردن شانه‌ها', { p: [160, 119.2], ta: 92, ht: 8, h: [[132, 36], [188, 36]], f: [[151, 166.5], [165, 166.5]] }],
      [2.0, 'تاب ملایم و کنترل‌شده', { p: [160, 119.2], ta: 88, ht: 5, h: [[132, 36], [188, 36]], f: [[154, 166.5], [168, 167]] }]
    ]
  });

  add('scap_pullup', {
    view: 'front', apparatus: ['floor', { t: 'bar', y: 36, x1: 96, x2: 224, posts: true }],
    glow: ['upper_back', 'lats'], peak: 2, eb: [1, -1], kb: [1, -1], fa: [-115, -65],
    kf: [
      [0.8, 'آویزان کامل', { p: [160, 119.2], ta: 90, ht: 6, h: [[132, 36], [188, 36]], f: [[153, 167], [167, 167]] }],
      [1.1, 'جمع کردن کتف‌ها بدون خم کردن آرنج', { p: [160, 109.2], ta: 90, ht: 0, h: [[132, 36], [188, 36]], f: [[153, 157], [167, 157]] }],
      [0.5, 'نگهداری با کتف جمع', { p: [160, 109.2], ta: 90, ht: 0, h: [[132, 36], [188, 36]], f: [[153, 157], [167, 157]] }],
      [1.4, 'رها کردن آرام', { p: [160, 119.2], ta: 90, ht: 6, h: [[132, 36], [188, 36]], f: [[153, 167], [167, 167]] }]
    ]
  });

  add('inv_row', {
    view: 'side', apparatus: ['floor', { t: 'bar', y: 148, x1: 106, x2: 242, lowLegs: true }],
    glow: ['lats', 'biceps', 'upper_back'], peak: 2, eb: [1, 1], kb: [1, 1], fa: 80,
    kf: [
      [0.6, 'بدن صاف و آرنج‌ها باز', { p: [113.9, 198.9], ta: 17, ht: 0, h: [152, 148], f: [69, 212.9] }],
      [1.1, 'کشیدن سینه به میله', { p: [110.9, 188], ta: 30, ht: 0, h: [152, 148], f: [69.2, 212] }],
      [0.4, 'نگهداری با کتف جمع', { p: [110.9, 188], ta: 30, ht: 0, h: [152, 148], f: [69.2, 212] }],
      [1.4, 'پایین آمدن کنترل‌شده', { p: [113.9, 198.9], ta: 17, ht: 0, h: [152, 148], f: [69, 212.9] }]
    ]
  });

  add('neg_pullup', {
    view: 'front', apparatus: ['floor', { t: 'bar', y: 36, x1: 96, x2: 224, posts: true }],
    glow: ['lats', 'biceps', 'forearms'], peak: 0, eb: [1, -1], kb: [1, -1], fa: [-115, -65],
    kf: [
      [0.6, 'شروع از بالای میله', { p: [160, 86], ta: 90, ht: 4, h: [[132, 36], [188, 36]], f: [[153, 133], [167, 133]] }],
      [0.4, 'نگهداری بالا', { p: [160, 86], ta: 90, ht: 4, h: [[132, 36], [188, 36]], f: [[153, 133], [167, 133]] }],
      [3.0, 'پایین آمدن آهسته (حدود ۴ ثانیه)', { p: [160, 119.2], ta: 90, ht: 6, h: [[132, 36], [188, 36]], f: [[153, 167], [167, 167]] }],
      [0.4, 'آویزان کامل', { p: [160, 119.2], ta: 90, ht: 6, h: [[132, 36], [188, 36]], f: [[153, 167], [167, 167]] }],
      [0.6, 'پرش به بالای میله', { p: [160, 86], ta: 90, ht: 4, h: [[132, 36], [188, 36]], f: [[153, 133], [167, 133]] }]
    ]
  });

  add('pullup', {
    view: 'front', apparatus: ['floor', { t: 'bar', y: 36, x1: 96, x2: 224, posts: true }],
    glow: ['lats', 'biceps', 'forearms'], peak: 2, eb: [1, -1], kb: [1, -1], fa: [-115, -65],
    kf: [
      [0.8, 'آویزان کامل', { p: [160, 119.2], ta: 90, ht: 6, h: [[132, 36], [188, 36]], f: [[153, 167], [167, 167]] }],
      [1.3, 'بالا کشیدن تا چانه بالای میله', { p: [160, 84], ta: 90, ht: 2, h: [[132, 36], [188, 36]], f: [[154, 130.5], [166, 130.5]] }],
      [0.4, 'چانه بالای میله', { p: [160, 84], ta: 90, ht: 2, h: [[132, 36], [188, 36]], f: [[154, 130.5], [166, 130.5]] }],
      [1.6, 'پایین آمدن تا صاف شدن آرنج', { p: [160, 119.2], ta: 90, ht: 6, h: [[132, 36], [188, 36]], f: [[153, 167], [167, 167]] }]
    ]
  });

  add('explosive_pullup', {
    view: 'front', apparatus: ['floor', { t: 'bar', y: 36, x1: 96, x2: 224, posts: true }],
    glow: ['lats', 'biceps'], peak: 2, eb: [1, -1], kb: [-1, 1], fa: [-110, -70],
    kf: [
      [0.8, 'آویزان کامل', { p: [160, 119.2], ta: 90, ht: 6, h: [[132, 36], [188, 36]], f: [[153, 167], [167, 167]] }],
      [0.45, 'انفجار به بالا', { p: [160, 76], ta: 88, ht: 0, h: [[132, 36], [188, 36]], f: [[156, 123], [174, 123]] }],
      [0.2, 'سینه چسبیده به میله', { p: [160, 76], ta: 88, ht: 0, h: [[132, 36], [188, 36]], f: [[156, 123], [174, 123]] }],
      [1.1, 'پایین آمدن کنترل‌شده', { p: [160, 119.2], ta: 90, ht: 6, h: [[132, 36], [188, 36]], f: [[153, 167], [167, 167]] }]
    ]
  });

  add('archer_pullup', {
    view: 'front', apparatus: ['floor', { t: 'bar', y: 36, x1: 96, x2: 224, posts: true }],
    glow: ['lats', 'biceps', 'shoulders'], peak: 1, eb: [1, -1], kb: [1, -1], fa: [-115, -65],
    kf: [
      [0.6, 'آویزان با دست‌های باز', { p: [160, 119.9], ta: 90, ht: 4, h: [[134, 36], [186, 36]], f: [[153, 168], [167, 168]], eb: [1, -1] }],
      [1.3, 'کشش کمانی به سمت دست راست', { p: [184, 99], ta: 90, ht: 0, h: [[134, 36], [186, 36]], f: [[176, 147], [192, 147]], eb: [1, 1] }],
      [0.5, 'نگهداری سمت راست', { p: [184, 99], ta: 90, ht: 0, h: [[134, 36], [186, 36]], f: [[176, 147], [192, 147]], eb: [1, 1] }],
      [1.1, 'برگشت به مرکز', { p: [160, 119.9], ta: 90, ht: 4, h: [[134, 36], [186, 36]], f: [[153, 168], [167, 168]], eb: [1, -1] }],
      [1.3, 'کشش کمانی به سمت دست چپ', { p: [136, 99], ta: 90, ht: 0, h: [[134, 36], [186, 36]], f: [[128, 147], [144, 147]], eb: [-1, -1] }],
      [0.5, 'نگهداری سمت چپ', { p: [136, 99], ta: 90, ht: 0, h: [[134, 36], [186, 36]], f: [[128, 147], [144, 147]], eb: [-1, -1] }],
      [1.1, 'برگشت به مرکز', { p: [160, 119.9], ta: 90, ht: 4, h: [[134, 36], [186, 36]], f: [[153, 168], [167, 168]], eb: [1, -1] }]
    ]
  });

  add('muscleup', {
    view: 'front', apparatus: ['floor', { t: 'bar', y: 74, x1: 96, x2: 224, brackets: true }],
    glow: ['lats', 'biceps', 'triceps', 'chest'], peak: 4, eb: [1, -1], kb: [-1, 1], fa: [-110, -70],
    kf: [
      [0.7, 'آویزان کامل', { p: [160, 157.2], ta: 90, ht: 4, h: [[132, 74], [188, 74]], f: [[152, 204], [168, 204]] }],
      [0.45, 'کشیدن انفجارى تا قفسهٔ سینه', { p: [160, 126], ta: 90, ht: 0, h: [[132, 74], [188, 74]], f: [[154, 170], [166, 170]] }],
      [0.4, 'چرخش مچ‌ها و عبور از میله', { p: [160, 88], ta: 90, ht: 4, h: [[132, 74], [188, 74]], f: [[156, 116], [164, 116]], eb: [-1, 1] }],
      [0.45, 'قفل کردن آرنج‌ها در بالا', { p: [160, 78.8], ta: 90, ht: 0, h: [[132, 74], [188, 74]], f: [[153, 126.5], [167, 126.5]] }],
      [0.3, 'نگهداری در بالا', { p: [160, 78.8], ta: 90, ht: 0, h: [[132, 74], [188, 74]], f: [[153, 126.5], [167, 126.5]] }],
      [0.85, 'پایین آمدن کنترل‌شده', { p: [160, 157.2], ta: 90, ht: 4, h: [[132, 74], [188, 74]], f: [[152, 204], [168, 204]] }]
    ]
  });

  add('tuck_front_lever', {
    view: 'side', apparatus: ['floor', { t: 'bar', y: 36, x1: 104, x2: 216, posts: true }],
    glow: ['lats', 'abs'], peak: 2, eb: [1, 1], kb: [-1, -1], fa: 170,
    kf: [
      [0.8, 'آویزان کامل', { p: [160, 122], ta: 90, ht: 0, h: [160, 36], f: [160, 170] }],
      [1.4, 'رفتن به حالت افقی با زانوهای جمع', { p: [203.6, 84.1], ta: 172, ht: 0, h: [160, 36], f: [205, 82] }],
      [2.0, 'نگهداری فرانت لور جمع', { p: [203.6, 84.1], ta: 172, ht: 0, h: [160, 36], f: [205, 82] }],
      [1.4, 'پایین آمدن کنترل‌شده', { p: [160, 122], ta: 90, ht: 0, h: [160, 36], f: [160, 170] }]
    ]
  });

  /* ===================================== PUSH =================================== */

  add('incline_pushup', {
    view: 'side', apparatus: ['floor', { t: 'bench', x1: 194, x2: 258, y: 188 }],
    glow: ['chest', 'triceps', 'shoulders'], peak: 1, eb: [-1, -1], kb: [1, 1], fa: -100,
    kf: [
      [0.5, 'بالا، آرنج‌ها صاف', { p: [173.3, 174.8], ta: 39, ht: 0, h: [214, 188], f: [136, 205] }],
      [0.9, 'پایین رفتن تا نزدیکی لبه', { p: [179.9, 185.5], ta: 24, ht: 0, h: [214, 188], f: [136, 205] }],
      [0.2, 'سینه نزدیک لبه', { p: [179.9, 185.5], ta: 24, ht: 0, h: [214, 188], f: [136, 205] }],
      [0.9, 'فشار به بالا', { p: [173.3, 174.8], ta: 39, ht: 0, h: [214, 188], f: [136, 205] }]
    ]
  });

  add('knee_pushup', {
    view: 'side', apparatus: ['floor'], glow: ['chest', 'triceps'], peak: 1, eb: [-1, -1], kb: [1, 1], fa: 180,
    kf: [
      [0.5, 'بدن صاف از سر تا زانو', { p: [156.7, 187], ta: 20, ht: 0, h: [202, 213], f: [128, 211] }],
      [0.9, 'پایین رفتن', { p: [158, 188.5], ta: 8, ht: 0, h: [202, 213], f: [128, 211] }],
      [0.2, 'سینه نزدیک زمین', { p: [158, 188.5], ta: 8, ht: 0, h: [202, 213], f: [128, 211] }],
      [0.9, 'فشار به بالا', { p: [156.7, 187], ta: 20, ht: 0, h: [202, 213], f: [128, 211] }]
    ]
  });

  add('pushup', {
    view: 'side', apparatus: ['floor'], glow: ['chest', 'triceps', 'shoulders'], peak: 2, eb: [-1, -1], kb: [1, 1], fa: -70,
    kf: [
      [0.5, 'پلانک بالا، بدن صاف', { p: [160.8, 187.3], ta: 21, ht: 0, h: [206, 213.5], f: [116, 204.5] }],
      [0.9, 'پایین رفتن', { p: [163.9, 201.2], ta: 4, ht: 0, h: [206, 213.5], f: [116, 204.5] }],
      [0.2, 'سینه نزدیک زمین', { p: [163.9, 201.2], ta: 4, ht: 0, h: [206, 213.5], f: [116, 204.5] }],
      [0.9, 'فشار به بالا', { p: [160.8, 187.3], ta: 21, ht: 0, h: [206, 213.5], f: [116, 204.5] }]
    ]
  });

  add('diamond_pushup', {
    view: 'side', apparatus: ['floor', { t: 'diamond', x: 205, y: 213 }],
    glow: ['triceps', 'chest'], peak: 2, eb: [-1, -1], kb: [1, 1], fa: -70,
    kf: [
      [0.5, 'پلانک بالا، دست‌ها کنار هم', { p: [158.8, 187.3], ta: 21, ht: 0, h: [205, 213.5], f: [114, 204.5] }],
      [0.9, 'پایین رفتن با آرنج‌های چسبیده به تنه', { p: [162, 203.2], ta: 1.5, ht: 0, h: [205, 213.5], f: [114, 204.5] }],
      [0.2, 'سینه نزدیک زمین', { p: [162, 203.2], ta: 1.5, ht: 0, h: [205, 213.5], f: [114, 204.5] }],
      [0.9, 'فشار به بالا', { p: [158.8, 187.3], ta: 21, ht: 0, h: [205, 213.5], f: [114, 204.5] }]
    ]
  });

  add('archer_pushup', {
    view: 'front', sw: 13, hw: 9, al: 1.3, apparatus: ['matTop'], spin: 90,
    glow: ['chest', 'triceps', 'shoulders'], peak: 1, eb: [1, -1], kb: [1, 1], fa: [-60, -120],
    kf: [
      [0.5, 'پلانک بالا، دست‌ها پهن', { p: [160, 114], ta: 90, ht: 0, h: [[110, 88], [210, 88]], f: [[150, 162], [170, 162]], eb: [1, -1] }],
      [0.9, 'شیفت به راست و پایین رفتن', { p: [174, 118], ta: 90, ht: 0, h: [[110, 88], [210, 88]], f: [[162, 164], [182, 164]], eb: [1, -1] }],
      [0.9, 'فشار روی دست راست', { p: [172, 113], ta: 90, ht: 0, h: [[110, 88], [210, 88]], f: [[160, 161], [180, 161]], eb: [1, -1] }],
      [0.6, 'برگشت به مرکز', { p: [160, 114], ta: 90, ht: 0, h: [[110, 88], [210, 88]], f: [[150, 162], [170, 162]], eb: [1, -1] }],
      [0.9, 'شیفت به چپ و پایین رفتن', { p: [146, 118], ta: 90, ht: 0, h: [[110, 88], [210, 88]], f: [[138, 164], [158, 164]], eb: [1, -1] }],
      [0.9, 'فشار روی دست چپ', { p: [148, 113], ta: 90, ht: 0, h: [[110, 88], [210, 88]], f: [[140, 161], [160, 161]], eb: [1, -1] }],
      [0.6, 'برگشت به مرکز', { p: [160, 114], ta: 90, ht: 0, h: [[110, 88], [210, 88]], f: [[150, 162], [170, 162]], eb: [1, -1] }]
    ]
  });

  add('pseudo_planche', {
    view: 'side', apparatus: ['floor'], glow: ['shoulders', 'chest', 'triceps'], peak: 1, eb: [-1, -1], kb: [1, 1], fa: -70,
    kf: [
      [0.5, 'بالا، دست‌ها کنار کمر', { p: [169.4, 188], ta: 20.7, ht: 0, h: [200, 213], f: [124.5, 205] }],
      [1.0, 'جلو بردن بدن و پایین رفتن', { p: [174.4, 198.7], ta: 7.5, ht: 0, h: [200, 213], f: [126.8, 205] }],
      [0.2, 'سینه نزدیک زمین', { p: [174.4, 198.7], ta: 7.5, ht: 0, h: [200, 213], f: [126.8, 205] }],
      [1.0, 'فشار به بالا', { p: [169.4, 188], ta: 20.7, ht: 0, h: [200, 213], f: [124.5, 205] }]
    ]
  });

  add('planche_lean', {
    view: 'side', apparatus: ['floor'], glow: ['shoulders', 'core', 'chest'], peak: 2, eb: [1, 1], kb: [1, 1], fa: -70,
    kf: [
      [0.5, 'لین اولیه روی دست‌ها', { p: [174.7, 188.4], ta: 20.3, ht: 0, h: [204, 213], f: [129.7, 205] }],
      [1.3, 'جلو بردن شانه‌ها از دست‌ها', { p: [178, 189.1], ta: 19.4, ht: 0, h: [204, 213], f: [132.7, 205] }],
      [2.3, 'نگهداری لین پلانچ', { p: [178, 189.1], ta: 19.4, ht: 0, h: [204, 213], f: [132.7, 205] }],
      [1.2, 'برگشت به لین اولیه', { p: [174.7, 188.4], ta: 20.3, ht: 0, h: [204, 213], f: [129.7, 205] }]
    ]
  });

  add('bench_dip', {
    view: 'side', apparatus: ['floor', { t: 'bench', x1: 62, x2: 140, y: 176 }],
    glow: ['triceps', 'chest', 'shoulders'], peak: 1, eb: [-1, -1], kb: [1, 1], fa: -8,
    kf: [
      [0.5, 'بالا، آرنج‌ها صاف', { p: [146, 180], ta: 90, ht: 0, h: [135, 176], f: [184, 206] }],
      [0.9, 'پایین رفتن با آرنج‌های عقب', { p: [144, 202], ta: 90, ht: 0, h: [135, 176], f: [182, 206] }],
      [0.2, 'آرنج‌ها حدود ۹۰ درجه', { p: [144, 202], ta: 90, ht: 0, h: [135, 176], f: [182, 206] }],
      [0.9, 'فشار به بالا', { p: [146, 180], ta: 90, ht: 0, h: [135, 176], f: [184, 206] }]
    ]
  });

  add('dip', {
    view: 'side', apparatus: ['floor', { t: 'dips', y: 150, x1: 118, x2: 202 }],
    glow: ['triceps', 'chest', 'shoulders'], peak: 1, eb: [-1, -1], kb: [-1, -1], fa: -25,
    kf: [
      [0.5, 'بالا، آرنج‌ها کامل صاف', { p: [158, 152.5], ta: 90, ht: 0, h: [162, 150], f: [150, 199] }],
      [1.1, 'پایین رفتن تا بازوها موازی زمین', { p: [156, 176], ta: 90, ht: 0, h: [162, 150], f: [142, 204] }],
      [0.2, 'پایین دیپ', { p: [156, 176], ta: 90, ht: 0, h: [162, 150], f: [142, 204] }],
      [1.1, 'فشار به بالا', { p: [158, 152.5], ta: 90, ht: 0, h: [162, 150], f: [150, 199] }]
    ]
  });

  add('pike_pushup', {
    view: 'side', apparatus: ['floor'], glow: ['shoulders', 'triceps', 'chest'], peak: 1, eb: [1, 1], kb: [-1, -1], fa: -60,
    kf: [
      [0.5, 'وضعیت هفت، باسن بالا', { p: [120, 157], ta: -37, ht: 0, h: [180, 213], f: [110, 203] }],
      [1.0, 'پایین رفتن تا نزدیک زمین', { p: [122, 155], ta: -55, ht: 0, h: [180, 213], f: [112, 201] }],
      [0.25, 'تاج سر نزدیک زمین', { p: [122, 155], ta: -55, ht: 0, h: [180, 213], f: [112, 201] }],
      [1.0, 'فشار به بالا', { p: [120, 157], ta: -37, ht: 0, h: [180, 213], f: [110, 203] }]
    ]
  });

  add('handstand', {
    view: 'side', apparatus: ['floor', { t: 'wall', x: 164 }],
    glow: ['shoulders', 'triceps', 'core'], peak: 2, eb: [1, 1], kb: [-1, -1], fa: 70,
    kf: [
      [0.5, 'هندستند با تکیه به دیوار', { p: [146, 127], ta: -92, ht: 0, h: [146, 213], f: [160, 83] }],
      [1.2, 'سفت کردن شکم و تنظیم تعادل', { p: [148, 127], ta: -93, ht: 0, h: [146, 213], f: [161, 82] }],
      [2.4, 'نگهداری هندستند', { p: [148, 127], ta: -93, ht: 0, h: [146, 213], f: [161, 82] }],
      [1.0, 'تنظیم مجدد', { p: [146, 127], ta: -92, ht: 0, h: [146, 213], f: [160, 83] }]
    ]
  });

  add('hspu', {
    view: 'side', apparatus: ['floor', { t: 'wall', x: 164 }],
    glow: ['shoulders', 'triceps'], peak: 1, eb: [-1, -1], kb: [-1, -1], fa: 70,
    kf: [
      [0.5, 'هندستند بالا، آرنج‌ها صاف', { p: [146, 127], ta: -92, ht: 0, h: [146, 213], f: [160, 83] }],
      [1.1, 'پایین رفتن تا نزدیکی زمین', { p: [144, 144], ta: -90, ht: 0, h: [146, 213], f: [158, 100] }],
      [0.2, 'تاج سر نزدیک زمین', { p: [144, 144], ta: -90, ht: 0, h: [146, 213], f: [158, 100] }],
      [1.1, 'فشار شانه‌ها به بالا', { p: [146, 127], ta: -92, ht: 0, h: [146, 213], f: [160, 83] }]
    ]
  });

  /* ===================================== CORE =================================== */

  add('plank', {
    view: 'side', apparatus: ['floor'], glow: ['core', 'abs', 'shoulders'], peak: 1, eb: [-1, -1], kb: [1, 1], fa: -60,
    kf: [
      [0.6, 'پلانک روی ساعد، بدن صاف', { p: [146.8, 199.3], ta: 10.9, ht: 8, h: [217, 211], f: [100, 206] }],
      [1.8, 'نگهداری — نفس منظم', { p: [147.5, 198.2], ta: 11.8, ht: 8, h: [217, 211], f: [100, 206] }],
      [1.8, 'نگهداری مداوم', { p: [146.8, 199.3], ta: 10.9, ht: 8, h: [217, 211], f: [100, 206] }]
    ]
  });

  add('side_plank', {
    view: 'front', apparatus: ['floor'], glow: ['obliques', 'core', 'shoulders'], peak: 1,
    eb: [-1, 1], kb: [1, 1], fa: [0, 0],
    kf: [
      [0.6, 'پلانک پهلو روی ساعد', { p: [196, 176], ta: 180, ht: 0, h: [[178, 212], [148, 123]], f: [[238, 205], [238, 190]] }],
      [1.8, 'لگن بالا و دست آزاد به سمت بالا', { p: [196, 174], ta: 180, ht: 0, h: [[178, 212], [148, 121]], f: [[238, 203], [238, 188]] }],
      [1.8, 'نگهداری پلانک پهلو', { p: [196, 176], ta: 180, ht: 0, h: [[178, 212], [148, 123]], f: [[238, 205], [238, 190]] }]
    ]
  });

  add('hollow_hold', {
    view: 'side', apparatus: ['floor'], glow: ['core', 'abs', 'hip_flexors'], peak: 2, eb: [-1, -1], kb: [1, 1], fa: -10,
    kf: [
      [0.6, 'شروع: زانوها جمع، دست‌ها کنار بدن', { p: [168, 203], ta: 180, ht: 0, h: [164, 209], f: [186, 188] }],
      [1.1, 'باز کردن بدن به حالت هالو', { p: [168, 203], ta: 172, ht: 0, h: [86, 181], f: [203, 172] }],
      [2.2, 'نگهداری هالو؛ کمر چسبیده به زمین', { p: [168, 203], ta: 172, ht: 0, h: [86, 181], f: [203, 172] }],
      [1.1, 'برگشت به حالت جمع', { p: [168, 203], ta: 180, ht: 0, h: [164, 209], f: [186, 188] }]
    ]
  });

  add('arch_hold', {
    view: 'side', apparatus: ['floor'], glow: ['lower_back', 'glutes', 'upper_back'], peak: 2, eb: [-1, -1], kb: [-1, -1], fa: 190, kb2: 1,
    kf: [
      [0.6, 'دست و پا کشیده روی زمین', { p: [150, 208], ta: 0, ht: 0, h: [234, 209], f: [104, 210] }],
      [1.1, 'بلند کردن سینه و پاها', { p: [150, 200], ta: 8, ht: 12, h: [230, 180], f: [106, 186], fa: 200 }],
      [2.0, 'نگهداری قوس پشت (سوپرمن)', { p: [150, 200], ta: 8, ht: 12, h: [230, 180], f: [106, 186], fa: 200 }],
      [1.1, 'پایین آمدن کنترل‌شده', { p: [150, 208], ta: 0, ht: 0, h: [234, 209], f: [104, 210], fa: 190 }]
    ]
  });

  add('hanging_knee_raise', {
    view: 'side', apparatus: ['floor', { t: 'bar', y: 36, x1: 104, x2: 216, posts: true }],
    glow: ['abs', 'hip_flexors'], peak: 2, eb: [1, 1], kb: [1, 1], fa: -90,
    kf: [
      [0.7, 'آویزان کامل', { p: [160, 122], ta: 90, ht: 0, h: [160, 36], f: [160, 170] }],
      [0.9, 'بالا آوردن زانوها تا بالای باسن', { p: [158, 121], ta: 86, ht: 0, h: [160, 36], f: [174, 131], fa: -100 }],
      [0.3, 'نگهداری با زانوهای بالا', { p: [158, 121], ta: 86, ht: 0, h: [160, 36], f: [174, 131], fa: -100 }],
      [1.5, 'پایین آوردن آرام بدون تاب', { p: [160, 122], ta: 90, ht: 0, h: [160, 36], f: [160, 170], fa: -90 }]
    ]
  });

  add('tuck_lsit', {
    view: 'side', apparatus: ['floor'], glow: ['abs', 'hip_flexors', 'triceps', 'shoulders'], peak: 2,
    eb: [-1, -1], kb: [1, 1], fa: 30,
    kf: [
      [0.5, 'نشسته، دست‌ها کنار باسن', { p: [164, 213], ta: 84, ht: 0, h: [172, 210], f: [196, 209], fa: 0 }],
      [1.2, 'بلند کردن پاها و جمع کردن زانوها', { p: [164, 211], ta: 78, ht: 0, h: [172, 210], f: [196, 205], fa: 30 }],
      [2.0, 'نگهداری ال‌سیت جمع', { p: [164, 211], ta: 78, ht: 0, h: [172, 210], f: [196, 205], fa: 30 }],
      [1.2, 'پایین آمدن کنترل‌شده', { p: [164, 213], ta: 84, ht: 0, h: [172, 210], f: [196, 209], fa: 0 }]
    ]
  });

  add('lsit', {
    view: 'side', apparatus: ['floor'], glow: ['abs', 'hip_flexors', 'quads', 'triceps'], peak: 2,
    eb: [-1, -1], kb: [1, 1], fa: 30,
    kf: [
      [0.5, 'شروع از ال‌سیت جمع', { p: [164, 211], ta: 78, ht: 0, h: [172, 210], f: [196, 205], fa: 30 }],
      [1.3, 'صاف کردن پاها تا زاویهٔ ۹۰ درجه', { p: [164, 211], ta: 80, ht: 0, h: [172, 210], f: [210, 199], fa: 25 }],
      [2.0, 'نگهداری ال‌سیت کامل', { p: [164, 211], ta: 80, ht: 0, h: [172, 210], f: [210, 199], fa: 25 }],
      [1.3, 'جمع کردن دوبارهٔ پاها', { p: [164, 211], ta: 78, ht: 0, h: [172, 210], f: [196, 205], fa: 30 }]
    ]
  });

  /* ===================================== LEGS =================================== */

  add('assisted_squat', {
    view: 'side', apparatus: ['floor', { t: 'pole', x: 196, y1: 94 }],
    glow: ['quads', 'glutes'], peak: 2, eb: [-1, -1], kb: [1, 1], fa: -15,
    kf: [
      [0.5, 'ایستاده با دست روی تکیه', { p: [160, 161.5], ta: 90, ht: 0, h: [188, 132], f: [160, 209] }],
      [1.3, 'پایین رفتن با کمک دست‌ها', { p: [150, 190], ta: 80, ht: 0, h: [188, 132], f: [160, 209] }],
      [0.5, 'نگهداری در پایین', { p: [150, 190], ta: 80, ht: 0, h: [188, 132], f: [160, 209] }],
      [1.2, 'فشار پاها و بالا آمدن', { p: [160, 161.5], ta: 90, ht: 0, h: [188, 132], f: [160, 209] }]
    ]
  });

  add('squat', {
    view: 'side', apparatus: ['floor'], glow: ['quads', 'glutes'], peak: 2, eb: [-1, -1], kb: [1, 1], fa: -15,
    kf: [
      [0.5, 'ایستاده، پاها به عرض شانه', { p: [160, 161.5], ta: 90, ht: 0, h: [162, 159], f: [160, 209] }],
      [1.2, 'باسن عقب و پایین تا موازی زمین', { p: [150, 187], ta: 84, ht: 0, h: [194, 146], f: [160, 209] }],
      [0.3, 'پایین اسکات', { p: [150, 187], ta: 84, ht: 0, h: [194, 146], f: [160, 209] }],
      [1.1, 'بالا آمدن با فشار پاها', { p: [160, 161.5], ta: 90, ht: 0, h: [162, 159], f: [160, 209] }]
    ]
  });

  add('reverse_lunge', {
    view: 'side', apparatus: ['floor'], glow: ['quads', 'glutes', 'hamstrings'], peak: 2,
    eb: [-1, -1], kb: [-1, 1], fa: [-70, -8],
    kf: [
      [0.5, 'ایستاده', { p: [160, 161.5], ta: 90, ht: 0, h: [162, 159], f: [[160, 209], [160, 209]], fa: [-15, -15] }],
      [1.3, 'قدم به عقب و پایین رفتن', { p: [160, 189], ta: 88, ht: 0, h: [190, 148], f: [[118, 205], [186, 209]], fa: [-70, -8] }],
      [0.4, 'نگهداری در لانج', { p: [160, 189], ta: 88, ht: 0, h: [190, 148], f: [[118, 205], [186, 209]], fa: [-70, -8] }],
      [1.2, 'برگشت به حالت ایستاده', { p: [160, 161.5], ta: 90, ht: 0, h: [162, 159], f: [[160, 209], [160, 209]], fa: [-15, -15] }]
    ]
  });

  add('bulgarian_split_squat', {
    view: 'side', apparatus: ['floor', { t: 'bench', x1: 78, x2: 150, y: 188 }],
    glow: ['quads', 'glutes'], peak: 2, eb: [-1, -1], kb: [1, 1], fa: [200, -10],
    kf: [
      [0.5, 'پای عقب روی نیمکت', { p: [160, 172], ta: 86, ht: 0, h: [194, 132], f: [[118, 186], [184, 209]], fa: [200, -10] }],
      [1.3, 'پایین رفتن تا زانوی جلو ۹۰ درجه', { p: [160, 190], ta: 80, ht: 0, h: [196, 148], f: [[118, 186], [184, 209]], fa: [200, -10] }],
      [0.4, 'نگهداری در پایین', { p: [160, 190], ta: 80, ht: 0, h: [196, 148], f: [[118, 186], [184, 209]], fa: [200, -10] }],
      [1.2, 'بالا آمدن با پای جلو', { p: [160, 172], ta: 86, ht: 0, h: [194, 132], f: [[118, 186], [184, 209]], fa: [200, -10] }]
    ]
  });

  add('glute_bridge', {
    view: 'side', apparatus: ['floor'], glow: ['glutes', 'hamstrings'], peak: 2, eb: [-1, -1], kb: [1, 1], fa: -8,
    kf: [
      [0.5, 'روی زمین، زانوها خم', { p: [150, 203], ta: 180, ht: 0, h: [146, 208], f: [186, 206] }],
      [0.9, 'بالا بردن باسن با فشار گلوت', { p: [146, 185], ta: 204.2, ht: -24, h: [146, 208], f: [182, 205] }],
      [0.5, 'انقباض باسن در بالا', { p: [146, 185], ta: 204.2, ht: -24, h: [146, 208], f: [182, 205] }],
      [0.9, 'پایین آمدن کنترل‌شده', { p: [150, 203], ta: 180, ht: 0, h: [146, 208], f: [186, 206] }]
    ]
  });

  add('hip_hinge', {
    view: 'side', apparatus: ['floor'], glow: ['hamstrings', 'glutes', 'lower_back'], peak: 2, eb: [-1, -1], kb: [1, 1], fa: -15,
    kf: [
      [0.5, 'ایستاده، زانوها کمی خم', { p: [160, 161.5], ta: 90, ht: 0, h: [162, 159], f: [160, 209] }],
      [0.6, 'باسن عقب، تنه به جلو با کمر صاف', { p: [154, 165], ta: 61, ht: 0, h: [179, 167], f: [159, 209] }],
      [0.6, 'باسن عقب، تنه به جلو با کمر صاف', { p: [148, 168], ta: 32, ht: 0, h: [189, 183], f: [158, 209] }],
      [0.5, 'کشش همسترینگ', { p: [148, 168], ta: 32, ht: 0, h: [189, 183], f: [158, 209] }],
      [0.6, 'برگشت با فشار باسن', { p: [154, 165], ta: 61, ht: 0, h: [179, 167], f: [159, 209] }],
      [0.5, 'برگشت با فشار باسن', { p: [160, 161.5], ta: 90, ht: 0, h: [162, 159], f: [160, 209] }]
    ]
  });

  add('side_leg_raise', {
    view: 'front', apparatus: ['floor'], glow: ['glutes', 'obliques'], peak: 2,
    eb: [1, 1], kb: [1, 1], fa: [0, 0],
    kf: [
      [0.5, 'دراز کشیده به پهلو', { p: [196, 190], ta: 180, ht: 0, h: [[114, 204], [188, 181]], f: [[240, 208], [240, 190]] }],
      [0.9, 'بالا بردن پای بالایی', { p: [196, 190], ta: 180, ht: 0, h: [[114, 204], [186, 178]], f: [[240, 208], [228, 148]], fa: [0, 25] }],
      [0.3, 'نگهداری در بالا', { p: [196, 190], ta: 180, ht: 0, h: [[114, 204], [186, 178]], f: [[240, 208], [228, 148]], fa: [0, 25] }],
      [1.0, 'پایین آوردن آرام پا', { p: [196, 190], ta: 180, ht: 0, h: [[114, 204], [188, 181]], f: [[240, 208], [240, 190]], fa: [0, 0] }]
    ]
  });

  add('calf_raise', {
    view: 'side', apparatus: ['floor'], glow: ['calves'], peak: 2, eb: [1, 1], kb: [1, 1], fa: -12,
    kf: [
      [0.5, 'پاشنه‌ها روی زمین', { p: [160, 161.5], ta: 90, ht: 0, h: [162, 159], f: [160, 209] }],
      [0.5, 'بالا آمدن روی پنجه‌ها', { p: [160, 154.5], ta: 90, ht: 0, h: [162, 152], f: [164, 202], fa: -54 }],
      [0.7, 'نگهداری در بالا', { p: [160, 154.5], ta: 90, ht: 0, h: [162, 152], f: [164, 202], fa: -54 }],
      [0.9, 'پایین آمدن آرام تا کشش ساق', { p: [160, 161.5], ta: 90, ht: 0, h: [162, 159], f: [160, 209], fa: -12 }]
    ]
  });

  /* --------------------------------- public API -------------------------------- */
  function peakTime(id) {
    var anim = ANIMS[id];
    return anim.ends[clamp(anim.peak, 0, anim.ends.length - 1)] - 0.001;
  }

  function staticSvg(id, opts) {
    opts = opts || {};
    var anim = ANIMS[id];
    if (!anim) return '';
    var t = opts.t !== undefined ? opts.t : peakTime(id);
    var s = sample(anim, t);
    var J = solve(s.pose);
    var inner = anim.apStr + renderFigure(J, anim, 0.25);
    if (anim.spin) inner = '<g transform="rotate(' + anim.spin + ' 160 120)">' + inner + '</g>';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + inner + '</svg>';
  }

  function mount(host, id, opts) {
    opts = opts || {};
    var anim = ANIMS[id];
    if (!anim) return null;
    var rot = anim.spin ? ' transform="rotate(' + anim.spin + ' 160 120)"' : '';
    host.innerHTML = '<svg class="anim-canvas" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg">' +
      '<g' + rot + '><g class="ap">' + anim.apStr + '</g><g class="fg"></g></g></svg>';
    var fg = host.querySelector('.fg');
    var time = opts.t !== undefined ? opts.t : 0;
    var speed = opts.speed || 1;
    var playing = true;
    var last = 0;
    var raf = 0;
    var curLabel = '';
    var destroyed = false;

    function draw() {
      var s = sample(anim, time);
      var J = solve(s.pose);
      fg.innerHTML = renderFigure(J, anim, (time * 0.7) % 1);
      if (s.label !== curLabel) {
        curLabel = s.label;
        if (typeof opts.onPhase === 'function') opts.onPhase(s.label, s.idx);
      }
    }
    function frame(now) {
      if (destroyed) return;
      if (!last) last = now;
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (playing) time = (time + dt * speed) % anim.total;
      draw();
      raf = requestAnimationFrame(frame);
    }
    draw();
    raf = requestAnimationFrame(frame);

    return {
      play: function () { playing = true; last = 0; },
      pause: function () { playing = false; },
      isPlaying: function () { return playing; },
      toggle: function () { playing = !playing; last = 0; return playing; },
      setSpeed: function (x) { speed = x; },
      getSpeed: function () { return speed; },
      seek: function (t) { time = ((t % anim.total) + anim.total) % anim.total; draw(); },
      time: function () { return time; },
      total: anim.total,
      destroy: function () { destroyed = true; cancelAnimationFrame(raf); host.innerHTML = ''; }
    };
  }

  /* Mathematical audit: every limb must reach its IK target at every keyframe */
  function audit() {
    var out = [];
    Object.keys(ANIMS).forEach(function (id) {
      var anim = ANIMS[id];
      var maxRes = 0, worst = '', worstLimb = '';
      var names = ['armL', 'legL', 'armR', 'legR'];
      var start = 0;
      for (var i = 0; i < anim.kf.length; i++) {
        var end = start + anim.kf[i].d;
        var samples = [start, (start + end) / 2, end - 0.0001];
        for (var k = 0; k < samples.length; k++) {
          var s = sample(anim, samples[k]);
          var J = solve(s.pose);
          for (var q = 0; q < 4; q++) {
            if (J.resid[q] > maxRes) { maxRes = J.resid[q]; worst = 'kf' + i + '@' + samples[k].toFixed(2); worstLimb = names[q]; }
          }
        }
        start = end;
      }
      out.push({ id: id, total: +anim.total.toFixed(2), kf: anim.kf.length, maxResidual: +maxRes.toFixed(2), worst: worst, limb: worstLimb });
    });
    return out;
  }

  window.CalAnim = {
    ANIMS: ANIMS,
    VIEW: { W: W, H: H },
    sample: sample,
    solve: solve,
    mount: mount,
    staticSvg: staticSvg,
    renderAt: renderAt,
    peakTime: peakTime,
    audit: audit,
    phaseAt: function (id, t) { return sample(ANIMS[id], t).label; }
  };
})();
