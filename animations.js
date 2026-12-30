/* ==========================================================================
   animations.js — v1.2 real anatomical animated WebP media layer
   Unified 40/40 set chosen by the user:
     • 39 clips — laurentwu/open-exercises-dataset (CC BY 4.0)
     • 1 clip — hip_hinge from yupipi93/open-exercises-3d (wger-1392) (CC BY-SA 4.0)
   Renders one cohesive soft-light stage card (#F6F8FB) inside the dark UI:
   animated <img>, subtle shimmer loader, fallback text, honest close-match
   badge/note, and a working Pause / Play toggle that freezes the current
   frame on an offscreen <canvas> (safe fallback: never breaks the animation).
   ========================================================================== */
(function () {
  'use strict';

  var VERSION = '1.2';
  var CLOSE_LABEL = 'نمایش حرکت نزدیک';

  /* exercise id -> verified local media file (media/*.webp) */
  var MEDIA = {
    shoulder_circles: { src: 'media/arm-circle.webp', origin: 'laurent', match: 'close', note: 'انیمیشن چرخش بازوی صاف را نشان می‌دهد؛ همان دایره‌های شانه است — آرام و کامل بچرخان.' },
    wrist_rocks: { src: 'media/quadruped-wrist-stretch.webp', origin: 'laurent', match: 'close', note: 'انیمیشن کشش مچ چهار‌دست‌وپا را نشان می‌دهد؛ همان آماده‌سازی مچ با رفت‌وبرگشت آرام وزن روی کف دست.' },
    cat_cow: { src: 'media/cat-cow.webp', origin: 'laurent', match: 'exact' },
    deep_squat: { src: 'media/deep-squat-hold.webp', origin: 'laurent', match: 'exact' },
    dead_hang: { src: 'media/dead-hang.webp', origin: 'laurent', match: 'exact' },
    scap_pullup: { src: 'media/scapular-pull-up.webp', origin: 'laurent', match: 'exact' },
    inv_row: { src: 'media/inverted-row.webp', origin: 'laurent', match: 'exact' },
    neg_pullup: { src: 'media/negative-pull-up.webp', origin: 'laurent', match: 'exact' },
    pullup: { src: 'media/pull-up.webp', origin: 'laurent', match: 'exact' },
    explosive_pullup: { src: 'media/chest-to-bar-pull-up.webp', origin: 'laurent', match: 'exact' },
    archer_pullup: { src: 'media/archer-pull-up.webp', origin: 'laurent', match: 'exact' },
    muscleup: { src: 'media/muscle-up.webp', origin: 'laurent', match: 'exact' },
    tuck_front_lever: { src: 'media/front-lever.webp', origin: 'laurent', match: 'close', note: 'انیمیشن فرانت لور کامل را نشان می‌دهد؛ شما زانوها را داخل سینه جمع کنید.' },
    incline_pushup: { src: 'media/incline-push-up.webp', origin: 'laurent', match: 'exact' },
    knee_pushup: { src: 'media/kneeling-push-up.webp', origin: 'laurent', match: 'exact' },
    pushup: { src: 'media/push-up.webp', origin: 'laurent', match: 'exact' },
    diamond_pushup: { src: 'media/diamond-push-up.webp', origin: 'laurent', match: 'exact' },
    archer_pushup: { src: 'media/archer-push-up.webp', origin: 'laurent', match: 'exact' },
    pseudo_planche: { src: 'media/pseudo-planche-push-up.webp', origin: 'laurent', match: 'exact' },
    planche_lean: { src: 'media/planche-lean.webp', origin: 'laurent', match: 'exact' },
    bench_dip: { src: 'media/bench-dip.webp', origin: 'laurent', match: 'exact' },
    dip: { src: 'media/chest-dip.webp', origin: 'laurent', match: 'exact' },
    pike_pushup: { src: 'media/pike-push-up.webp', origin: 'laurent', match: 'exact' },
    handstand: { src: 'media/handstand.webp', origin: 'laurent', match: 'close', note: 'هندستند آزاد (بدون دیوار) — شما با تکیه به دیوار اجرا کنید.' },
    hspu: { src: 'media/handstand-push-up.webp', origin: 'laurent', match: 'exact' },
    plank: { src: 'media/plank.webp', origin: 'laurent', match: 'exact' },
    side_plank: { src: 'media/side-plank.webp', origin: 'laurent', match: 'exact' },
    hollow_hold: { src: 'media/hollow-body-hold.webp', origin: 'laurent', match: 'exact' },
    arch_hold: { src: 'media/superman-hold.webp', origin: 'laurent', match: 'exact' },
    hanging_knee_raise: { src: 'media/hanging-knee-raise.webp', origin: 'laurent', match: 'exact' },
    tuck_lsit: { src: 'media/l-sit.webp', origin: 'laurent', match: 'close', note: 'ال‌سیت کامل (پاها صاف) — در نسخهٔ جمع، زانوها خم و به سینه نزدیک‌اند.' },
    lsit: { src: 'media/l-sit.webp', origin: 'laurent', match: 'exact' },
    assisted_squat: { src: 'media/sit-to-stand.webp', origin: 'laurent', match: 'close', note: 'بلند شدن از صندلی را نشان می‌دهد؛ شما اسکات را با گرفتن تکیه و کمک دست اجرا کنید.' },
    squat: { src: 'media/bodyweight-squat.webp', origin: 'laurent', match: 'exact' },
    reverse_lunge: { src: 'media/reverse-lunge.webp', origin: 'laurent', match: 'exact' },
    bulgarian_split_squat: { src: 'media/bulgarian-split-squat.webp', origin: 'laurent', match: 'exact' },
    glute_bridge: { src: 'media/glute-bridge.webp', origin: 'laurent', match: 'exact' },
    hip_hinge: { src: 'media/hip-hinge.webp', origin: 'open3d', match: 'exact' },
    side_leg_raise: { src: 'media/side-lying-hip-abduction.webp', origin: 'laurent', match: 'exact' },
    calf_raise: { src: 'media/bodyweight-standing-calf-raise.webp', origin: 'laurent', match: 'exact' }
  };

  var ICON = {
    pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M8.5 5v14M15.5 5v14"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg>'
  };

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* accepts an exercise object, an anim id string, or { anim, fa } */
  function resolve(ex) {
    if (ex && typeof ex === 'object') {
      var id = ex.anim || ex.id || '';
      return { id: id, fa: ex.fa || '', en: ex.en || '' };
    }
    var k = String(ex || '');
    return { id: k, fa: '', en: '' };
  }

  function entry(id) { return MEDIA[id] || null; }
  function isClose(id) { var m = MEDIA[id]; return !!(m && m.match === 'close'); }
  function closeNote(id) { var m = MEDIA[id]; return (m && m.match === 'close' && m.note) ? m.note : ''; }
  function srcFor(id) { var m = MEDIA[id]; return m ? (m.src + '?v=' + VERSION) : ''; }

  /* Unified soft-light stage HTML.
     opts.variant: 'thumb' (compact, for Today cards) | 'stage' (full modal stage)
     opts.badge:   show the amber «نمایش حرکت نزدیک» badge on close matches (default true)
     opts.eager:   load immediately (modal) instead of loading="lazy" */
  function renderExerciseMedia(ex, opts) {
    opts = opts || {};
    var info = resolve(ex);
    var m = MEDIA[info.id];
    var variant = opts.variant || 'stage';
    if (!m) {
      return '<div class="media-stage is-error"><div class="media-fallback">تصویر این حرکت در دسترس نیست</div></div>';
    }
    var src = m.src + '?v=' + VERSION;
    var close = m.match === 'close';

    if (variant === 'thumb') {
      return '<span class="thumb-media' + (close ? ' is-close' : '') + '" data-media-id="' + esc(info.id) + '">' +
        '<img class="media-img" src="' + esc(src) + '" alt="" draggable="false" decoding="async" loading="lazy">' +
      '</span>';
    }

    var alt = info.fa ? ('انیمیشن حرکت ' + info.fa) : 'انیمیشن حرکت';
    var badge = (opts.badge !== false && close)
      ? '<span class="media-close-badge">' + CLOSE_LABEL + '</span>' : '';
    var controls = opts.controls === false ? '' :
      '<div class="media-controls">' +
        '<button type="button" class="anim-btn media-toggle" data-media-toggle aria-label="توقف انیمیشن" aria-pressed="false">' + ICON.pause + '</button>' +
      '</div>';

    return '<div class="media-stage' + (close ? ' is-close' : '') + '" data-media-id="' + esc(info.id) + '">' +
      '<div class="media-frame">' +
        '<div class="media-shimmer" aria-hidden="true"></div>' +
        '<img class="media-img" src="' + esc(src) + '" alt="' + esc(alt) + '" draggable="false" decoding="async"' + (opts.eager === false ? ' loading="lazy"' : '') + '>' +
        '<div class="media-fallback" hidden>تصویر این حرکت در دسترس نیست</div>' +
        badge +
        controls +
      '</div>' +
    '</div>';
  }

  /* compact light thumbnail used inside Today exercise cards */
  function thumbHTML(ex) { return renderExerciseMedia(ex, { variant: 'thumb' }); }

  /* honest amber helper pill shown under the stage for the 6 close matches */
  function closeNoteHTML(id) {
    var note = closeNote(id);
    if (!note) return '';
    return '<div class="close-match-pill" role="note">' +
      '<span class="cmp-tag">' + CLOSE_LABEL + '</span>' +
      '<span class="cmp-text">' + esc(note) + '</span>' +
    '</div>';
  }

  /* Mounts the full stage inside `host` and wires the Pause / Play toggle.
     Pause freezes the current frame by drawing it on an offscreen canvas and
     swapping the <img> src to the captured data URL. If capture fails for any
     reason the animation simply keeps playing (never breaks). */
  function mount(host, id, opts) {
    opts = opts || {};
    var info = resolve(id);
    var m = MEDIA[info.id];
    host.innerHTML = renderExerciseMedia(info, { variant: 'stage', badge: true, controls: true, eager: true });

    var stage = host.querySelector('.media-stage');
    var img = host.querySelector('.media-img');
    var fallback = host.querySelector('.media-fallback');
    var btn = host.querySelector('[data-media-toggle]');
    var origSrc = m ? m.src + '?v=' + VERSION : '';
    var playing = true, destroyed = false, canvas = null;

    function markLoaded() { if (stage) stage.classList.add('is-loaded'); }
    function markError() {
      if (stage) stage.classList.add('is-error');
      if (fallback) fallback.hidden = false;
    }
    if (img) {
      if (img.complete && img.naturalWidth > 0) markLoaded();
      img.addEventListener('load', function () {
        if (destroyed) return;
        if (img.naturalWidth > 0) markLoaded();
      });
      img.addEventListener('error', function () {
        if (destroyed) return;
        // only treat the real media file failing as an error (not a canvas swap)
        if (!img.classList.contains('is-frozen')) markError();
      });
    }

    function syncBtn() {
      if (!btn) return;
      btn.innerHTML = playing ? ICON.pause : ICON.play;
      btn.setAttribute('aria-label', playing ? 'توقف انیمیشن' : 'پخش انیمیشن');
      btn.setAttribute('aria-pressed', playing ? 'false' : 'true');
      btn.classList.toggle('is-paused', !playing);
    }

    function freezeFrame() {
      try {
        if (!img || !img.naturalWidth || !img.naturalHeight) return false;
        canvas = canvas || document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        var ctx = canvas.getContext('2d');
        if (!ctx) return false;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        var url = '';
        try { url = canvas.toDataURL('image/webp'); } catch (e1) { url = ''; }
        if (!url || url.indexOf('data:image') !== 0) {
          try { url = canvas.toDataURL('image/png'); } catch (e2) { url = ''; }
        }
        if (!url || url.indexOf('data:image') !== 0) return false;
        img.classList.add('is-frozen');
        img.src = url;
        return true;
      } catch (e) {
        return false;
      }
    }

    function pause() {
      if (!playing) return false;
      if (!freezeFrame()) return false; // capture failed → keep animation playing
      playing = false;
      syncBtn();
      return true;
    }
    function play() {
      if (playing) return true;
      playing = true;
      if (img && origSrc) {
        img.classList.remove('is-frozen');
        img.src = origSrc;
      }
      syncBtn();
      return true;
    }
    function toggle() {
      if (playing) pause(); else play();
      return playing;
    }

    if (btn) btn.addEventListener('click', function () { toggle(); });

    syncBtn();

    return {
      id: info.id,
      entry: m,
      play: play,
      pause: pause,
      toggle: toggle,
      isPlaying: function () { return playing; },
      isFrozen: function () { return !!(img && img.classList.contains('is-frozen')); },
      img: img,
      stage: stage,
      destroy: function () {
        destroyed = true;
        canvas = null;
        try { host.innerHTML = ''; } catch (e) {}
      }
    };
  }

  /* backward-compatible shim: the old SVG engine's staticSvg → light thumbnail */
  function staticSvg(id) { return thumbHTML(id); }

  /* QA helper: full media table */
  function audit() {
    return Object.keys(MEDIA).map(function (k) {
      return { id: k, src: MEDIA[k].src + '?v=' + VERSION, origin: MEDIA[k].origin, match: MEDIA[k].match, note: MEDIA[k].note || '' };
    });
  }

  window.CalAnim = {
    VERSION: VERSION,
    MEDIA: MEDIA,
    CLOSE_LABEL: CLOSE_LABEL,
    entry: entry,
    isClose: isClose,
    closeNote: closeNote,
    closeNoteHTML: closeNoteHTML,
    srcFor: srcFor,
    renderExerciseMedia: renderExerciseMedia,
    thumbHTML: thumbHTML,
    staticSvg: staticSvg,
    mount: mount,
    audit: audit
  };
})();
