/* Motion, a Studio Kit piece (ideas/storybook.md, order step 1): animation as a pure function of time. The same t always
 * gives the same value, so a picture can be drawn for any moment, rendered frame by frame, sought, or played live, and
 * nothing drifts. No timers, no requestAnimationFrame, no Math.random: the caller passes t (seconds).
 *
 * One copy for every user: Studio's Video runtime is built from this file (video.go videoRuntimeJS: this file, then
 * videoruntime/runtime.js, which hands these helpers out as V.*), and the Kit's storybook pieces (cutout.js, pages.js)
 * use it. A plain script that sets globalThis.Motion, so it works both ways:
 *
 *   <script src="studio/kit/1/motion.js"></script>            or      import '../studio/kit/1/motion.js';  const M = globalThis.Motion;
 *
 *   M.clamp(x, a=0, b=1)   M.lerp(a, b, k)   M.ease.{linear,in,out,inOut,back,spring}
 *   M.tween(t, t0, t1, a, b, ease=inOut)    the value between a and b at t, moving from t0 to t1
 *   M.window(t, t0, t1, fade=0.3)           0→1 while appearing, 1 while shown, 1→0 while leaving
 *   M.mix('#rrggbb', '#rrggbb', k)          a colour between two
 *   M.rand(seed)                            a seeded generator: M.rand(7)() is the same every time
 *   M.keys(t, [[0, a], [1.2, b, ease], [2, c]], ease=inOut)
 *                                           keyframes: numbers, arrays of numbers or '#rrggbb' colours; a frame's own
 *                                           ease is used on the way into it; before the first / after the last: held
 *   M.stagger(t, i, {start=0, gap=0.12, dur=0.5, ease=out})
 *                                           0→1 progress of item i in a row that starts one after another
 *   M.seq([['enter', 1], ['look', 0.6], {name: 'run', dur: 2, gap: 0.2}], start=0)
 *                                           a timeline of named steps: .total, .at(name), .end(name),
 *                                           .p(t, name, ease=linear) (0→1 during that step), .current(t) (the name)
 *   M.along([[x, y], …], k, {smooth=false, closed=false})
 *                                           the point k (0→1) of the way along a path, by length: {x, y, angle}
 *                                           (smooth: a curve through the points instead of straight lines)
 *   M.loop(t, period)                       0→1 again and again
 *   M.sway(t, {period=3, amp=1, phase=0})   a gentle back and forth (−amp…amp), for breathing, leaves, tails
 *   M.blink(t, {every=4, dur=0.16, seed=1}) 0 open … 1 closed: an eye's blink, at slightly uneven, repeatable times
 */
(function (root) {
  "use strict";
  const M = { version: 1 };

  M.clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  M.lerp = (a, b, k) => a + (b - a) * k;
  M.ease = {
    linear: (k) => k,
    in: (k) => k * k * k,
    out: (k) => 1 - Math.pow(1 - k, 3),
    inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
    back: (k) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
    spring: (k) => 1 - Math.cos(k * Math.PI * 4.5) * Math.exp(-k * 6),
  };
  M.tween = (t, t0, t1, a, b, ease = M.ease.inOut) => M.lerp(a, b, ease(M.clamp((t - t0) / Math.max(1e-6, t1 - t0))));
  M.window = (t, t0, t1, fade = 0.3) => Math.min(M.clamp((t - t0) / fade), M.clamp((t1 - t) / fade));
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  M.mix = (c1, c2, k) => {
    const a = hex(c1), b = hex(c2);
    return "#" + a.map((x, i) => Math.round(M.lerp(x, b[i], M.clamp(k))).toString(16).padStart(2, "0")).join("");
  };
  M.rand = (seed) => { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

  // ---------------------------------------------------------------- keyframes
  const between = (a, b, k) => {
    if (typeof a === "number") return M.lerp(a, b, k);
    if (typeof a === "string" && a[0] === "#") return M.mix(a, b, k);
    if (Array.isArray(a)) return a.map((x, i) => M.lerp(x, b[i], k));
    return k < 1 ? a : b; // anything else (a pose name, an image) changes on arrival
  };
  M.keys = (t, frames, ease = M.ease.inOut) => {
    if (!frames || !frames.length) return undefined;
    if (t <= frames[0][0]) return frames[0][1];
    for (let i = 1; i < frames.length; i++) {
      const [t1, v1, e1] = frames[i];
      if (t < t1) {
        const [t0, v0] = frames[i - 1];
        return between(v0, v1, (e1 || ease)(M.clamp((t - t0) / Math.max(1e-6, t1 - t0))));
      }
    }
    return frames[frames.length - 1][1];
  };

  // ---------------------------------------------------------------- one after another
  M.stagger = (t, i, o = {}) => {
    const start = o.start || 0, gap = o.gap == null ? 0.12 : o.gap, dur = o.dur == null ? 0.5 : o.dur;
    const t0 = start + i * gap;
    return (o.ease || M.ease.out)(M.clamp((t - t0) / Math.max(1e-6, dur)));
  };
  M.seq = (steps, start = 0) => {
    const at = {}, end = {}, order = [];
    let t = start;
    for (const s of steps) {
      const name = Array.isArray(s) ? s[0] : s.name, dur = Math.max(0, +(Array.isArray(s) ? s[1] : s.dur) || 0);
      t += Array.isArray(s) ? 0 : +(s.gap || 0);
      at[name] = t; end[name] = t + dur; order.push(name); t += dur;
    }
    return {
      total: t - start, start, names: order,
      at: (n) => (n in at ? at[n] : start),
      end: (n) => (n in end ? end[n] : start),
      p: (tt, n, ease = M.ease.linear) => (n in at ? ease(M.clamp((tt - at[n]) / Math.max(1e-6, end[n] - at[n]))) : 0),
      current: (tt) => { for (const n of order) if (tt >= at[n] && tt < end[n]) return n; return null; },
    };
  };

  // ---------------------------------------------------------------- along a path
  const paths = new WeakMap();
  function catmull(pts, closed, per = 12) { // a smooth curve through the points, as many short straight pieces
    const n = pts.length, out = [];
    const P = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      for (let j = 0; j < per; j++) {
        const u = j / per, u2 = u * u, u3 = u2 * u;
        out.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * u + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u2
          + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * u3)));
      }
    }
    out.push(closed ? pts[0] : pts[n - 1]);
    return out;
  }
  function measured(points, o) {
    const key = o.smooth ? (o.closed ? "sc" : "s") : o.closed ? "c" : "l";
    let byOpt = paths.get(points);
    if (byOpt && byOpt[key]) return byOpt[key];
    let pts = o.smooth && points.length > 2 ? catmull(points, !!o.closed) : points.slice();
    if (o.closed && !o.smooth) pts.push(points[0]);
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const m = { pts, len, total: len[len.length - 1] };
    if (!byOpt) { byOpt = {}; paths.set(points, byOpt); }
    byOpt[key] = m;
    return m;
  }
  M.along = (points, k, o = {}) => {
    if (!points || !points.length) return { x: 0, y: 0, angle: 0 };
    if (points.length === 1) return { x: points[0][0], y: points[0][1], angle: 0 };
    const m = measured(points, o);
    const d = (o.closed ? ((k % 1) + 1) % 1 : M.clamp(k)) * m.total;
    let i = 1;
    while (i < m.len.length - 1 && m.len[i] < d) i++;
    const a = m.pts[i - 1], b = m.pts[i], seg = Math.max(1e-9, m.len[i] - m.len[i - 1]);
    const u = M.clamp((d - m.len[i - 1]) / seg);
    return { x: M.lerp(a[0], b[0], u), y: M.lerp(a[1], b[1], u), angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  };

  // ---------------------------------------------------------------- idle life: loops, sway, blinks
  M.loop = (t, period) => { const p = Math.max(1e-6, period); return ((t % p) + p) % p / p; };
  M.sway = (t, o = {}) => (o.amp == null ? 1 : o.amp) * Math.sin(2 * Math.PI * (t / Math.max(1e-6, o.period || 3)) + (o.phase || 0));
  M.blink = (t, o = {}) => {
    const every = Math.max(0.5, o.every || 4), dur = Math.max(0.02, o.dur || 0.16), seed = o.seed == null ? 1 : o.seed;
    const n = Math.floor(t / every);
    // each cycle blinks once, somewhere in its first 60%, the same place every time for the same seed and cycle
    const at = n * every + M.rand((seed * 7919 + n * 104729) >>> 0)() * every * 0.6;
    const u = (t - at) / dur;
    return u < 0 || u > 1 ? 0 : 1 - Math.abs(2 * u - 1);
  };

  root.Motion = M;
})(typeof globalThis !== "undefined" ? globalThis : window);

/* Pictures: Storybook's ready pieces (places, weather, things, people, animals) drawn on any 2D canvas, for a game's
 * textures and an animation's frames. Studio writes this file's app copy as motion.js + this + storybook/book/ready.js + end.js
 * (templatestart.go picturesJS): one copy of the drawings for the three templates. Every picture is a pure function of t. */
window.Book = { M: globalThis.Motion, Paper: {}, scenes: {}, scene() {}, cast: { add() {}, get() {} } };

// Ready pieces for picture books: places, weather, things and characters to recolour and dress, so a new book only draws
// what is special to its story. What there is and how to ask for it: README.md, "Ready pieces". This file is Studio's:
// don't change it for one book; colours and looks go in draw.js (Book.look), new drawings in draw.js and cast.js.
// Everything is drawn from the page's time (o.t) and seeded numbers, so a page looks the same each time it is shown.
(function () {
  const M = Book.M, P = Book.Paper, TAU = Math.PI * 2;

  // ================================================================ colours and the look of the whole book
  const cv = document.createElement('canvas').getContext('2d'), known = new Map();
  const hex = (col) => { // any CSS colour → [r, g, b]
    if (known.has(col)) return known.get(col);
    cv.fillStyle = '#888888'; cv.fillStyle = col; const s = String(cv.fillStyle);
    const v = s[0] === '#' ? [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) : (s.match(/[\d.]+/g) || [136, 136, 136]).slice(0, 3).map(Number);
    known.set(col, v); return v;
  };
  const mix = (a, b, k) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const shade = (col, k) => (k < 0 ? mix(col, '#1d1a2b', -k) : mix(col, '#ffffff', k));
  const fade = (col, a) => { const [r, g, b] = hex(col); return `rgba(${r},${g},${b},${a})`; };
  Object.assign(P, { mix, shade, fade });

  const BASE = {
    sky: '#bfe3f4', skyLow: '#f3f8e8', sun: '#ffd35c', moon: '#fdf3d0', star: '#fff6cf', cloud: '#ffffff',
    far: '#b3d6a0', mid: '#93c47e', ground: '#7fb85f', path: '#e9d3a6', trunk: '#8a6240', leaves: '#5f9e48', pine: '#3f7d5a',
    snow: '#f1f6ff', snowShade: '#cfdcf2', water: '#5fb0d3', sand: '#f0d9a4', rock: '#a3a3ad', wall: '#f3e2c4', roof: '#c8553d',
    wood: '#a8784c', brick: '#b8674f', metal: '#9aa7b8', light: '#ffe08a', red: '#d9433f', gold: '#f2bb45', blue: '#4a86cf',
    green: '#4d9a63', ink: '#3b3a36', room: '#e9c9a8', floor: '#b98556', flower: ['#f48b8b', '#ffd35c', '#ffffff', '#c39bf0', '#f6a66b'],
  };
  const LOOKS = {   // whole-book colour moods: how the base colours change
    bright: (c) => c, pastel: (c) => mix(c, '#fff4ee', 0.38), earthy: (c) => mix(c, '#a5865a', 0.28), jewel: (c) => mix(c, '#3a1d6e', 0.16),
    cool: (c) => mix(c, '#7fa6d8', 0.25), warm: (c) => mix(c, '#f0a860', 0.2), faded: (c) => mix(c, '#d9cfb8', 0.42),
  };
  const C = (P.colors = Object.assign({}, BASE)), look = { outline: 1, texture: '', hills: 'soft', eyes: 'dot' };
  // Book.look({ mood, colors: {…}, outline: 0…2, texture: 'paper' | 'wash' | 'crayon' | '', hills: 'soft' | 'peaks' | 'steps', eyes: 'dot' | 'big' })
  Book.look = (l = {}) => {
    const f = LOOKS[l.mood] || LOOKS.bright;
    for (const [k, v] of Object.entries(BASE)) C[k] = k === 'ink' ? v : Array.isArray(v) ? v.map(f) : f(v);
    Object.assign(C, l.colors || {});
    for (const k of ['outline', 'texture', 'hills', 'eyes']) if (l[k] != null) look[k] = l[k];
  };

  const TIMES = {   // the time of day: the sky, and what it does to everything standing under it
    day: { k: 0 }, dawn: { sky: '#8fa8dc', low: '#fcd9b8', mul: [1, 0.88, 0.86], k: 1, sun: 0.62, stars: 0.15 },
    dusk: { sky: '#4b4588', low: '#f4a27a', mul: [0.78, 0.6, 0.76], k: 1, sun: 0.66, stars: 0.35 },
    night: { sky: '#111d47', low: '#3c5490', mul: [0.4, 0.5, 0.8], k: 1, moon: true, stars: 1 },
  };
  let TONE = TIMES.day;
  const tn = (col, more = 1) => { // a colour under this sky: day as it is, night bluer and darker (more: how much of it, 0…1)
    if (!TONE.k) return col;
    const v = hex(col); return '#' + v.map((n, i) => Math.round(n * (1 - Math.min(1, more) * (1 - TONE.mul[i]))).toString(16).padStart(2, '0')).join('');
  };

  // ================================================================ shapes (with the book's outline)
  const edge = (c, col, lw) => { if (look.outline) { c.strokeStyle = shade(col, -0.3); c.lineWidth = lw * look.outline; c.lineJoin = 'round'; c.stroke(); } };
  const ell = (c, x, y, rx, ry, rot, fill, lw = 1.2) => { c.beginPath(); c.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot || 0, 0, TAU); c.fillStyle = fill; c.fill(); if (lw) edge(c, fill, lw); };
  const dot = (c, x, y, r, fill, lw = 0) => ell(c, x, y, r, r, 0, fill, lw);
  const poly = (c, pts, fill, lw = 1.2) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = fill; c.fill(); if (lw) edge(c, fill, lw); };
  const box4 = (c, x, y, w, h, r, fill, lw = 1.2) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); if (lw) edge(c, fill, lw); };
  // a soft closed shape through (between) its points
  const blob = (c, pts, fill, lw = 1.2) => {
    const n = pts.length, m = (i) => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2];
    c.beginPath(); c.moveTo(...m(n - 1)); for (let i = 0; i < n; i++) c.quadraticCurveTo(...pts[i], ...m(i)); c.closePath();
    c.fillStyle = fill; c.fill(); if (lw) edge(c, fill, lw);
  };
  const line = (c, pts, col, lw) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
  const curve = (c, a, q, b, col, lw) => { c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...q, ...b); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.stroke(); };
  // a limb: a thick rounded stroke with an outline
  const limb = (c, a, q, b, col, lw) => { if (look.outline) curve(c, a, q, b, shade(col, -0.3), lw + 2 * look.outline); curve(c, a, q, b, col, lw); };
  const star = (c, x, y, r, col, n = 5) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + (i * Math.PI) / n, k = i % 2 ? r * 0.44 : r; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); c.fillStyle = col; c.fill(); };
  const glow = (c, x, y, r, col, a = 0.5) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, fade(col, a)); g.addColorStop(1, fade(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const flake = (c, x, y, r, col, rot) => { c.save(); c.translate(x, y); c.rotate(rot || 0); c.strokeStyle = col; c.lineWidth = Math.max(0.6, r * 0.2); c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.stroke(); } c.restore(); };
  const shadow = (c, x, y, rx, ry) => { if (Book.shadows === false) return; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fillStyle = 'rgba(25,30,50,.16)'; c.fill(); };
  const zzz = (c, x, y, s, t, col = 'rgba(90,100,150,.9)') => {
    c.save(); c.fillStyle = col;
    for (let i = 0; i < 3; i++) { const k = M.loop(t + i * 0.7, 2.1); c.globalAlpha = Math.sin((k / 1) * Math.PI) ** 2; c.font = `700 ${s * (0.7 + (k % 1) * 0.6)}px Georgia, serif`; c.fillText('z', x + (k % 1) * s * 1.6, y - (k % 1) * s * 3); }
    c.restore();
  };
  // an eye: open, blinking (k 0…1), or happy (a little arc)
  const eye = (c, x, y, r, k, happy) => {
    if (happy || k > 0.6) { c.beginPath(); c.arc(x, y + (happy ? r * 0.4 : -r * 0.2), r, happy ? Math.PI * 1.15 : Math.PI * 0.15, happy ? Math.PI * 1.85 : Math.PI * 0.85); c.strokeStyle = C.ink; c.lineWidth = r * 0.55; c.lineCap = 'round'; c.stroke(); return; }
    if (look.eyes === 'big') { ell(c, x, y, r * 1.5, r * 1.75 * (1 - k), 0, '#ffffff', 0.8); ell(c, x + r * 0.35, y + r * 0.1, r * 0.85, r * 1.05 * (1 - k), 0, C.ink, 0); dot(c, x + r * 0.65, y - r * 0.4, r * 0.32, '#fff'); return; }
    ell(c, x, y, r, r * 1.12 * (1 - k), 0, C.ink, 0); dot(c, x + r * 0.35, y - r * 0.35, r * 0.32, '#fff');
  };
  Object.assign(P, { ell, dot, circle: dot, poly, rect: box4, blob, line, curve, limb, star, glow, flake, shadow, zzz, eye });

  // ================================================================ places: the layers a page stands in
  const wide = (b, f) => { for (let i = 0; i <= 110; i++) { const u = -0.6 + (i / 110) * 2.2; f(b.x + u * b.w, u); } };
  const ridgeAt = (u, r) => {   // the height (0…1 of the page) of a line of hills at u
    const ph = (r.seed || 1) * 1.7, w = r.waves || 2.5, s = r.shape || look.hills;
    if (s === 'peaks') { const k = u * w * 1.3 + ph, tri = (v) => Math.abs(((v % 1) + 1) % 1 - 0.5) * 2; return r.base - r.amp * (1.9 * tri(k) + 0.3 * tri(k * 2.3 + 0.3) - 0.9); }
    if (s === 'steps') return r.base - r.amp * Math.round(2 * Math.sin(u * Math.PI * w + ph)) * 0.5;
    return r.base - r.amp * (0.6 * Math.sin(u * Math.PI * w + ph) + 0.4 * Math.sin(u * Math.PI * w * 2.3 + ph * 2));
  };
  const ridge = (c, b, r, col) => { c.beginPath(); c.moveTo(b.x - b.w * 0.6, b.h); wide(b, (x, u) => c.lineTo(x, b.h * ridgeAt(u, r))); c.lineTo(b.x + b.w * 1.6, b.h); c.closePath(); c.fillStyle = col; c.fill(); };
  const fill = (c, b, y0, y1, col) => { c.fillStyle = col; c.fillRect(b.x - b.w * 0.6, b.h * y0, b.w * 2.2, b.h * (y1 - y0) + 1); };
  const cloud = (c, x, y, s, col) => { c.fillStyle = col; c.beginPath(); for (const [dx, dy, r] of [[0, 0, 1], [1.1, 0.2, 0.8], [-1.1, 0.25, 0.75], [0.5, -0.5, 0.75]]) { c.moveTo(x + dx * s + r * s, y + dy * s); c.arc(x + dx * s, y + dy * s, r * s, 0, TAU); } c.fill(); };

  const sky = (s) => (c, b, o) => {
    const T = TIMES[s.time] || TIMES.day, { x, w, h } = b, own = s.sky || [];
    const top = own[0] || T.sky || C.sky, low = own[1] || T.low || C.skyLow;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(0.75, low); g.addColorStop(1, low);
    c.fillStyle = g; c.fillRect(x - w * 0.6, 0, w * 2.2, h);
    if (T.stars) {
      const rnd = M.rand((s.seed || 1) + 40);
      for (let i = 0; i < 100; i++) {
        const u = -0.6 + rnd() * 2.2, v = rnd() * 0.62, r = h * (0.0022 + rnd() * 0.004), tw = 0.45 + 0.55 * Math.abs(Math.sin(o.t * (0.7 + rnd() * 1.3) + i));
        c.globalAlpha = T.stars * tw * (0.45 + (0.62 - v)); dot(c, x + u * w, v * h, r, C.star);
        if (i % 12 === 0) { line(c, [[x + u * w - r * 3, v * h], [x + u * w + r * 3, v * h]], C.star, r * 0.7); line(c, [[x + u * w, v * h - r * 3], [x + u * w, v * h + r * 3]], C.star, r * 0.7); }
      }
      c.globalAlpha = 1;
    }
    const mx = x + w * (s.sunX == null ? (T.moon ? 0.8 : 0.82) : s.sunX), my = h * (s.sunY == null ? T.sun || 0.17 : s.sunY), r = h * (s.sunR || 0.075);
    if (s.sun === false) { /* no sun or moon on this page */ } else if (T.moon) {
      glow(c, mx, my, r * 3, C.moon, 0.4); dot(c, mx, my, r, C.moon); c.globalAlpha = 0.14;
      dot(c, mx - r * 0.3, my - r * 0.25, r * 0.22, '#8d9ac2'); dot(c, mx + r * 0.32, my + r * 0.1, r * 0.16, '#8d9ac2'); dot(c, mx - r * 0.05, my + r * 0.42, r * 0.12, '#8d9ac2'); c.globalAlpha = 1;
    } else {
      glow(c, mx, my, r * 3.2, C.sun, 0.5); c.save(); c.translate(mx, my); c.rotate(o.t * 0.12); c.fillStyle = fade(C.sun, 0.35);
      for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(r * 1.15, -r * 0.12); c.lineTo(r * 1.7, 0); c.lineTo(r * 1.15, r * 0.12); c.fill(); }
      c.restore(); dot(c, mx, my, r, C.sun);
    }
    const n = s.clouds == null ? (T.moon ? 2 : 4) : s.clouds;
    for (let i = 0; i < n; i++) { const k = ((0.08 + i * 0.31 + (s.seed || 1) * 0.07 + o.t * 0.006 * (1 + i * 0.4)) % 1.4) - 0.2; c.globalAlpha = T.moon ? 0.16 : 0.9; cloud(c, x + k * w, h * (0.12 + (i % 2) * 0.11), h * (0.05 + (i % 3) * 0.012), T.k ? mix(C.cloud, low, 0.35) : C.cloud); }
    c.globalAlpha = 1;
  };

  // little trees along a far line of hills
  const PINE = (c, x, y, s, col) => { for (const [k, w] of [[0, 0.34], [0.3, 0.27], [0.58, 0.19]]) { c.beginPath(); c.moveTo(x - s * w, y - s * k); c.lineTo(x, y - s * (k + 0.44)); c.lineTo(x + s * w, y - s * k); c.closePath(); c.fillStyle = col; c.fill(); } };
  const ROUND = (c, x, y, s, col) => { line(c, [[x, y], [x, y - s * 0.5]], shade(col, -0.25), s * 0.1); dot(c, x, y - s * 0.68, s * 0.32, col); };
  const along = (c, b, r, n, size, col, kind, seed) => { const rnd = M.rand(seed); for (let i = 0; i < n; i++) { const u = -0.6 + ((i + rnd() * 0.8) / n) * 2.2; kind(c, b.x + u * b.w, b.h * (ridgeAt(u, r) + 0.012), b.h * size * (0.7 + rnd() * 0.6), mix(col, '#ffffff', rnd() * 0.08)); } };

  const tufts = (c, b, o, top, col, seed, flowers = true) => {
    const rnd = M.rand(seed), H = b.h, h = H * (1 - top);
    for (let i = 0; i < 95; i++) {
      const u = -0.6 + rnd() * 2.2, v = rnd(), gx = b.x + u * b.w, gy = H * top + h * (0.06 + v * 0.92), s = H * (0.008 + v * 0.008), sw = Math.sin(o.t * 1.6 + u * 9) * s * 0.4;
      if (!flowers || rnd() < 0.68) { for (const dx of [-1, 0, 1]) line(c, [[gx + dx * s, gy], [gx + dx * s * 0.5 + sw, gy - s * (dx ? 1.7 : 2.4)]], col, H * 0.0028); } else flower(c, gx, gy, s, tn(C.flower[Math.floor(rnd() * C.flower.length)], 0.7), sw, col);
    }
  };
  const flower = (c, x, y, s, col, sw = 0, stem = '#5a8f45') => { line(c, [[x, y], [x + sw, y - s * 2.4]], stem, s * 0.35); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; dot(c, x + sw + Math.cos(a) * s * 0.7, y - s * 2.4 + Math.sin(a) * s * 0.7, s * 0.55, col); } dot(c, x + sw, y - s * 2.4, s * 0.45, '#ffcf4d'); };
  const track = (c, b, top, col) => {
    const y = (u, k, a) => b.h * (top + (1 - top) * (k + a * Math.sin(u * 5)));
    c.beginPath(); wide(b, (x, u) => c.lineTo(x, y(u, 0.36, 0.05))); for (let i = 110; i >= 0; i--) { const u = -0.6 + (i / 110) * 2.2; c.lineTo(b.x + u * b.w, y(u, 0.8, 0.05)); } c.closePath(); c.fillStyle = col; c.fill();
  };
  const house = (c, x, y, w, h, wall, roof, lit, snowy, o, i) => {   // a small house of a town in the distance
    poly(c, [[x, y], [x, y - h], [x + w, y - h], [x + w, y]], wall, 0);
    const pk = i % 3 ? 0.45 : 0.7; poly(c, [[x - w * 0.08, y - h], [x + w * 0.5, y - h - w * pk], [x + w * 1.08, y - h]], snowy ? tn(C.snow, 0.5) : roof, 0);
    for (let k = 0; k < 4; k++) { const wx = x + w * (k % 2 ? 0.6 : 0.2), wy = y - h * (k < 2 ? 0.8 : 0.42); if (wy > y - h * 0.3) continue; const on = lit && (i * 7 + k * 3) % 5 < 3; c.globalAlpha = on ? 0.8 + 0.2 * Math.sin(o.t * 1.2 + i + k) : 0.5; c.fillStyle = on ? C.light : shade(wall, -0.25); c.fillRect(wx, wy, w * 0.2, h * 0.2); c.globalAlpha = 1; }
  };
  const row = (s, y, sizes, dim) => (c, b, o) => {   // a street of houses, or a skyline (city)
    const rnd = M.rand(s.seed + dim * 10), n = s.city ? 20 : 15, walls = [C.wall, mix(C.wall, C.red, 0.25), mix(C.wall, C.blue, 0.25), mix(C.wall, C.gold, 0.35), mix(C.wall, C.green, 0.25)];
    for (let i = 0; i < n; i++) {
      const w = b.w * (2.2 / n) * (0.82 + rnd() * 0.3), h = b.h * (sizes[0] + rnd() * sizes[1]), x = b.x - b.w * 0.6 + (i / n) * b.w * 2.2, wall = tn(mix(walls[Math.floor(rnd() * walls.length)], s.low, dim));
      if (s.city) { poly(c, [[x, b.h * y], [x, b.h * y - h], [x + w * 0.9, b.h * y - h], [x + w * 0.9, b.h * y]], mix(wall, tn(C.metal), 0.5), 0); for (let r = 1; r * b.h * 0.045 < h - b.h * 0.02; r++) for (let k = 0; k < 3; k++) { const on = s.lit && (i * 5 + r * 3 + k * 7) % 4 < 2; c.globalAlpha = on ? 0.9 : 0.35; c.fillStyle = on ? C.light : shade(wall, s.lit ? -0.3 : 0.4); c.fillRect(x + w * (0.12 + k * 0.26), b.h * y - h + (r - 0.6) * b.h * 0.045, w * 0.15, b.h * 0.024); } c.globalAlpha = 1; }
      else house(c, x, b.h * y, w * 0.86, h, wall, tn(mix(mix(C.roof, C.wood, rnd() * 0.6), s.low, dim)), s.lit, s.snowy, o, i);
    }
  };
  const waves = (c, b, o, y0, y1, col, n = 5, speed = 1) => {
    for (let i = 0; i < n; i++) { const k = i / n, y = y0 + (y1 - y0) * k; c.beginPath(); c.moveTo(b.x - b.w * 0.6, b.h); wide(b, (x, u) => c.lineTo(x, b.h * (y + 0.006 * (1 + k * 1.6) * Math.sin(u * (26 - k * 12) + o.t * speed * (0.8 + k * 0.6) * (i % 2 ? 1 : -1) + i)))); c.lineTo(b.x + b.w * 1.6, b.h); c.closePath(); c.fillStyle = mix(shade(col, 0.22), shade(col, -0.16), k); c.fill(); }
  };
  const cactus = (c, x, y, s, col) => { for (const [a, q, z] of [[[0, 0], [0, -0.5], [0, -1]], [[0, -0.4], [-0.35, -0.4], [-0.33, -0.72]], [[0, -0.52], [0.32, -0.5], [0.3, -0.82]]]) curve(c, [x + a[0] * s, y + a[1] * s], [x + q[0] * s, y + q[1] * s], [x + z[0] * s, y + z[1] * s], col, s * 0.17); };

  const bg = (name, depth, draw, z) => ({ name, kind: 'bg', depth, z: z == null ? -10 : z, draw });
  const PLACES = {
    meadow: (s) => [bg('sky', 0.03, sky(s)), bg('far hills', 0.12, (c, b) => ridge(c, b, { base: 0.61, amp: 0.06, waves: 2.2, seed: s.seed + 1 }, tn(C.far))),
      bg('hills', 0.35, (c, b) => { const r = { base: 0.69, amp: 0.05, waves: 3.1, seed: s.seed + 4 }; along(c, b, r, 9, 0.07, tn(C.leaves), ROUND, s.seed); ridge(c, b, r, tn(C.mid)); }),
      bg('ground', 1, (c, b, o) => { fill(c, b, s.top, 1, tn(C.ground)); if (s.path !== false) track(c, b, s.top, tn(C.path)); tufts(c, b, o, s.top, tn(shade(C.ground, -0.18)), s.seed, true); })],
    farm: (s) => [bg('sky', 0.03, sky(s)), bg('fields', 0.14, (c, b) => { const r = { base: 0.58, amp: 0.05, waves: 1.8, seed: s.seed, shape: 'soft' }; ridge(c, b, r, tn(mix(C.gold, C.far, 0.45))); c.save(); c.clip(); for (let i = -20; i < 40; i++) line(c, [[b.x + b.w * (i * 0.06), b.h * 0.76], [b.x + b.w * (0.5 + (i * 0.06 - 0.5) * 0.45), b.h * 0.5]], tn(mix(C.gold, C.wood, 0.35)), b.h * 0.004); c.restore(); }),
      bg('trees', 0.3, (c, b) => { const r = { base: 0.7, amp: 0.03, waves: 2.6, seed: s.seed + 3, shape: 'soft' }; along(c, b, r, 14, 0.09, tn(C.leaves), ROUND, s.seed); ridge(c, b, r, tn(C.mid)); }),
      bg('ground', 1, (c, b, o) => { fill(c, b, s.top, 1, tn(C.ground)); track(c, b, s.top, tn(C.path)); tufts(c, b, o, s.top, tn(shade(C.ground, -0.18)), s.seed, false);
        const y = b.h * (s.top + 0.012); for (let i = -10; i < 27; i++) { const x = b.x + b.w * i * 0.06; line(c, [[x, y], [x, y - b.h * 0.07]], tn(C.snow), b.h * 0.011); } for (const k of [0.025, 0.055]) line(c, [[b.x - b.w * 0.6, y - b.h * k], [b.x + b.w * 1.6, y - b.h * k]], tn(C.snow), b.h * 0.009); })],
    forest: (s) => [bg('sky', 0.03, sky(s)), ...[0, 1, 2].map((i) => bg('trees ' + (i + 1), 0.12 + i * 0.16, (c, b, o) => { // three rows of trunks, the nearest darkest
        const rnd = M.rand(s.seed * 7 + i), n = 15 - i * 3, col = tn(mix(mix(C.leaves, C.pine, 0.5), s.low, 0.6 - i * 0.24)), trunk = tn(mix(C.trunk, s.low, 0.6 - i * 0.24)), base = 0.68 + i * 0.03;
        fill(c, b, base, 1, tn(mix(C.mid, s.low, 0.35 - i * 0.12)));
        for (let k = 0; k < n; k++) { const u = -0.6 + ((k + rnd() * 0.7) / n) * 2.2, x = b.x + u * b.w, w = b.w * (0.01 + i * 0.006) * (0.8 + rnd() * 0.5), sw = Math.sin(o.t * 0.7 + k) * b.w * 0.002; line(c, [[x, b.h * (base + 0.01)], [x + sw, b.h * 0.1]], trunk, w); for (let j = 0; j < 3; j++) dot(c, x + sw + (rnd() - 0.5) * b.w * 0.09, b.h * (0.04 + rnd() * 0.22), b.h * (0.09 + rnd() * 0.06), shade(col, (rnd() - 0.5) * 0.12)); } })),
      bg('ground', 1, (c, b, o) => { fill(c, b, s.top, 1, tn(mix(C.ground, C.trunk, 0.18))); if (s.path !== false) track(c, b, s.top, tn(mix(C.path, C.trunk, 0.2))); tufts(c, b, o, s.top, tn(shade(C.leaves, -0.15)), s.seed, true); })],
    jungle: (s) => PLACES.forest(s).concat([bg('leaves', 1.15, (c, b, o) => { const rnd = M.rand(s.seed + 9); for (let i = 0; i < 16; i++) { const top = i % 2, x = b.x + (-0.5 + rnd() * 2) * b.w, y = top ? -b.h * 0.02 : b.h * 1.02, a0 = top ? Math.PI / 2 : -Math.PI / 2; for (let k = -2; k <= 2; k++) { c.save(); c.translate(x, y); c.rotate(a0 + k * 0.42 + Math.sin(o.t * 0.8 + i + k) * 0.04); ell(c, b.h * 0.075, 0, b.h * 0.085, b.h * 0.019, 0, tn(k % 2 ? C.leaves : C.pine), 0); c.restore(); } } }, 12)]),
    snow: (s) => [bg('sky', 0.03, sky(s)), bg('far hills', 0.12, (c, b) => ridge(c, b, { base: 0.6, amp: 0.07, waves: 2.2, seed: s.seed + 1 }, tn(mix(C.snowShade, C.blue, 0.22)))),
      bg('fir trees', 0.35, (c, b) => { const r = { base: 0.7, amp: 0.045, waves: 3, seed: s.seed + 4 }; along(c, b, r, 16, 0.12, tn(mix(C.pine, C.snowShade, 0.3)), PINE, s.seed); ridge(c, b, r, tn(C.snowShade, 0.75)); }),
      bg('ground', 1, (c, b, o) => { const sn = tn(C.snow, 0.3); c.beginPath(); c.moveTo(b.x - b.w * 0.6, b.h); wide(b, (x, u) => c.lineTo(x, b.h * (s.top + 0.012 * Math.sin(u * 7 + s.seed)))); c.lineTo(b.x + b.w * 1.6, b.h); c.closePath(); c.fillStyle = sn; c.fill(); c.globalAlpha = 0.6; track(c, b, s.top, tn(C.snowShade, 0.4)); c.globalAlpha = 1;
        const rnd = M.rand(s.seed + 2); for (let i = 0; i < 60; i++) { const x = b.x + (-0.6 + rnd() * 2.2) * b.w, y = b.h * (s.top + 0.03 + rnd() * (0.95 - s.top)), tw = Math.sin(o.t * (1 + rnd() * 2) + i * 2); if (tw > 0.7) { c.globalAlpha = (tw - 0.7) * 3; dot(c, x, y, b.h * 0.0035, '#ffffff'); } } c.globalAlpha = 1; })],
    mountains: (s) => [bg('sky', 0.03, sky(s)), ...[[0.5, 0.14, 1.7, 0.4], [0.6, 0.1, 2.4, 0.15]].map(([base, amp, wv, k], i) => bg('mountains ' + (i + 1), 0.08 + i * 0.1, (c, b) => { const r = { base, amp, waves: wv, seed: s.seed + i * 2, shape: 'peaks' }; ridge(c, b, r, tn(mix(mix(C.rock, C.blue, 0.25), s.low, k))); c.save(); c.clip(); c.beginPath(); c.moveTo(b.x - b.w * 0.6, 0); wide(b, (x, u) => c.lineTo(x, b.h * (base - amp * 0.35 + 0.012 * Math.sin(u * 60)))); c.lineTo(b.x + b.w * 1.6, 0); c.closePath(); c.fillStyle = tn(C.snow, 0.5); c.fill(); c.restore(); })),
      ...PLACES.meadow(s).slice(2)],
    desert: (s) => [bg('sky', 0.03, sky(s)), bg('far dunes', 0.12, (c, b) => ridge(c, b, { base: 0.62, amp: 0.06, waves: 1.6, seed: s.seed, shape: 'soft' }, tn(mix(C.sand, C.roof, 0.28)))),
      bg('dunes', 0.35, (c, b) => { const r = { base: 0.7, amp: 0.04, waves: 2.3, seed: s.seed + 3, shape: 'soft' }; along(c, b, r, 7, 0.1, tn(C.green), cactus, s.seed); ridge(c, b, r, tn(mix(C.sand, C.roof, 0.14))); }),
      bg('ground', 1, (c, b) => { fill(c, b, s.top, 1, tn(C.sand)); for (let i = 0; i < 6; i++) { c.beginPath(); wide(b, (x, u) => c.lineTo(x, b.h * (s.top + 0.035 + i * 0.038 + 0.006 * Math.sin(u * 14 + i * 2 + s.seed)))); c.strokeStyle = tn(shade(C.sand, -0.1)); c.lineWidth = b.h * 0.003; c.stroke(); } })],
    beach: (s) => [bg('sky', 0.03, sky(s)), bg('sea', 0.1, (c, b, o) => waves(c, b, o, 0.5, 0.74, tn(C.water), 6)),
      bg('ground', 1, (c, b, o) => { const y = (u) => b.h * (s.top - 0.012 + 0.012 * Math.sin(u * 4 + s.seed) + 0.006 * Math.sin(o.t * 0.9)); for (const [d, col] of [[-0.012, '#ffffff'], [0.004, tn(shade(C.sand, -0.12))], [0.03, tn(C.sand)]]) { c.beginPath(); c.moveTo(b.x - b.w * 0.6, b.h); wide(b, (x, u) => c.lineTo(x, y(u) + d * b.h)); c.lineTo(b.x + b.w * 1.6, b.h); c.closePath(); c.fillStyle = col; c.fill(); }
        const rnd = M.rand(s.seed + 5); for (let i = 0; i < 26; i++) { const x = b.x + (-0.6 + rnd() * 2.2) * b.w, yy = b.h * (s.top + 0.07 + rnd() * 0.17); if (i % 6 === 0) star(c, x, yy, b.h * 0.014, tn(C.flower[4])); else dot(c, x, yy, b.h * (0.002 + rnd() * 0.005), tn(i % 3 ? shade(C.sand, -0.18) : '#ffffff')); } })],
    ocean: (s) => [bg('sky', 0.03, sky(s)), bg('sea', 0.15, (c, b, o) => waves(c, b, o, 0.55, 0.8, tn(C.water), 6)), bg('near waves', 1, (c, b, o) => waves(c, b, o, 0.84, 0.96, tn(shade(C.water, -0.12)), 3, 1.4), 5)],
    underwater: (s) => [bg('water', 0.03, (c, b, o) => { const g = c.createLinearGradient(0, 0, 0, b.h), w = tn(C.water); g.addColorStop(0, shade(w, 0.35)); g.addColorStop(1, shade(w, -0.45)); c.fillStyle = g; c.fillRect(b.x - b.w * 0.6, 0, b.w * 2.2, b.h); for (let i = 0; i < 6; i++) { const x = b.x + b.w * (i * 0.24 - 0.1 + 0.03 * Math.sin(o.t * 0.4 + i)); c.globalAlpha = 0.09; poly(c, [[x, 0], [x + b.w * 0.07, 0], [x + b.w * 0.2, b.h], [x + b.w * 0.02, b.h]], '#ffffff', 0); } c.globalAlpha = 1; }),
      bg('reef', 0.3, (c, b) => ridge(c, b, { base: 0.76, amp: 0.07, waves: 2.7, seed: s.seed }, tn(mix(shade(C.water, -0.4), C.flower[3], 0.18)))),
      bg('ground', 1, (c, b, o) => { ridge(c, b, { base: 0.84, amp: 0.02, waves: 2, seed: s.seed + 2, shape: 'soft' }, tn(mix(C.sand, C.water, 0.3))); const rnd = M.rand(s.seed + 3); for (let i = 0; i < 20; i++) { const x = b.x + (-0.55 + rnd() * 2.1) * b.w, H = b.h * (0.09 + rnd() * 0.13), y = b.h * (0.86 + rnd() * 0.05), col = tn(i % 3 ? mix(C.green, C.water, 0.2) : C.flower[(i / 3 | 0) % 5]); if (i % 3) { c.beginPath(); c.moveTo(x, y); for (let k = 1; k <= 8; k++) c.lineTo(x + Math.sin(k * 0.8 + o.t * 1.2 + i) * b.h * 0.012 * (k / 4), y - (H * k) / 8); c.strokeStyle = col; c.lineWidth = b.h * 0.014; c.lineCap = 'round'; c.stroke(); } else for (const a of [-0.7, -0.25, 0.25, 0.7]) curve(c, [x, y], [x + a * H * 0.5, y - H * 0.4], [x + a * H, y - H * 0.75], col, b.h * 0.013); } }),
      bg('bubbles', 0.6, (c, b, o) => { const rnd = M.rand(s.seed + 8); for (let i = 0; i < 26; i++) { const sx = rnd(), k = (rnd() + o.t * (0.05 + rnd() * 0.05)) % 1.1; c.beginPath(); c.arc(b.x + (sx * 1.6 - 0.3 + 0.008 * Math.sin(o.t * 2 + i)) * b.w, b.h * (1.02 - k), b.h * (0.004 + rnd() * 0.009), 0, TAU); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = b.h * 0.0022; c.stroke(); } }, 8)],
    town: (s) => [bg('sky', 0.03, sky(s)), bg('far houses', 0.12, row(s, 0.7, [0.09, 0.1], 0.5)), bg('houses', 0.4, row(s, s.top + 0.01, [0.16, 0.12], 0.08)),
      bg('ground', 1, (c, b) => { const g = s.snowy ? tn(C.snow, 0.3) : tn(mix(C.rock, C.path, 0.55)); fill(c, b, s.top, 1, g); fill(c, b, s.top, s.top + 0.03, shade(g, 0.25)); const rnd = M.rand(s.seed); if (!s.snowy) for (let i = 0; i < 130; i++) { c.globalAlpha = 0.5; ell(c, b.x + (-0.6 + rnd() * 2.2) * b.w, b.h * (s.top + 0.05 + rnd() * 0.24), b.h * 0.016, b.h * 0.006, 0, shade(g, rnd() < 0.5 ? -0.08 : 0.12), 0); } c.globalAlpha = 1; })],
    rooftops: (s) => [bg('sky', 0.03, sky(s)), bg('far roofs', 0.1, row(s, 0.95, [0.1, 0.1], 0.45)), bg('roofs', 0.3, row(s, 1.03, [0.1, 0.08], 0.05))],
    air: (s) => [bg('sky', 0.03, sky(s)), bg('land below', 0.1, (c, b, o) => { if (s.below === 'sea') waves(c, b, o, 0.86, 0.96, tn(C.water), 4); else if (s.below !== false) { ridge(c, b, { base: 0.88, amp: 0.03, waves: 2, seed: s.seed }, tn(mix(s.snowy ? C.snowShade : C.far, s.low, 0.3))); ridge(c, b, { base: 0.95, amp: 0.02, waves: 3, seed: s.seed + 2 }, tn(s.snowy ? C.snow : C.mid, 0.8)); } }),
      ...[[0.35, -5, 0.05], [1.2, 6, 0.09]].map(([d, z, size], i) => bg('clouds ' + (i + 1), d, (c, b, o) => { const rnd = M.rand(s.seed + i * 5 + 3), wind = s.wind == null ? 0.04 : s.wind; for (let k = 0; k < 4 - i; k++) { const sx = rnd(), u = (((sx * 1.6 + k * 0.45 - o.t * wind * (1 + i)) % 1.8) + 1.8) % 1.8 - 0.4; c.globalAlpha = (TONE.moon ? 0.35 : 0.85) - i * 0.15; cloud(c, b.x + u * b.w, b.h * (i ? 0.9 + rnd() * 0.12 : 0.2 + rnd() * 0.5), b.h * size * (0.7 + rnd() * 0.6), tn(C.cloud, 0.5)); } c.globalAlpha = 1; }, z))],
    space: (s) => [bg('stars', 0.02, sky(Object.assign({}, s, { time: 'night', clouds: 0, sun: false, sky: s.sky || ['#0b0f2e', '#2a1f57'] }))),
      bg('planets', 0.12, (c, b, o) => { const rnd = M.rand(s.seed + 4); for (let i = 0; i < 3; i++) { const x = b.x + b.w * (0.14 + i * 0.36 + rnd() * 0.08), y = b.h * (0.16 + rnd() * 0.3), r = b.h * (0.035 + rnd() * 0.06), col = [C.flower[4], C.blue, C.flower[3]][(i + s.seed) % 3]; glow(c, x, y, r * 2, col, 0.3); dot(c, x, y, r, col); c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); for (let k = -2; k < 3; k += 2) ell(c, x, y + k * r * 0.35, r * 1.2, r * 0.13, 0.2, shade(col, 0.25), 0); c.restore(); if (i === 1) { c.beginPath(); c.ellipse(x, y, r * 1.8, r * 0.45, 0.25, 0.1, Math.PI * 0.95); c.strokeStyle = C.gold; c.lineWidth = r * 0.14; c.stroke(); } } }),
      ...(s.land === false ? [] : [bg('ground', 1, (c, b) => { const g = C.rock; ridge(c, b, { base: s.top + 0.02, amp: 0.02, waves: 1.6, seed: s.seed, shape: 'soft' }, mix(g, '#5b4d8f', 0.3)); const rnd = M.rand(s.seed + 6); for (let i = 0; i < 12; i++) ell(c, b.x + (-0.5 + rnd() * 2) * b.w, b.h * (s.top + 0.08 + rnd() * 0.17), b.h * (0.02 + rnd() * 0.03), b.h * 0.011, 0, mix(shade(g, -0.2), '#5b4d8f', 0.3), 0); })])],
    cave: (s) => [bg('rock', 0.05, (c, b) => { fill(c, b, 0, 1, mix(shade(C.rock, -0.55), '#2b2350', 0.35)); glow(c, b.x + b.w * (s.sunX == null ? 0.5 : s.sunX), b.h * 0.45, b.h * 0.55, s.glow || C.light, 0.4); }),
      bg('walls', 0.4, (c, b, o) => { const col = mix(shade(C.rock, -0.4), '#2b2350', 0.3), rnd = M.rand(s.seed); for (let i = 0; i < 20; i++) { const x = b.x + (-0.6 + (i / 20) * 2.2) * b.w, w = b.w * 0.09, h = b.h * (0.06 + rnd() * 0.24); poly(c, [[x - w * 0.2, 0], [x + w * 0.5, h], [x + w * 1.3, 0]], shade(col, rnd() * 0.1), 0); } for (let i = 0; i < 9; i++) { const x = b.x + (-0.5 + rnd() * 2) * b.w, h = b.h * (0.05 + rnd() * 0.06), y = b.h * (s.top + 0.02), cc = C.flower[(i + s.seed) % 5]; glow(c, x, y - h * 0.5, h * 1.6, cc, 0.25 + 0.15 * Math.sin(o.t + i)); for (const a of [-0.35, 0, 0.35]) poly(c, [[x + a * h - h * 0.13, y], [x + a * h * 1.7, y - h * (1 - Math.abs(a))], [x + a * h + h * 0.13, y]], cc, 0); } }),
      bg('ground', 1, (c, b) => ridge(c, b, { base: s.top + 0.01, amp: 0.012, waves: 5, seed: s.seed, shape: 'soft' }, mix(shade(C.rock, -0.3), '#4a3a6a', 0.25)))],
    room: (s) => [bg('wall', 0.6, (c, b, o) => {
        const wall = tn(s.wall || C.room, 0.6), top = s.top, pat = shade(wall, 0.12); fill(c, b, 0, top, wall);
        if (s.pattern === 'stripes') for (let i = -14; i < 40; i++) { c.fillStyle = pat; c.fillRect(b.x + b.w * i * 0.042, 0, b.w * 0.021, b.h * top); }
        else if (s.pattern === 'dots' || s.pattern === 'stars' || s.pattern === 'flowers') for (let i = -9; i < 26; i++) for (let k = 0; k < 9; k++) { const x = b.x + b.w * (i * 0.065 + (k % 2) * 0.032), y = b.h * (0.05 + k * 0.085); if (y > b.h * (top - 0.05)) continue; if (s.pattern === 'stars') star(c, x, y, b.h * 0.012, pat); else if (s.pattern === 'dots') dot(c, x, y, b.h * 0.008, pat); else flower(c, x, y + b.h * 0.01, b.h * 0.007, pat, 0, pat); }
        else if (s.pattern === 'wood') for (let i = -10; i < 27; i++) line(c, [[b.x + b.w * i * 0.06, 0], [b.x + b.w * i * 0.06, b.h * top]], shade(wall, -0.1), b.h * 0.004);
        if (s.window !== false) { // the window, with the same sky outside
          const wx = b.x + b.w * (s.window == null ? 0.72 : s.window), wy = b.h * 0.13, ww = b.w * 0.17, wh = b.h * 0.32, frame = tn(shade(C.wood, 0.45), 0.4); box4(c, wx - ww / 2 - b.h * 0.018, wy - b.h * 0.018, ww + b.h * 0.036, wh + b.h * 0.036, b.h * 0.01, frame, b.h * 0.003);
          c.save(); c.beginPath(); c.rect(wx - ww / 2, wy, ww, wh); c.clip(); sky(Object.assign({}, s, { clouds: 2, sunX: 0.68, sunR: 0.22, sunY: 0.3 }))(c, { x: wx - ww / 2, y: wy, w: ww, h: b.h * 0.46 }, o); if (s.outside === 'snow') { fill(c, { x: wx - ww / 2, w: ww, h: b.h }, 0.38, 0.46, tn(C.snow, 0.3)); } else fill(c, { x: wx - ww / 2, w: ww, h: b.h }, 0.39, 0.46, tn(C.mid)); c.restore();
          line(c, [[wx, wy], [wx, wy + wh]], frame, b.h * 0.009); line(c, [[wx - ww / 2, wy + wh / 2], [wx + ww / 2, wy + wh / 2]], frame, b.h * 0.009);
          for (const sd of [-1, 1]) { const x = wx + sd * ww * 0.62; blob(c, [[x - sd * ww * 0.2, wy - b.h * 0.03], [x + sd * ww * 0.17, wy - b.h * 0.03], [x + sd * ww * 0.2, wy + wh * 1.12], [x - sd * ww * 0.04, wy + wh * 1.12]], tn(s.curtain || C.red, 0.5), b.h * 0.0025); }
        }
        fill(c, b, top - 0.028, top, tn(shade(C.wood, 0.4), 0.4)); }),
      bg('ground', 1, (c, b) => { const f = tn(s.floor || C.floor, 0.6); fill(c, b, s.top, 1, f); for (let i = 1; i < 5; i++) line(c, [[b.x - b.w * 0.6, b.h * (s.top + i * 0.052)], [b.x + b.w * 1.6, b.h * (s.top + i * 0.052)]], shade(f, -0.14), b.h * 0.003); if (s.rug) { ell(c, b.x + b.w * (s.rugX == null ? 0.5 : s.rugX), b.h * (s.top + 0.14), b.w * 0.27, b.h * 0.075, 0, tn(s.rug, 0.5), b.h * 0.003); ell(c, b.x + b.w * (s.rugX == null ? 0.5 : s.rugX), b.h * (s.top + 0.14), b.w * 0.21, b.h * 0.052, 0, shade(tn(s.rug, 0.5), 0.2), 0); } }),
      ...(TIMES[s.time] || {}).moon ? [bg('lamplight', 0, (c, b) => glow(c, b.x + b.w * 0.35, b.h * 0.55, b.h * 0.95, C.light, 0.2), 9)] : []],
  };
  const HALF = {}; for (const [k, v] of Object.entries(TIMES)) HALF[k] = v.k ? Object.assign({}, v, { mul: v.mul.map((n) => 1 - (1 - n) * 0.5) }) : v;   // things in front take half of it, so they stand out
  const toned = (time, draw, half) => (c, b, o) => { const was = TONE; TONE = (half ? HALF : TIMES)[time] || TIMES.day; try { draw(c, b, o); } finally { TONE = was; } };
  Book.place = (name, s = {}) => {
    if (!PLACES[name]) throw new Error(`no place "${name}" (there are: ${Object.keys(PLACES).join(', ')})`);
    const T = TIMES[s.time] || TIMES.day, q = Object.assign({ seed: 3, top: 0.74, time: 'day' }, s);
    q.low = (q.sky && q.sky[1]) || T.low || C.skyLow; q.lit = q.lit == null ? !!(T.moon || q.time === 'dusk') : q.lit; q.city = !!q.city; q.snowy = !!(q.snowy || /snow/.test(q.weather || ''));
    const out = PLACES[name](q).map((l) => Object.assign(l, { draw: toned(q.time, l.draw) }));
    for (const w of [].concat(q.weather || [])) out.push(Book.weather(w, { seed: q.seed }));
    if (look.texture) out.push(bg('texture', 0, texture, 40));
    return out;
  };

  // paper grain, watercolour or crayon over the whole picture, made once and kept
  const tex = {};
  const texture = (c, b) => {
    const k = look.texture;
    if (!tex[k]) {
      // everything is drawn again one tile over on each side, so the tiles meet without a seam
      const N = 640, p = document.createElement('canvas'); p.width = p.height = N; const g = p.getContext('2d'), rnd = M.rand(5);
      const round = (x, y, r, f) => { for (const dx of [0, N, -N]) for (const dy of [0, N, -N]) if (x + dx > -r && x + dx < N + r && y + dy > -r && y + dy < N + r) f(x + dx, y + dy); };
      if (k === 'paper') for (let i = 0; i < 20000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(60,40,20,.16)'; g.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 2, 1 + rnd() * 1.5); }
      if (k === 'crayon') for (let i = 0; i < 3600; i++) { g.strokeStyle = rnd() < 0.55 ? 'rgba(255,255,255,.28)' : 'rgba(50,30,20,.16)'; g.lineWidth = 1 + rnd() * 1.6; const w = 14 + rnd() * 16, h = 10 + rnd() * 12; round(rnd() * N, rnd() * N, 32, (x, y) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y - h); g.stroke(); }); }
      if (k === 'wash') for (let i = 0; i < 90; i++) { const r = 60 + rnd() * 130, col = rnd() < 0.6 ? '#ffffff' : '#4a3a70'; round(rnd() * N, rnd() * N, r, (x, y) => glow(g, x, y, r, col, 0.16)); }
      tex[k] = p;
    }
    const s = b.h / 640; c.save(); c.translate(b.x, 0); c.scale(s, s); c.globalCompositeOperation = 'soft-light'; c.fillStyle = c.createPattern(tex[k], 'repeat'); c.fillRect(-b.w * 0.6 / s, 0, (b.w * 2.2) / s, b.h / s); c.restore();
  };

  // ================================================================ weather and small things in the air, over the page
  const AIR = {   // [how many, fall speed, sideways, size, draw(c, x, y, size, i, t)]
    snow: [75, 0.07, 0.02, 0.007, (c, x, y, s, i, t) => { c.globalAlpha = 0.6 + 0.35 * Math.sin(i + t); if (i % 5) dot(c, x, y, s, '#ffffff'); else flake(c, x, y, s * 1.7, '#ffffff', t * 0.5 + i); }],
    rain: [110, 0.95, 0, 0.02, (c, x, y, s) => { c.globalAlpha = 0.5; line(c, [[x, y], [x - s * 0.25, y + s * 1.4]], '#dbeaf7', s * 0.11); }],
    leaves: [26, 0.08, 0.05, 0.014, (c, x, y, s, i, t) => { c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.4 + i) * 1.2 + i); ell(c, 0, 0, s, s * 0.45, 0, [C.gold, C.roof, C.flower[4], C.leaves][i % 4], 0); c.restore(); }],
    petals: [34, 0.06, 0.05, 0.009, (c, x, y, s, i, t) => { c.save(); c.translate(x, y); c.rotate(t + i); ell(c, 0, 0, s, s * 0.6, 0, i % 3 ? '#f9b9c8' : '#ffffff', 0); c.restore(); }],
    confetti: [70, 0.2, 0.02, 0.01, (c, x, y, s, i, t) => { c.save(); c.translate(x, y); c.rotate(t * 3 + i); c.fillStyle = [C.red, C.gold, C.blue, C.green, C.flower[3]][i % 5]; c.fillRect(-s * 0.5, -s, s, s * 2); c.restore(); }],
    stars: [40, 0.09, 0.02, 0.014, (c, x, y, s, i, t) => { c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3 + i); star(c, x, y, s, i % 3 ? C.gold : C.star); }],
    fireflies: [26, 0, 0, 0.005, (c, x, y, s, i, t) => { const k = Math.max(0, Math.sin(t * 1.1 + i * 1.9)); glow(c, x, y, s * 5, '#f6f08a', 0.55 * k); c.globalAlpha = k; dot(c, x, y, s, '#fdfbd0'); }],
    sparkles: [30, 0, 0, 0.012, (c, x, y, s, i, t) => { const k = Math.max(0, Math.sin(t * 2 + i * 2.3)); c.globalAlpha = k; star(c, x, y, s * k, '#fff3b8', 4); }],
  };
  // Book.weather('snow', { n, seed, from: seconds, z }) → a layer
  Book.weather = (name, s = {}) => {
    const a = AIR[name]; if (!a) throw new Error(`no weather "${name}" (there are: ${Object.keys(AIR).join(', ')})`);
    return { name, kind: 'bg', depth: 0, z: s.z == null ? 30 : s.z, draw: (c, b, o) => {
      const t = o.t - (s.from || 0); if (t < 0) return;
      const rnd = M.rand((s.seed || 1) + 60), n = s.n || a[0];
      for (let i = 0; i < n; i++) {
        const sx = rnd(), sy = rnd(), sp = a[1] * (0.6 + rnd() * 0.9), z = b.h * a[3] * (0.6 + rnd() * 0.8);
        const x = a[1] ? sx + Math.sin(t * 0.7 + i) * a[2] : sx + Math.sin(t * 0.5 + i) * 0.03, y = a[1] ? (s.from ? (t * sp + sy * 1.1) - 1.1 * (1 - Math.min(1, t * 0.4)) : (t * sp + sy * 1.15)) % 1.15 - 0.1 : 0.25 + sy * 0.65 + Math.cos(t * 0.6 + i) * 0.03;
        c.save(); a[4](c, b.x + x * b.w, y * b.h, z, i, t); c.restore();
      }
    } };
  };

  // ================================================================ things: 100 units tall, feet at (0, 0). s = the layer's own settings
  const smoke = (c, x, y, o, col = '#ffffff') => { for (let i = 0; i < 4; i++) { const k = ((o.t * 0.4 + i * 0.25) % 1); c.globalAlpha = 0.4 * (1 - k); dot(c, x + Math.sin(k * 5) * 6, y - k * 28, 4 + k * 8, col); } c.globalAlpha = 1; };
  const wheel = (c, x, y, r, o, s, col = '#3b3a40') => { dot(c, x, y, r, col); dot(c, x, y, r * 0.55, tn(C.metal), 0.8); c.save(); c.translate(x, y); if (o.moving || s.go) c.rotate(o.t * 6); for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); line(c, [[0, 0], [r * 0.5, 0]], shade(C.metal, -0.3), r * 0.1); } c.restore(); };
  const pane = (c, x, y, w, h, s, o) => { const on = s.lit; if (on) glow(c, x + w / 2, y + h / 2, w * 1.5, C.light, 0.35); box4(c, x, y, w, h, 1, on ? shade(C.light, 0.1 + 0.08 * Math.sin(o.t * 1.4 + x)) : tn('#bfe0ef'), 1); line(c, [[x + w / 2, y], [x + w / 2, y + h]], tn(C.wood), 0.9); line(c, [[x, y + h / 2], [x + w, y + h / 2]], tn(C.wood), 0.9); };
  const crown = (c, blobs, col, o, sw = 1) => { for (const [x, y, r, k] of blobs) dot(c, x + Math.sin(o.t * 0.9 + y) * sw, y, r + 0.9 * look.outline, shade(col, -0.3)); for (const [x, y, r, k] of blobs) dot(c, x + Math.sin(o.t * 0.9 + y) * sw, y, r, shade(col, k || 0)); };
  const lights = (c, pts, o) => pts.forEach(([x, y], i) => { c.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(o.t * 2 + i)); dot(c, x, y, 2.2, [C.red, C.gold, C.blue, C.green][i % 4]); c.globalAlpha = 1; });
  const wrap = (c, x, y, w, h, col, rib) => { box4(c, x - w / 2, y - h, w, h, 1.5, col); c.fillStyle = rib; c.fillRect(x - w * 0.09, y - h, w * 0.18, h); c.fillRect(x - w / 2, y - h * 0.6, w, h * 0.17); for (const k of [-1, 1]) ell(c, x + k * w * 0.13, y - h - w * 0.07, w * 0.14, w * 0.08, k * -0.5, rib, 0.8); };
  const T = {   // name: [aspect, draw(c, o, s), default colour, default second colour]
    tree: [0.95, (c, o, s) => { shadow(c, 0, 0, 30, 4); blob(c, [[-9, 1], [-4, -30], [-7, -58], [7, -58], [4, -30], [10, 1]], tn(C.trunk)); crown(c, [[-20, -58, 17], [20, -60, 18], [0, -80, 21], [-13, -72, 15, 0.1], [11, -78, 12, 0.16], [0, -58, 16, 0.05]], s.c1, o); if (s.fruit) for (const [x, y] of [[-20, -56], [-6, -72], [9, -60], [20, -66], [2, -86], [-16, -78]]) dot(c, x + Math.sin(o.t * 0.9 + y), y, 3.4, s.fruit, 0.8); }, 'leaves'],
    pine: [0.7, (c, o, s) => { const sw = Math.sin(o.t * 0.8) * 1.1; shadow(c, 0, 0, 26, 4); box4(c, -5, -22, 10, 22, 1, tn(C.trunk)); for (const [y, w] of [[-16, 32], [-38, 26], [-58, 19], [-76, 12]]) { const k = (sw * -y) / 84; blob(c, [[-w * 1.15 + k, y + 3], [-w * 0.3 + k, y - 18], [k, y - 34], [w * 0.3 + k, y - 18], [w * 1.15 + k, y + 3]], s.c1); if (s.snow) blob(c, [[-w * 0.62 + k, y - 6], [-w * 0.2 + k, y - 18], [k, y - 31], [w * 0.2 + k, y - 18], [w * 0.62 + k, y - 6], [w * 0.2 + k, y - 9], [-w * 0.2 + k, y - 5]], tn(C.snow, 0.3), 0); } if (s.lights) { lights(c, [[-20, -20], [-4, -16], [15, -21], [-14, -42], [5, -38], [-7, -60], [8, -62], [0, -78]], o); star(c, sw, -99, 8, C.gold); } }, 'pine'],
    birch: [0.6, (c, o, s) => { shadow(c, 0, 0, 16, 3); box4(c, -4, -70, 8, 70, 3, tn('#f1eee6')); for (let i = 0; i < 6; i++) line(c, [[i % 2 ? -4 : 1, -8 - i * 10], [i % 2 ? 0 : 4, -8.5 - i * 10]], tn('#4a4640'), 1.4); crown(c, [[-10, -58, 12], [11, -62, 13], [-6, -78, 14, 0.08], [7, -84, 12, 0.14], [0, -92, 8, 0.1]], s.c1, o, 1.6); }, 'leaves'],
    palm: [0.95, (c, o, s) => { shadow(c, 0, 0, 16, 3); limb(c, [0, 0], [-8, -45], [6, -76], tn(C.trunk), 7); for (const a of [-2.9, -2.35, -1.75, -1.1, -0.5, 0.05]) { const k = a + Math.sin(o.t + a) * 0.05; curve(c, [6, -76], [6 + Math.cos(k) * 22, -76 + Math.sin(k) * 24 - 5], [6 + Math.cos(k) * 40, -68 + Math.sin(k) * 14], shade(s.c1, -0.25), 9); curve(c, [6, -76], [6 + Math.cos(k) * 22, -76 + Math.sin(k) * 24 - 5], [6 + Math.cos(k) * 39, -68 + Math.sin(k) * 14], s.c1, 7); } for (const x of [2, 9]) dot(c, x, -73, 4, tn('#7a5233'), 1); }, 'leaves'],
    'bare tree': [0.9, (c, o, s) => { shadow(c, 0, 0, 20, 3); limb(c, [0, 0], [-2, -30], [0, -50], s.c1, 9); for (const [a, b, d, w] of [[[0, -46], [-16, -60], [-26, -82], 5], [[0, -50], [10, -66], [22, -78], 5], [[0, -50], [-2, -74], [3, -96], 4.5], [[-14, -62], [-28, -64], [-38, -70], 3], [[13, -68], [28, -66], [38, -62], 3], [[0, -74], [-8, -84], [-10, -94], 2.5]]) curve(c, a, b, d, s.c1, w); if (s.snow) for (const [x, y] of [[-26, -84], [22, -80], [3, -97], [-37, -72], [37, -64]]) ell(c, x, y, 5, 2.4, 0, tn(C.snow, 0.3), 0); }, 'trunk'],
    bush: [1.5, (c, o, s) => { const b = [[-40, -26, 27], [38, -28, 29], [0, -48, 40], [-20, -30, 26, 0.08], [18, -44, 22, 0.12]]; crown(c, b, s.c1, o); if (s.berries) for (let i = 0; i < 9; i++) dot(c, -46 + i * 11.5, -28 - ((i * 37) % 34), 4, s.berries, 0.8); if (s.snow) for (const [x, y, r] of b.slice(0, 3)) { c.beginPath(); c.arc(x, y, r, Math.PI * 1.08, Math.PI * 1.92); c.closePath(); c.fillStyle = tn(C.snow, 0.3); c.fill(); } }, 'leaves'],
    flowers: [1.3, (c, o, s) => { for (let i = 0; i < 6; i++) { const x = -48 + i * 19, H = 52 + ((i * 29) % 42), sw = Math.sin(o.t * 1.4 + i) * 3, col = s.color ? shade(s.c1, (i % 3) * 0.14) : tn(C.flower[i % 5]); curve(c, [x, 0], [x, -H / 2], [x + sw, -H], tn(C.leaves), 3); ell(c, x + 6, -H * 0.35, 8, 3.4, -0.6, tn(C.leaves), 0); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; dot(c, x + sw + Math.cos(a) * 6.5, -H + Math.sin(a) * 6.5, 5, col); } dot(c, x + sw, -H, 4.2, '#ffcf4d'); } }, 'red'],
    mushroom: [0.9, (c, o, s) => { blob(c, [[-14, 2], [-9, -30], [-12, -58], [12, -58], [9, -30], [15, 2]], tn('#f7ecd9')); blob(c, [[-50, -46], [-44, -88], [0, -112], [44, -88], [50, -46], [0, -40]], s.c1); for (const [x, y, r] of [[-22, -70, 7], [4, -84, 8], [24, -64, 6], [-4, -58, 4]]) dot(c, x, y, r, '#fff8ea'); }, 'red'],
    rock: [1.4, (c, o, s) => { shadow(c, 0, 0, 62, 7); blob(c, [[-72, 2], [-60, -58], [-10, -112], [46, -84], [72, 2]], s.c1); blob(c, [[-38, -58], [-10, -92], [22, -78], [4, -60]], shade(s.c1, 0.16), 0); if (s.snow) blob(c, [[-50, -62], [-10, -112], [44, -84], [30, -72], [6, -84], [-22, -66]], tn(C.snow, 0.3), 0); }, 'rock'],
    log: [2.6, (c, o, s) => { shadow(c, 0, 0, 120, 10); box4(c, -115, -84, 220, 84, 40, s.c1); ell(c, 100, -42, 24, 42, 0, shade(s.c1, 0.4)); ell(c, 100, -42, 13, 24, 0, shade(s.c1, 0.2), 2); for (const y of [-62, -30]) line(c, [[-90, y], [40, y - 4]], shade(s.c1, -0.2), 3); }, 'trunk'],
    house: [1.15, (c, o, s) => { shadow(c, 0, 0, 54, 4); if (s.smoke !== false) smoke(c, 27, -92, o); box4(c, 21, -90, 12, 34, 1, tn(C.brick)); poly(c, [[-42, 0], [-42, -52], [42, -52], [42, 0]], s.c1); poly(c, [[-53, -49], [0, -86], [53, -49]], s.c2); if (s.snow) { blob(c, [[-55, -46], [-30, -68], [0, -91], [30, -68], [55, -46], [30, -58], [0, -76], [-30, -58]], tn(C.snow, 0.3), 0); box4(c, 20, -93, 14, 5, 2, tn(C.snow, 0.3), 0); } box4(c, -11, -30, 22, 30, 3, shade(tn(C.wood), -0.15)); dot(c, 6, -15, 1.8, C.gold); pane(c, -36, -42, 17, 18, s, o); pane(c, 19, -42, 17, 18, s, o); if (s.lights) lights(c, Array.from({ length: 11 }, (_, i) => [-48 + i * 9.6, -47 + (i % 2) * 2]), o); if (s.wreath) { dot(c, 0, -20, 7, C.green, 1); dot(c, 0, -20, 3.4, shade(tn(C.wood), -0.15)); star(c, 0, -14, 2.6, C.red); } }, 'wall', 'roof'],
    cottage: [1.2, (c, o, s) => { shadow(c, 0, 0, 54, 4); smoke(c, -24, -88, o); box4(c, -30, -90, 12, 34, 2, tn(C.rock)); blob(c, [[-44, 4], [-46, -52], [46, -52], [44, 4]], s.c1); blob(c, [[-66, -34], [-44, -72], [0, -98], [44, -72], [66, -34], [30, -44], [0, -40], [-30, -44]], s.c2); if (s.snow) blob(c, [[-60, -42], [-40, -74], [0, -98], [40, -74], [60, -42], [30, -60], [0, -66], [-30, -60]], tn(C.snow, 0.3), 0); c.beginPath(); c.arc(0, -20, 12, Math.PI, 0); c.lineTo(12, 0); c.lineTo(-12, 0); c.closePath(); c.fillStyle = tn(C.wood); c.fill(); edge(c, tn(C.wood), 1.2); dot(c, 7, -14, 1.7, C.gold); for (const x of [-28, 28]) { if (s.lit) glow(c, x, -24, 16, C.light, 0.4); dot(c, x, -24, 8, s.lit ? C.light : tn('#bfe0ef'), 1.4); line(c, [[x - 8, -24], [x + 8, -24]], tn(C.wood), 1); line(c, [[x, -32], [x, -16]], tn(C.wood), 1); } }, 'wall', 'gold'],
    barn: [1.2, (c, o, s) => { shadow(c, 0, 0, 56, 4); poly(c, [[-46, 0], [-46, -54], [46, -54], [46, 0]], s.c1); poly(c, [[-54, -51], [-32, -80], [0, -92], [32, -80], [54, -51]], s.c2); if (s.snow) poly(c, [[-56, -49], [-33, -80], [0, -94], [33, -80], [56, -49], [30, -70], [0, -81], [-30, -70]], tn(C.snow, 0.3), 0); poly(c, [[-20, 0], [-20, -42], [20, -42], [20, 0]], s.lit ? '#5b3a1e' : '#33231c'); if (s.lit) glow(c, 0, -18, 34, C.light, 0.55); for (const k of [-1, 1]) { poly(c, [[k * 21, 0], [k * 21, -42], [k * 41, -42], [k * 41, 0]], shade(s.c1, -0.1)); line(c, [[k * 21, 0], [k * 41, -42]], '#f6efe2', 1.8); line(c, [[k * 41, 0], [k * 21, -42]], '#f6efe2', 1.8); } dot(c, 0, -66, 7, '#3a2a22', 1.4); }, 'red', 'wood'],
    castle: [1.1, (c, o, s) => { shadow(c, 0, 0, 54, 4); box4(c, -36, -50, 72, 50, 0, s.c1); for (let i = 0; i < 5; i++) box4(c, -36 + i * 15.5, -57, 9, 9, 0, s.c1); for (const [x, w, h] of [[-42, 18, 70], [24, 18, 70], [-10, 20, 82]]) { box4(c, x, -h, w, h, 0, shade(s.c1, 0.07)); poly(c, [[x - 3, -h], [x + w / 2, -h - 22], [x + w + 3, -h]], s.c2); box4(c, x + w / 2 - 2.5, -h + 9, 5, 9, 2.5, s.lit ? C.light : shade(s.c1, -0.4), 0); const f = Math.sin(o.t * 4 + x) * 1.6; poly(c, [[x + w / 2, -h - 32], [x + w / 2 + 12, -h - 28 + f], [x + w / 2, -h - 24]], C.gold, 0.8); line(c, [[x + w / 2, -h - 20], [x + w / 2, -h - 33]], C.ink, 1); } c.beginPath(); c.arc(0, -17, 11, Math.PI, 0); c.lineTo(11, 0); c.lineTo(-11, 0); c.closePath(); c.fillStyle = tn(C.wood); c.fill(); edge(c, C.wood, 1.2); }, 'rock', 'blue'],
    windmill: [1, (c, o, s) => { poly(c, [[-19, 0], [-12, -62], [12, -62], [19, 0]], s.c1); blob(c, [[-16, -60], [-10, -80], [10, -80], [16, -60]], s.c2); box4(c, -6, -18, 12, 18, 3, tn(C.wood)); pane(c, -5, -46, 10, 11, s, o); c.save(); c.translate(0, -66); c.rotate(o.t * 0.7); for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); line(c, [[0, 0], [0, -40]], tn(C.wood), 2); box4(c, 0, -40, 9, 30, 1, '#fffaf0', 1); } c.restore(); dot(c, 0, -66, 3, C.wood, 1); }, 'wall', 'roof'],
    tent: [1.3, (c, o, s) => { shadow(c, 0, 0, 62, 4); poly(c, [[-62, 0], [0, -92], [62, 0]], s.c1); poly(c, [[-20, 0], [0, -92], [20, 0]], s.lit ? C.light : shade(s.c1, -0.4)); poly(c, [[-20, 0], [0, -92], [-34, 0]], shade(s.c1, 0.2)); line(c, [[0, -90], [0, -102]], tn(C.wood), 2.5); }, 'gold'],
    igloo: [1.7, (c, o, s) => { c.beginPath(); c.arc(-10, 0, 72, Math.PI, 0); c.closePath(); c.fillStyle = s.c1; c.fill(); edge(c, s.c1, 2); for (const r of [24, 48]) line(c, [[-10 - Math.sqrt(5184 - r * r), -r], [-10 + Math.sqrt(5184 - r * r), -r]], shade(s.c1, -0.14), 1.6); for (let i = 0; i < 7; i++) line(c, [[-60 + i * 17, (i % 2) * -24], [-60 + i * 17, (i % 2) * -24 - 24]], shade(s.c1, -0.14), 1.6); c.beginPath(); c.arc(52, 0, 30, Math.PI, 0); c.closePath(); c.fillStyle = shade(s.c1, -0.06); c.fill(); edge(c, s.c1, 2); c.beginPath(); c.arc(56, 0, 18, Math.PI, 0); c.closePath(); c.fillStyle = s.lit ? C.light : '#33446e'; c.fill(); }, 'snow'],
    lighthouse: [0.5, (c, o, s) => { if (s.lit) { c.save(); c.globalAlpha = 0.3; const a = Math.sin(o.t * 0.6); poly(c, [[0, -84], [110 * a, -100], [110 * a, -66]], C.light, 0); c.restore(); } poly(c, [[-15, 0], [-9, -76], [9, -76], [15, 0]], '#fbf6ec'); for (const [y0, y1] of [[-14, -30], [-46, -61]]) { const w = (y) => 15 + (y / 76) * 6; poly(c, [[-w(y0), y0], [-w(y1), y1], [w(y1), y1], [w(y0), y0]], s.c1, 0); } box4(c, -11, -79, 22, 4, 1, C.ink, 0); box4(c, -7, -91, 14, 12, 1, s.lit ? C.light : '#cfe6ef'); blob(c, [[-11, -90], [-5, -102], [5, -102], [11, -90]], s.c1); box4(c, -4, -11, 8, 11, 3, tn(C.wood)); }, 'red'],
    lamp: [0.35, (c, o, s) => { line(c, [[0, 0], [0, -78]], s.c1, 4); box4(c, -8, -4, 16, 4, 2, s.c1, 0); if (s.lit !== false) glow(c, 0, -87, 34, C.light, 0.55); poly(c, [[-8, -78], [-10, -95], [10, -95], [8, -78]], s.lit === false ? '#d8e6ec' : C.light, 1.4); poly(c, [[-13, -95], [0, -104], [13, -95]], s.c1, 0); }, 'ink'],
    fence: [2.6, (c, o, s) => { for (const y of [-68, -34]) box4(c, -130, y, 260, 13, 3, s.c1); for (let i = 0; i < 7; i++) poly(c, [[-124 + i * 39, 0], [-124 + i * 39, -86], [-115 + i * 39, -100], [-106 + i * 39, -86], [-106 + i * 39, 0]], shade(s.c1, 0.1)); }, 'wood'],
    bridge: [2.6, (c, o, s) => { c.beginPath(); c.moveTo(-130, 0); c.quadraticCurveTo(0, -90, 130, 0); c.lineTo(104, 0); c.quadraticCurveTo(0, -56, -104, 0); c.closePath(); c.fillStyle = s.c1; c.fill(); edge(c, s.c1, 2); for (let i = 0; i <= 6; i++) { const u = i / 6, x = -118 + u * 236, y = -90 * 2 * u * (1 - u) - 4; line(c, [[x, y], [x, y - 40]], shade(s.c1, -0.12), 6); } c.beginPath(); c.moveTo(-122, -42); c.quadraticCurveTo(0, -134, 122, -42); c.strokeStyle = shade(s.c1, 0.1); c.lineWidth = 8; c.stroke(); }, 'wood'],
    sign: [1, (c, o, s) => { line(c, [[0, 0], [0, -60]], shade(s.c1, -0.2), 8); box4(c, -46, -98, 92, 46, 5, s.c1, 2); c.fillStyle = C.ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${Math.min(24, 120 / Math.max(4, (s.text || '').length))}px Georgia, serif`; c.fillText(s.text || '', 0, -75); }, 'wood'],
    boat: [1.3, (c, o, s) => { c.rotate(Math.sin(o.t * 1.2) * 0.03); line(c, [[0, -20], [0, -98]], tn(C.wood), 3.5); poly(c, [[4, -96], [46, -32], [4, -32]], s.c2, 1.4); poly(c, [[-4, -84], [-34, -32], [-4, -32]], shade(s.c2, -0.08), 1.4); blob(c, [[-66, -28], [66, -28], [44, 8], [-44, 8]], s.c1, 1.6); line(c, [[-54, -17], [54, -17]], '#fff8ea', 2.6); }, 'red', 'snow'],
    ship: [1.5, (c, o, s) => { c.rotate(Math.sin(o.t) * 0.025); for (const [x, h] of [[-26, 82], [24, 96]]) { line(c, [[x, -24], [x, -h]], tn(C.wood), 3); for (const [y, w] of [[-h + 6, 15], [-h + 30, 20]]) blob(c, [[x - w, y], [x + w, y], [x + w + 7, y + 11], [x + w, y + 22], [x - w, y + 22], [x - w + 7, y + 11]], s.c2, 1.2); } const f = Math.sin(o.t * 4) * 2; poly(c, [[24, -103], [40, -99 + f], [24, -94]], C.red, 0.8); blob(c, [[-78, -40], [-58, -26], [58, -26], [84, -44], [54, 10], [-54, 10]], s.c1, 1.6); for (let i = 0; i < 4; i++) dot(c, -33 + i * 22, -11, 4, C.light, 1); }, 'wood', 'snow'],
    balloon: [0.75, (c, o, s) => { c.translate(Math.sin(o.t * 0.7) * 2, 0); for (const k of [-1, 1]) line(c, [[k * 8, -16], [k * 20, -42]], tn(C.wood), 1.2); blob(c, [[-16, -38], [-46, -74], [-24, -108], [24, -108], [46, -74], [16, -38]], s.c1); blob(c, [[-6, -36], [-20, -74], [-9, -104], [9, -104], [20, -74], [6, -36]], s.c2, 0); box4(c, -10, -17, 20, 16, 3, tn(C.gold)); for (const x of [-5, 0, 5]) line(c, [[x, -15], [x, -3]], shade(C.gold, -0.25), 0.9); }, 'red', 'gold'],
    rocket: [0.55, (c, o, s) => { if (o.moving || s.go) for (let i = 0; i < 5; i++) { const k = (o.t * 3 + i * 0.2) % 1; c.globalAlpha = 1 - k; dot(c, Math.sin(i * 9 + o.t * 9) * 4, 2 + k * 28, 8 - k * 5, i % 2 ? C.gold : '#ff8a3d'); } c.globalAlpha = 1; for (const k of [-1, 1]) blob(c, [[k * 9, -34], [k * 25, -14], [k * 24, 2], [k * 9, -9]], s.c2); blob(c, [[-14, -6], [-19, -48], [-8, -92], [0, -108], [8, -92], [19, -48], [14, -6]], s.c1); blob(c, [[-13, -74], [-4, -100], [0, -108], [4, -100], [13, -74]], s.c2, 0); dot(c, 0, -54, 8, '#bfe6f5', 2); }, 'snow', 'red'],
    plane: [2.1, (c, o, s) => { c.rotate(Math.sin(o.t * 1.3) * 0.02); blob(c, [[-98, -92], [-70, -96], [-58, -58], [-88, -58]], s.c2, 1.8); blob(c, [[-100, -62], [-20, -76], [70, -76], [104, -46], [70, -20], [-20, -26]], s.c1, 2); blob(c, [[-28, -46], [30, -46], [4, -8], [-36, -8]], s.c2, 1.8); for (let i = 0; i < 4; i++) dot(c, -28 + i * 22, -56, 7, '#cdeaf5', 1.4); c.save(); c.translate(103, -47); c.scale(1, Math.cos(o.t * 22)); ell(c, 0, 0, 3.5, 34, 0, C.ink, 0); c.restore(); }, 'red', 'gold'],
    car: [1.9, (c, o, s) => { shadow(c, 0, 0, 92, 6); blob(c, [[-52, -48], [-34, -96], [30, -96], [56, -48]], s.c1, 2); for (const [x, w] of [[-34, 30], [2, 36]]) box4(c, x, -82, w, 28, 6, '#cdeaf5', 1.6); box4(c, -90, -58, 180, 42, 16, s.c1, 2); dot(c, 84, -42, 7, C.light, 1.4); box4(c, -94, -28, 188, 9, 4, tn(C.metal), 0); for (const x of [-50, 50]) wheel(c, x, -17, 17, o, s); }, 'red'],
    bus: [2, (c, o, s) => { shadow(c, 0, 0, 98, 5); box4(c, -96, -96, 192, 80, 14, s.c1, 2); for (let i = 0; i < 5; i++) box4(c, -84 + i * 35, -84, 28, 30, 5, s.lit ? C.light : '#cdeaf5', 1.6); box4(c, -96, -44, 192, 8, 0, s.c2, 0); dot(c, 90, -28, 5, C.light, 1); for (const x of [-56, 56]) wheel(c, x, -15, 15, o, s); }, 'gold', 'red'],
    train: [2.9, (c, o, s) => { smoke(c, 98, -96, o); for (const [x, col] of [[-142, s.c2], [-52, shade(s.c2, 0.16)]]) { box4(c, x, -78, 80, 60, 6, col, 2); for (const k of [10, 46]) box4(c, x + k, -68, 24, 24, 4, s.lit ? C.light : '#cdeaf5', 1.4); line(c, [[x + 78, -26], [x + 92, -26]], C.ink, 5); } box4(c, 40, -92, 42, 74, 5, s.c1, 2); box4(c, 48, -82, 26, 26, 4, s.lit ? C.light : '#cdeaf5', 1.4); box4(c, 34, -98, 54, 9, 4, shade(s.c1, -0.25), 0); box4(c, 78, -60, 58, 42, 14, s.c1, 2); box4(c, 98, -84, 13, 26, 2, C.ink, 0); poly(c, [[134, -26], [150, -6], [128, -6]], C.gold, 1.4); for (const x of [-122, -84, -32, 8, 56, 88, 118]) wheel(c, x, -13, 13, o, s); }, 'red', 'blue'],
    bicycle: [1.5, (c, o, s) => { for (const x of [-44, 44]) { c.beginPath(); c.arc(x, -30, 28, 0, TAU); c.strokeStyle = C.ink; c.lineWidth = 4; c.stroke(); c.save(); c.translate(x, -30); if (o.moving || s.go) c.rotate(o.t * 5); for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); line(c, [[0, 0], [26, 0]], C.metal, 1); } c.restore(); } for (const p of [[[-44, -30], [-14, -72], [30, -72], [0, -30], [-44, -30]], [[-14, -72], [0, -30]], [[44, -30], [28, -84], [16, -88]]]) line(c, p, s.c1, 5); box4(c, -28, -84, 28, 8, 4, C.ink, 0); }, 'blue'],
    sleigh: [1.5, (c, o, s) => { shadow(c, 0, 0, 58, 5); curve(c, [-54, -14], [-58, -3], [-42, -3], C.gold, 5); line(c, [[-42, -3], [44, -3]], C.gold, 5); curve(c, [44, -3], [66, -3], [58, -22], C.gold, 5); for (const x of [-30, 26]) line(c, [[x, -4], [x + 3, -20]], shade(C.gold, -0.15), 3); if (s.full !== false) { const n = Math.sin(o.t * 2); blob(c, [[-40, -40], [-46, -74 + n], [-22, -86 + n], [4, -70 + n], [2, -40]], tn('#8d5f45')); wrap(c, 4, -40 + n, 17, 17, C.green, C.gold); wrap(c, -14, -60 + n, 14, 15, C.blue, '#fff3d0'); } blob(c, [[-62, -72], [-40, -52], [0, -38], [36, -46], [62, -44], [46, -14], [-44, -14]], s.c1, 1.6); curve(c, [-52, -58], [-20, -34], [46, -38], C.gold, 2.6); star(c, 0, -26, 6, C.gold); }, 'red'],
    carriage: [1.4, (c, o, s) => { shadow(c, 0, 0, 62, 5); blob(c, [[-50, -30], [-54, -78], [0, -106], [54, -78], [50, -30], [0, -16]], s.c1, 1.8); for (const x of [-26, 26]) box4(c, x - 13, -74, 26, 26, 8, '#cdeaf5', 1.6); box4(c, -10, -78, 20, 54, 6, shade(s.c1, -0.12), 1.4); dot(c, 0, -98, 5, s.c2, 1); for (const [x, r] of [[-36, 23], [38, 18]]) wheel(c, x, -r, r, o, s, s.c2); }, 'blue', 'gold'],
    gift: [1, (c, o, s) => { shadow(c, 0, 0, 44, 5); wrap(c, 0, 0, 78, 78, s.c1, s.c2); }, 'red', 'gold'],
    basket: [1.2, (c, o, s) => { c.beginPath(); c.arc(0, -52, 40, Math.PI, 0); c.strokeStyle = shade(s.c1, -0.2); c.lineWidth = 7; c.stroke(); for (let i = 0; i < 5; i++) dot(c, -32 + i * 16, -56 - (i % 2) * 7, 13, s.c2, 1.4); blob(c, [[-58, -56], [58, -56], [44, 4], [-44, 4]], s.c1, 1.8); for (const y of [-38, -20]) line(c, [[-46, y], [46, y]], shade(s.c1, -0.2), 2.4); }, 'gold', 'red'],
    lantern: [0.6, (c, o, s) => { glow(c, 0, -38, 70 + Math.sin(o.t * 5) * 4, C.light, 0.6); c.beginPath(); c.arc(0, -76, 16, Math.PI, 0); c.strokeStyle = s.c1; c.lineWidth = 4; c.stroke(); box4(c, -22, -66, 44, 60, 6, C.light, 2); ell(c, 0, -28 - Math.sin(o.t * 7) * 1.5, 6, 13, 0, '#ff9a3d', 0); for (const x of [-22, 0, 22]) line(c, [[x, -66], [x, -6]], s.c1, 2.6); box4(c, -27, -74, 54, 10, 4, s.c1, 0); box4(c, -27, -8, 54, 8, 4, s.c1, 0); }, 'ink'],
    campfire: [1.1, (c, o, s) => { glow(c, 0, -34, 84 + Math.sin(o.t * 5) * 5, '#ffb347', 0.5); for (const [x, r] of [[0, 1], [-18, 0.62], [18, 0.68]]) for (const [k, col] of [[1, '#ff7b39'], [0.66, '#ffb347'], [0.36, '#ffe9a0']]) { const w = Math.sin(o.t * 6 + x) * 5; blob(c, [[x - 24 * r * k, -8], [x - 12 * r * k + w * 0.4, -52 * r * k], [x + w, -98 * r * k], [x + 12 * r * k + w * 0.4, -52 * r * k], [x + 24 * r * k, -8], [x, 0]], col, 0); } for (const a of [-0.25, 0.25]) { c.save(); c.rotate(a); box4(c, -46, -12, 92, 13, 6, tn(C.trunk), 1.6); c.restore(); } }, 'red'],
    fireplace: [1.25, (c, o, s) => { box4(c, -56, -84, 112, 84, 0, s.c1); for (let r = 0; r < 7; r++) for (let b = 0; b < 5; b++) { const x = -56 + b * 24 - (r % 2 ? 12 : 0), x0 = Math.max(-55, x + 1), x1 = Math.min(55, x + 23); if (x1 > x0) { c.strokeStyle = shade(s.c1, -0.18); c.lineWidth = 0.9; c.strokeRect(x0, -11 - r * 12, x1 - x0, 10); } } c.beginPath(); c.moveTo(-34, 0); c.lineTo(-34, -38); c.quadraticCurveTo(0, -60, 34, -38); c.lineTo(34, 0); c.closePath(); c.fillStyle = '#20150f'; c.fill(); if (s.fire !== false) { c.save(); c.clip(); c.scale(0.52, 0.52); T.campfire[1](c, o, s); c.restore(); glow(c, 0, -18, 66, '#ff9a3c', 0.3); } box4(c, -64, -96, 128, 13, 2, tn(C.wood)); if (s.stockings) for (let i = 0; i < 3; i++) { c.save(); c.translate(-30 + i * 30, -84); c.rotate(Math.sin(o.t * 1.1 + i) * 0.04); blob(c, [[-8, 0], [8, 0], [8, 18], [19, 27], [10, 36], [-9, 29]], i === 1 ? C.green : C.red, 1); box4(c, -9, -2, 18, 7, 3, '#fffaf0', 0.8); c.restore(); } }, 'brick'],
    'christmas tree': [0.7, (c, o, s) => T.pine[1](c, o, Object.assign({}, s, { lights: true })), 'pine'],
    bed: [1.9, (c, o, s) => { box4(c, -95, -100, 12, 100, 4, tn(C.wood)); box4(c, 83, -62, 12, 62, 4, tn(C.wood)); box4(c, -86, -44, 172, 28, 4, '#fffaf0'); box4(c, -80, -62, 44, 24, 11, '#fffdf6', 1.4); blob(c, [[-42, -58], [30, -66], [90, -56], [88, -12], [-40, -12]], s.c1, 1.8); for (let i = 0; i < 6; i++) star(c, -22 + (i % 3) * 38, -44 + (i / 3 | 0) * 20, 6, shade(s.c1, 0.35)); }, 'blue'],
    table: [1.6, (c, o, s) => { for (const x of [-60, 60]) box4(c, x - 6, -76, 12, 76, 3, shade(s.c1, -0.1)); box4(c, -78, -88, 156, 15, 5, s.c1); if (s.color2) blob(c, [[-82, -92], [82, -92], [80, -52], [40, -60], [0, -50], [-40, -60], [-80, -52]], s.c2, 1.4); }, 'wood', 'red'],
    chair: [0.7, (c, o, s) => { blob(c, [[-34, -42], [-38, -92], [-10, -110], [-2, -60], [-6, -38]], s.c1); blob(c, [[-34, -46], [32, -48], [36, -14], [-34, -12]], shade(s.c1, 0.1)); blob(c, [[-20, -58], [22, -62], [30, -50], [20, -42], [-20, -40]], shade(s.c1, -0.08)); for (const x of [-26, 26]) line(c, [[x, -14], [x, 0]], tn(C.wood), 6); }, 'red'],
    bookshelf: [0.9, (c, o, s) => { box4(c, -42, -100, 84, 100, 3, s.c1); for (let r = 0; r < 3; r++) { box4(c, -37, -95 + r * 31, 74, 27, 1, shade(s.c1, -0.4), 0); for (let i = 0; i < 9; i++) { const h = 16 + ((i * 7 + r * 5) % 8); box4(c, -35 + i * 7.8, -68 + r * 31 - h, 6.6, h, 1, [C.red, C.blue, C.gold, C.green, C.flower[3]][(i + r * 2) % 5], 0.6); } } }, 'wood'],
    book: [1.5, (c, o, s) => { poly(c, [[0, -20], [-74, -48], [-74, 0], [0, 0]], s.c1, 2); poly(c, [[0, -20], [74, -48], [74, 0], [0, 0]], s.c1, 2); for (const k of [-1, 1]) { blob(c, [[0, -30], [k * 34, -62], [k * 70, -56], [k * 70, -8], [k * 30, -18], [0, -4]], '#fffaf0', 1.4); for (let i = 0; i < 3; i++) line(c, [[k * 14, -36 + i * 9 + 4], [k * 56, -46 + i * 10]], '#b9ad97', 2); } if (s.magic) for (let i = 0; i < 6; i++) { const k = (o.t * 0.5 + i / 6) % 1; c.globalAlpha = 1 - k; star(c, Math.sin(i * 5) * 40 * (0.4 + k), -50 - k * 60, 7, C.gold); } c.globalAlpha = 1; }, 'red'],
    mug: [1, (c, o, s) => { smoke(c, -4, -66, o); c.beginPath(); c.arc(32, -32, 14, -1.4, 1.4); c.strokeStyle = s.c1; c.lineWidth = 8; c.stroke(); box4(c, -34, -64, 66, 64, 10, s.c1, 2); ell(c, -1, -63, 32, 7, 0, '#6b3f2a', 1.4); }, 'red'],
    cake: [1.2, (c, o, s) => { box4(c, -56, -42, 112, 42, 6, s.c1, 2); box4(c, -38, -72, 76, 32, 6, shade(s.c1, 0.15), 2); for (const [y, w, n] of [[-42, 56, 7], [-72, 38, 5]]) { box4(c, -w, y - 3, w * 2, 9, 4, s.c2, 0); for (let i = 0; i < n; i++) dot(c, -w + 8 + (i * (w * 2 - 16)) / (n - 1), y + 6, 6, s.c2); } for (const x of [-18, 0, 18]) { line(c, [[x, -74], [x, -90]], C.blue, 4); ell(c, x, -96, 3, 6 + Math.sin(o.t * 8 + x), 0, C.gold, 0); glow(c, x, -96, 13, C.light, 0.5); } }, 'flower4', 'snow'],
    chest: [1.3, (c, o, s) => { if (s.open) { blob(c, [[-58, -52], [-58, -100], [58, -100], [58, -52]], shade(s.c1, -0.15), 2); glow(c, 0, -54, 78, C.gold, 0.6); for (let i = 0; i < 9; i++) dot(c, -42 + i * 10.5, -54 - (i % 3) * 6, 9, C.gold, 1.2); } else blob(c, [[-60, -46], [-54, -94], [54, -94], [60, -46]], s.c1, 2); box4(c, -58, -52, 116, 52, 5, s.c1, 2); for (const x of [-42, 32]) box4(c, x, -52, 10, 52, 0, C.gold, 0); box4(c, -9, -56, 18, 20, 4, C.gold, 1.4); }, 'wood'],
    key: [0.5, (c, o, s) => { c.beginPath(); c.arc(0, -80, 15, 0, TAU); c.strokeStyle = s.c1; c.lineWidth = 9; c.stroke(); line(c, [[0, -64], [0, -4]], s.c1, 8); for (const y of [-6, -20]) line(c, [[0, y], [15, y]], s.c1, 7); }, 'gold'],
    ball: [1, (c, o, s) => { shadow(c, 0, 0, 40, 5); c.save(); c.translate(0, -48); if (o.moving) c.rotate(o.t * 5); dot(c, 0, 0, 47, s.c1, 2); c.beginPath(); c.arc(0, 0, 46, -0.5, 0.5); c.arc(0, 0, 46, Math.PI - 0.5, Math.PI + 0.5); c.closePath(); c.fillStyle = s.c2; c.fill(); dot(c, -14, -22, 8, shade(s.c1, 0.4)); c.restore(); }, 'red', 'snow'],
    kite: [0.8, (c, o, s) => { c.rotate(Math.sin(o.t * 1.2) * 0.1); poly(c, [[0, -100], [32, -66], [0, -24], [-32, -66]], s.c1, 1.6); poly(c, [[0, -100], [32, -66], [0, -66]], s.c2, 0); poly(c, [[0, -24], [-32, -66], [0, -66]], s.c2, 0); c.beginPath(); c.moveTo(0, -24); for (let i = 1; i <= 8; i++) c.lineTo(Math.sin(i * 0.9 + o.t * 3) * 5, -24 + i * 6); c.strokeStyle = C.ink; c.lineWidth = 1.2; c.stroke(); for (const i of [3, 6]) star(c, Math.sin(i * 0.9 + o.t * 3) * 5, -24 + i * 6, 5, s.c1); }, 'red', 'gold'],
    umbrella: [1.1, (c, o, s) => { curve(c, [0, -90], [0, -40], [0, -8], tn(C.wood), 4); curve(c, [0, -8], [0, 0], [10, -4], tn(C.wood), 4); blob(c, [[-56, -56], [-44, -96], [0, -112], [44, -96], [56, -56], [36, -64], [18, -56], [0, -64], [-18, -56], [-36, -64]], s.c1, 1.8); }, 'red'],
    snowman: [0.75, (c, o, s) => { shadow(c, 0, 0, 34, 5); for (const [y, r] of [[-22, 25], [-54, 18], [-79, 13]]) dot(c, 0, y, r, '#fbfdff', 1.4); for (const k of [-1, 1]) line(c, [[k * 16, -56], [k * 36, -70 + Math.sin(o.t * 2) * 2]], tn(C.trunk), 2.6); eye(c, -3, -82, 1.8, o.blink || 0); eye(c, 6, -82, 1.8, o.blink || 0); poly(c, [[2, -79], [19, -76], [2, -74]], '#f08a3c', 0.8); for (const y of [-60, -50]) dot(c, 3, y, 2, C.ink); box4(c, -14, -70, 28, 7, 3, s.c1, 1); box4(c, -13, -70, 8, 20, 3, s.c1, 1); box4(c, -17, -92, 34, 4, 2, C.ink, 0); box4(c, -10, -106, 20, 15, 2, C.ink, 0); }, 'red'],
    chimney: [0.7, (c, o, s) => { if (s.smoke) smoke(c, 0, -98, o); box4(c, -26, -80, 52, 80, 0, s.c1); for (let r = 0; r < 6; r++) for (let b = 0; b < 3; b++) { const x0 = Math.max(-25, -26 + b * 20 - (r % 2) * 10), x1 = Math.min(25, -8 + b * 20 - (r % 2) * 10); if (x1 > x0) { c.strokeStyle = shade(s.c1, -0.2); c.lineWidth = 1; c.strokeRect(x0, -12 - r * 13, x1 - x0, 11); } } box4(c, -31, -91, 62, 12, 2, shade(s.c1, -0.12)); if (s.snow) blob(c, [[-34, -88], [-28, -101], [28, -101], [34, -88], [0, -92]], tn(C.snow, 0.3), 0); }, 'brick'],
    roof: [3.2, (c, o, s) => { poly(c, [[-160, 0], [-122, -86], [122, -86], [160, 0]], s.c1, 2); for (let r = 0; r < 4; r++) for (let i = 0; i < 17 - r; i++) { const y = -8 - r * 20, w = 148 - r * 9, x = -w + (i * 2 * w) / (16 - r); c.beginPath(); c.arc(x, y - 6, 9, 0, Math.PI); c.strokeStyle = shade(s.c1, -0.18); c.lineWidth = 2; c.stroke(); } if (s.snow) blob(c, [[-140, -56], [-122, -100], [122, -100], [140, -56], [90, -68], [40, -54], [-10, -68], [-60, -54], [-100, -66]], tn(C.snow, 0.3), 1.4); }, 'roof'],
    'crescent moon': [1, (c, o, s) => { glow(c, 0, -50, 70, s.c1, 0.35); c.beginPath(); c.arc(0, -50, 46, 0.55, TAU - 0.75); c.quadraticCurveTo(-24, -50, 39, -26); c.closePath(); c.fillStyle = s.c1; c.fill(); edge(c, s.c1, 1.4); }, 'moon'],
    star: [1, (c, o, s) => { glow(c, 0, -50, 62, s.c1, 0.35 + 0.1 * Math.sin(o.t * 3)); star(c, 0, -48, 48, s.c1); if (s.face) { eye(c, -9, -50, 4, o.blink || 0); eye(c, 11, -50, 4, o.blink || 0); curve(c, [-6, -38], [1, -31], [9, -38], C.ink, 2.4); } }, 'gold'],
    cloud: [1.9, (c, o, s) => { crown(c, [[-46, -34, 30], [44, -34, 32], [0, -54, 42], [-20, -30, 28], [20, -28, 28]], s.c1, o, 0.4); }, 'cloud'],
    rainbow: [2, (c) => { ['#e8635a', '#f2a24a', '#f5d95a', '#7cc56a', '#5fa8dd', '#9a7fd0'].forEach((col, i) => { c.beginPath(); c.arc(0, 0, 96 - i * 7, Math.PI, 0); c.strokeStyle = fade(col, 0.75); c.lineWidth = 7.5; c.stroke(); }); }, 'red'],
    pond: [4, (c, o, s) => { ell(c, 0, -46, 190, 46, 0, s.c1, 3); for (let i = 0; i < 4; i++) { const k = (o.t * 0.25 + i / 4) % 1; c.beginPath(); c.ellipse(-60 + i * 42, -52 + (i % 2) * 22, 14 + k * 30, 4 + k * 8, 0, 0, TAU); c.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; c.lineWidth = 3; c.stroke(); } if (s.lilies) for (const [x, y] of [[-110, -40], [84, -58], [120, -32]]) { ell(c, x, y, 24, 9, 0, C.green, 2); dot(c, x + 5, y - 7, 8, '#f9b9c8', 1.4); } }, 'water'],
  };
  const SHINES = new Set(['star', 'crescent moon', 'lantern', 'campfire', 'rainbow', 'fireplace']);   // these keep their own light at night
  const colour = (v, d) => (v ? v : d === 'flower4' ? C.flower[0] : C[d]);
  // Book.prop('house', { x, y, h, color, color2, lit, snow, tap, z, … }) → a layer; anything a layer takes works here too
  Book.prop = (name, s = {}, time) => {
    const d = T[name]; if (!d) throw new Error(`no thing "${name}" (there are: ${Object.keys(T).join(', ')})`);
    const when = s.time || time;
    return Object.assign({ name, y: 0.88, h: 0.3, z: -1 }, s, { aspect: d[0], draw: toned(SHINES.has(name) ? 'day' : when, (c, b, o) => { const q = Object.assign({}, s); q.c1 = tn(colour(s.color, d[2])); q.c2 = tn(colour(s.color2, d[3] || d[2])); if (q.lit == null) q.lit = when === 'night' || when === 'dusk'; c.save(); c.scale(b.u, b.u); d[1](c, o, q); c.restore(); }, 0.5) });
  };

  // ================================================================ characters: 100 units tall, feet at (0, 0), facing right
  const HATS = {   // on a head of radius r at (0, 0)
    santa: (c, r, h, o) => { blob(c, [[-r * 1.02, -r * 0.42], [-r * 0.9, -r * 1.3], [-r * 0.3, -r * 2], [-r * 1.7, -r * 1.55], [-r * 1.2, -r * 1.2], [r * 0.6, -r * 1.55], [r * 1.02, -r * 0.5]], h.c); dot(c, -r * 1.45, -r * 1.42 + Math.sin(o.t * 2) * r * 0.06, r * 0.3, '#ffffff', 1); box4(c, -r * 1.1, -r * 0.72, r * 2.2, r * 0.42, r * 0.2, '#ffffff', 1); },
    cap: (c, r, h) => { c.beginPath(); c.arc(0, -r * 0.35, r * 0.98, Math.PI, 0); c.closePath(); c.fillStyle = h.c; c.fill(); edge(c, h.c, 1.2); box4(c, r * 0.1, -r * 0.5, r * 1.5, r * 0.24, r * 0.12, shade(h.c, -0.12), 1); },
    beanie: (c, r, h) => { c.beginPath(); c.arc(0, -r * 0.3, r * 1.05, Math.PI, 0); c.closePath(); c.fillStyle = h.c; c.fill(); edge(c, h.c, 1.2); box4(c, -r * 1.1, -r * 0.56, r * 2.2, r * 0.36, r * 0.16, shade(h.c, 0.25), 1); dot(c, 0, -r * 1.42, r * 0.28, h.c2 || '#ffffff', 1); },
    witch: (c, r, h) => { ell(c, 0, -r * 0.62, r * 1.65, r * 0.3, 0, h.c); blob(c, [[-r * 0.9, -r * 0.6], [-r * 0.45, -r * 1.7], [-r * 0.9, -r * 2.7], [r * 0.45, -r * 1.7], [r * 0.95, -r * 0.6]], h.c); box4(c, -r * 0.78, -r * 0.98, r * 1.56, r * 0.28, 1, h.c2 || C.gold, 0); },
    crown: (c, r, h) => { poly(c, [[-r * 0.75, -r * 0.62], [-r * 0.9, -r * 1.5], [-r * 0.4, -r * 1.1], [0, -r * 1.65], [r * 0.4, -r * 1.1], [r * 0.9, -r * 1.5], [r * 0.75, -r * 0.62]], h.c || C.gold); for (const x of [-0.42, 0, 0.42]) dot(c, x * r, -r * 0.84, r * 0.11, C.red); },
    straw: (c, r, h) => { ell(c, 0, -r * 0.55, r * 1.7, r * 0.34, 0, h.c); blob(c, [[-r * 0.85, -r * 0.55], [-r * 0.8, -r * 1.45], [r * 0.8, -r * 1.45], [r * 0.85, -r * 0.55]], h.c); box4(c, -r * 0.76, -r * 0.86, r * 1.52, r * 0.24, 1, h.c2 || C.red, 0); },
    tophat: (c, r, h) => { box4(c, -r * 0.7, -r * 1.95, r * 1.4, r * 1.4, r * 0.1, h.c); box4(c, -r * 0.7, -r * 0.95, r * 1.4, r * 0.26, 0, h.c2 || C.red, 0); ell(c, 0, -r * 0.58, r * 1.25, r * 0.2, 0, h.c); },
    bow: (c, r, h) => { for (const k of [-1, 1]) blob(c, [[-r * 0.3, -r * 1.02], [-r * 0.3 + k * r * 0.75, -r * 1.42], [-r * 0.3 + k * r * 0.75, -r * 0.68]], h.c, 1); dot(c, -r * 0.3, -r * 1.04, r * 0.16, shade(h.c, -0.15), 0.8); },
    helmet: (c, r, h) => { c.beginPath(); c.arc(0, 0, r * 1.42, 0, TAU); c.fillStyle = 'rgba(205,234,245,.32)'; c.fill(); c.strokeStyle = h.c; c.lineWidth = r * 0.14; c.stroke(); },
    scarf: (c, r, h) => { c.beginPath(); c.arc(-r * 0.1, r * 0.02, r * 1.14, Math.PI * 0.62, Math.PI * 1.78); c.quadraticCurveTo(-r * 0.1, -r * 0.5, -r * 0.3, r * 0.98); c.closePath(); c.fillStyle = h.c; c.fill(); edge(c, h.c, 1.2); },
    hood: (c, r, h) => { c.beginPath(); c.arc(-r * 0.12, 0, r * 1.24, Math.PI * 0.55, Math.PI * 1.82); c.quadraticCurveTo(r * 0.15, -r * 0.35, -r * 0.25, r * 1.1); c.closePath(); c.fillStyle = h.c; c.fill(); edge(c, h.c, 1.2); },
    flower: (c, r) => { for (const [x, i] of [[-0.5, 0], [0, 1], [0.5, 2]]) flower(c, x * r, -r * 0.5, r * 0.24, C.flower[i], 0, C.green); },
  };
  const hat = (c, r, v, col, o) => { if (!v) return; const h = typeof v === 'string' ? { kind: v } : v; const f = HATS[h.kind]; if (f) f(c, r, { c: h.color || col || { witch: '#4a3b78', crown: C.gold, straw: '#e8c878', tophat: '#2f2d3a', helmet: C.metal }[h.kind] || C.red, c2: h.color2 }, o); };
  const mouth = (c, x, y, r, mood, col = C.ink) => {
    if (mood === 'surprised') { ell(c, x, y + r * 0.1, r * 0.15, r * 0.2, 0, '#8a3b3b', 0); return; }
    if (mood === 'happy' || mood === 'cheer') { c.beginPath(); c.arc(x, y - r * 0.05, r * 0.3, 0.05 * Math.PI, 0.95 * Math.PI); c.closePath(); c.fillStyle = '#8a3b3b'; c.fill(); return; }
    const s = mood === 'sad' ? -1 : 1; curve(c, [x - r * 0.24, y + (s < 0 ? r * 0.12 : 0)], [x, y + s * r * 0.24], [x + r * 0.26, y + (s < 0 ? r * 0.12 : -r * 0.02)], col, r * 0.09);
  };
  const HAIR = {
    short: (c, r, h) => blob(c, [[-r * 1.12, r * 0.15], [-r * 1.12, -r * 0.8], [-r * 0.3, -r * 1.35], [r * 0.8, -r * 1.1], [r * 1.02, -r * 0.35], [r * 0.2, -r * 0.62], [-r * 0.6, -r * 0.35]], h),
    curly: (c, r, h) => crown(c, [[-0.95, 0.1, 0.36], [-1, -0.42, 0.4], [-0.62, -0.88, 0.42], [-0.05, -1.05, 0.42], [0.52, -0.86, 0.38], [0.88, -0.5, 0.28]].map(([x, y, k]) => [x * r, y * r, k * r]), h, { t: 0 }, 0),
    long: (c, r, h) => { HAIR.short(c, r, h); }, bob: (c, r, h) => { HAIR.short(c, r, h); blob(c, [[-r * 1.15, -r * 0.6], [-r * 1.25, r * 0.6], [-r * 0.9, r * 1.02], [-r * 0.45, r * 0.6], [-r * 0.6, -r * 0.4]], h); },
    bun: (c, r, h) => { dot(c, -r * 0.55, -r * 1.22, r * 0.42, h, 1.2); HAIR.short(c, r, h); }, ponytail: (c, r, h) => HAIR.short(c, r, h), braids: (c, r, h) => { HAIR.short(c, r, h); for (let i = 0; i < 4; i++) dot(c, -r * 0.72 - i * r * 0.04, r * (0.55 + i * 0.32), r * 0.2, h, 0.9); dot(c, -r * 0.88, r * 1.82, r * 0.13, C.red); },
  };
  const hairBack = (c, r, style, h, o) => {
    if (style === 'long') blob(c, [[-r * 0.7, -r * 1], [-r * 1.35, -r * 0.2], [-r * 1.45, r * 1.5], [-r * 0.6, r * 2], [r * 0.2, r * 1.2], [r * 0.4, -r * 0.8]], shade(h, -0.08));
    if (style === 'ponytail') { const s = Math.sin(o.t * 2) * r * 0.08; blob(c, [[-r * 0.8, -r * 0.7], [-r * 1.7, -r * 0.75 + s], [-r * 1.85, r * 0.75 + s], [-r * 1.35, r * 0.95 + s], [-r * 1.05, -r * 0.1]], h); }
  };
  const personHead = (d) => (c, r, o, mood, closed) => {
    const bald = d.hair === false || d.hairStyle === 'bald', hc = d.hair || '#6b4630', style = d.hairStyle || 'short', old = d.age === 'elder';
    if (!bald) hairBack(c, r, style, hc, o);
    if (d.beard === 'long') blob(c, [[-r * 0.85, r * 0.1], [-r * 0.75, r * 1.25], [r * 0.15, r * 2.1], [r * 0.95, r * 1.1], [r * 0.98, r * 0.15]], d.beardColor || (old ? '#f5f5f8' : hc));
    dot(c, 0, 0, r, d.skin || '#f2c9a5', 1.2); ell(c, -r * 0.52, r * 0.12, r * 0.18, r * 0.24, 0, shade(d.skin || '#f2c9a5', -0.06), 0.9);
    if (d.beard) { const bc = d.beardColor || (old ? '#f5f5f8' : hc); blob(c, [[-r * 0.78, r * 0.12], [-r * 0.7, r * 0.95], [r * 0.25, r * (d.beard === 'long' ? 1.6 : 1.25)], [r * 0.98, r * 0.85], [r * 1.02, r * 0.28], [r * 0.4, r * 0.42]], bc, 1); }
    if (!bald && !(d.hat && /^(hood|scarf)$/.test(d.hat.kind || d.hat))) (HAIR[style] || HAIR.short)(c, r, hc);
    const wide2 = mood === 'surprised' ? 1.3 : 1; for (const x of [0.12, 0.66]) eye(c, x * r, -r * 0.06, r * 0.13 * wide2, closed ? 1 : o.blink, (mood === 'happy' || mood === 'cheer') && !closed);
    for (const x of [0.12, 0.66]) line(c, [[(x - 0.13) * r, -r * (mood === 'sad' ? 0.3 + (x > 0.3 ? 0.08 : -0.06) + 0.06 : 0.36) - (mood === 'surprised' ? r * 0.12 : 0)], [(x + 0.13) * r, -r * (mood === 'sad' ? 0.3 + (x > 0.3 ? -0.06 : 0.08) + 0.06 : 0.38) - (mood === 'surprised' ? r * 0.12 : 0)]], old ? '#e8e8ee' : shade(hc, -0.15), r * 0.09);
    dot(c, r * 0.02, r * 0.3, r * 0.16, 'rgba(236,110,100,.32)'); dot(c, r * 0.76, r * 0.3, r * 0.13, 'rgba(236,110,100,.32)');
    ell(c, r * 0.5, r * 0.16, r * (d.nose || 0.12), r * (d.nose || 0.12) * 0.85, 0, shade(d.skin || '#f2c9a5', -0.12), 0);
    if (d.beard || d.moustache) { mouth(c, r * 0.42, r * 0.62, r, mood); for (const k of [-1, 1]) ell(c, r * (0.44 + k * 0.24), r * 0.42, r * 0.3, r * 0.13, k * 0.25, shade(d.beardColor || (old ? '#f5f5f8' : hc), 0.12), 0.8); } else mouth(c, r * 0.42, r * 0.52, r, mood);
    if (d.glasses) { for (const x of [0.12, 0.66]) { c.beginPath(); c.arc(x * r, -r * 0.04, r * 0.24, 0, TAU); c.strokeStyle = d.glasses === true ? C.ink : d.glasses; c.lineWidth = r * 0.07; c.stroke(); } line(c, [[r * 0.36, -r * 0.04], [r * 0.42, -r * 0.04]], d.glasses === true ? C.ink : d.glasses, r * 0.07); }
    hat(c, r, d.hat, d.hatColor, o);
  };

  // two-legged body shared by people, animals that walk upright and robots. d: age, build, clothes, top, bottom, trim, shoes, scarf, cape, carry…
  const biped = (d, head) => (c, box, o) => {
    c.save(); c.scale(box.u, box.u);
    const kid = d.age === 'child' || d.child, r = d.headSize || (kid ? 19 : d.age === 'elder' ? 15.5 : 15), hipY = kid ? -23 : -30, neck = kid ? -48 : -60, headY = neck - r * 0.88;
    const pose = o.pose || 'stand', walking = (o.moving && pose !== 'fly') || pose === 'walk' || pose === 'run', ph = o.walk >= 0 ? o.walk : M.loop(o.t, pose === 'run' ? 0.5 : 0.9), closed = pose === 'sleep';
    const mood = pose === 'happy' || pose === 'cheer' ? 'happy' : pose === 'sad' ? 'sad' : pose === 'surprised' ? 'surprised' : '', round = d.build === 'round' ? 1.42 : d.build === 'slim' ? 0.86 : 1;
    const top = d.top || C.red, bottom = d.bottom || C.blue, skin = d.skin || '#f2c9a5', hand = d.mittens || skin, shoes = d.shoes || '#5a3d2b', clothes = d.clothes || 'shirt', w = (kid ? 12.5 : 13.5) * round, bare = clothes === 'none';
    const sit = pose === 'sit' || pose === 'ride', sleeve = bare ? d.limb || skin : d.sleeve || (clothes === 'overalls' || clothes === 'apron' ? d.shirt || '#fff3df' : top);
    if (pose === 'sleep') { shadow(c, 0, 0, 50, 5); c.translate(48, -w * 1.1); c.rotate(-Math.PI / 2); } else if (pose === 'fly') { c.translate(-42, -26); c.rotate(1.15 + Math.sin(o.t * 2) * 0.04); } else if (!sit) shadow(c, 0, 0, 20 * round, 4); else c.translate(-w * 0.5, -hipY - 14);
    const br = pose === 'sleep' ? Math.sin(o.t * 1.3) * 0.8 : pose === 'cheer' || pose === 'happy' ? -Math.abs(Math.sin(o.t * 5)) * 2 : 0, sh = [w * 0.1, neck + 7 + br];
    const at = { head: { x: 2, y: headY + br, r }, hand: { x: 0, y: 0 }, back: { x: -w, y: neck + 12 }, body: { x: 0, y: (neck + hipY) / 2, w }, hip: { x: 0, y: hipY } };
    if (d.behind) d.behind(c, o, at);
    if (d.cape) { const f = Math.sin(o.t * 3) * 3; blob(c, [[-2, neck + 1], [-w - 4, neck + 16], [-w - 11 + f, hipY + 12], [-w * 0.2 + f, hipY + 14], [w * 0.6, neck + 4]], d.cape); }
    if (d.tail) d.tail(c, w, hipY, o);
    // the arm behind, the legs, the body
    const arm = (front) => {
      const k = front ? 1 : -1, x0 = front ? sh[0] - w * 0.25 : sh[0] + w * 0.35, y0 = sh[1], len = kid ? 21 : 26; let a = 0.18 * k * -1 + (front ? 0.1 : 0), b = 0;
      if (walking) a = Math.sin(ph * TAU) * 0.62 * k; if (pose === 'wave' && !front) { a = 2.0 + Math.sin(o.t * 6) * 0.25; b = 0.1; } if (pose === 'cheer' || pose === 'happy') a = front ? -2.15 + Math.sin(o.t * 6) * 0.12 : 2.1 - Math.sin(o.t * 6) * 0.12;
      if (pose === 'point' && !front) a = 1.6; if (pose === 'hold' || pose === 'ride' || pose === 'eat') a = front ? 1.15 : 1.3; if (pose === 'surprised') a = front ? -1.1 : 1.9; if (pose === 'fly') a = front ? 1.9 : 2.2; if (pose === 'sad') a = front ? 0.12 : 0.25; if (sit && pose !== 'ride') a = front ? 0.75 : 0.95; if (pose === 'carry' && front) a = -2.5; if (pose === 'read') a = 1.05;
      const hx = x0 + Math.sin(a) * len, hy = y0 + Math.cos(a) * len, qx = x0 + Math.sin(a - 0.28) * len * 0.55, qy = y0 + Math.cos(a - 0.28) * len * 0.55;
      limb(c, [x0, y0], [qx, qy], [hx, hy], front ? sleeve : shade(sleeve, -0.08), kid ? 6.5 : 7.5); dot(c, hx, hy, kid ? 4.4 : 4.8, hand, 1); if (!front) at.hand = { x: hx, y: hy };
    };
    arm(false);
    const legs = [-1, 1].map((k) => { const x = k * w * 0.42; if (sit) return [[x * 0.5, hipY], [w * 0.9, hipY - 3 - (k > 0 ? 1 : 0)], [w * 1.35 + k * 2, hipY + 10], [w * 1.35 + k * 2, hipY + 12]]; const s = walking ? Math.sin(ph * TAU + (k > 0 ? Math.PI : 0)) : 0; return [[x, hipY], [x + s * 4, hipY / 2], [x + s * 11, -3 - Math.max(0, walking ? Math.cos(ph * TAU + (k > 0 ? Math.PI : 0)) : 0) * 5], [x + s * 11, 0]]; });
    legs.forEach((l, i) => { const lc = bare ? d.limb || skin : clothes === 'dress' || clothes === 'robe' ? d.tights || skin : bottom; limb(c, l[0], l[1], l[2], i ? lc : shade(lc, -0.07), kid ? 7.5 : 8.5); ell(c, l[2][0] + 2.4, l[2][1] + (sit ? 1 : 0), 6.6, 3.9, 0, shoes, 1); });
    if (d.bag === 'backpack') box4(c, -w - 8, neck + 5, 11, 24, 5, d.bagColor || C.green);
    if (pose === 'carry' || d.bag === 'sack') { const s = Math.sin(o.t * 1.6) * 1.2; blob(c, [[-w - 2, neck + 4 + s], [-w - 25, neck + 3 + s], [-w - 31, neck + 28 + s], [-w - 8, neck + 36 + s], [-w + 4, neck + 18 + s]], d.bagColor || '#a37650'); curve(c, [-w - 3, neck + 3 + s], [-w + 4, neck - 6], [-2, neck + 2], shade(d.bagColor || '#a37650', -0.2), 3); }
    const long = clothes === 'robe' ? (sit ? 2 : -hipY - 5) : clothes === 'dress' ? (sit ? 2 : -hipY * 0.42) : clothes === 'coat' ? (sit ? 3 : -hipY * 0.5) : 2, flare = clothes === 'dress' ? 1.6 : clothes === 'robe' ? 1.5 : clothes === 'coat' ? 1.28 : 1.02, yb = hipY + long, col = bare ? skin : clothes === 'overalls' ? bottom : clothes === 'apron' ? bottom : top;
    const torso = (cc) => blob(c, [[-w * 0.5, neck + 0.5 + br], [w * 0.55, neck + 0.5 + br], [w * 1.18, neck + 14], [w * 1.22 * flare, yb], [w * 0.4, yb + 5], [-w * 0.4, yb + 5], [-w * 1.22 * flare, yb], [-w * 1.18, neck + 14]], cc, 1.3);
    torso(col);
    if (d.belly) ell(c, w * 0.28, (neck + hipY) / 2 + 4, w * 0.68, (hipY - neck) * 0.44, 0, d.belly, 0);
    if (clothes === 'overalls') { c.save(); torso(bottom); c.clip(); c.fillStyle = d.shirt || '#fff3df'; c.fillRect(-w * 2, neck - 4, w * 4, 14 + br); for (const x of [-w * 0.35, w * 0.6]) line(c, [[x, neck - 2], [x, neck + 14]], bottom, 4); c.restore(); dot(c, w * 0.6, neck + 12, 1.6, C.gold); dot(c, -w * 0.35, neck + 12, 1.6, C.gold); }
    if (clothes === 'apron') { c.save(); torso(bottom); c.clip(); c.fillStyle = d.shirt || '#fff3df'; c.fillRect(-w * 2, neck - 4, w * 4, 12); c.restore(); blob(c, [[w * 0.0, neck + 8], [w * 0.95, neck + 8], [w * 1.25, yb + 2], [-w * 0.25, yb + 3]], top, 1); }
    if (clothes === 'coat' || d.trim) { const tr = d.trim || shade(top, 0.35); c.save(); torso(col); c.clip(); c.fillStyle = tr; c.fillRect(-w * 2.5, yb - 3.5, w * 5, 9); if (clothes === 'coat') c.fillRect(w * 0.32, neck, w * 0.36, yb - neck); c.restore(); }
    if (clothes === 'shirt' && d.pattern) { c.save(); torso(col); c.clip(); c.fillStyle = d.patternColor || shade(top, 0.4); if (d.pattern === 'stripes') for (let y = neck + 3; y < hipY; y += 7) c.fillRect(-w * 2, y, w * 4, 3); else for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(-w + (i % 4) * w * 0.7 + ((i / 4) | 0) % 2 * 4, neck + 6 + ((i / 4) | 0) * 8, 1.7, 0, TAU); c.fill(); } c.restore(); }
    if (d.belt) { const y = hipY - (clothes === 'coat' ? 5 : 1); box4(c, -w * 1.2, y - 3, w * 2.4, 6, 1.5, d.belt === true ? '#2f2a2c' : d.belt, 0); box4(c, w * 0.22, y - 4, 8, 8, 1.5, C.gold, 0.9); }
    if (d.buttons) for (let i = 0; i < 3; i++) dot(c, w * 0.42, neck + 9 + i * 7, 1.5, d.buttons);
    arm(true);
    if (d.scarf) { box4(c, -w * 0.72, neck - 3 + br, w * 1.5, 7, 3.5, d.scarf, 1); const f = Math.sin(o.t * 2.4) * 2; blob(c, [[-w * 0.4, neck + 1], [-w * 0.9 - 3, neck + 14 + f], [-w * 0.9 + 4, neck + 17 + f], [0, neck + 3]], d.scarf, 1); }
    // the head, tipping with the mood
    c.save(); c.translate(at.head.x, at.head.y); c.rotate(pose === 'sad' ? 0.2 : pose === 'fly' ? -0.9 : pose === 'sleep' ? 0 : Math.sin(o.t * 1.3) * 0.03 + (mood === 'happy' ? -0.08 : 0)); head(c, r, o, mood, closed); c.restore();
    if (d.front) d.front(c, o, at);
    c.restore(); if (closed) zzz(c, -box.w * 0.1 - 40 * box.u, -34 * box.u, 13 * box.u, o.t);
  };
  const POSES = ['stand', 'walk', 'wave', 'happy', 'point', 'hold', 'carry', 'sit', 'ride', 'read', 'sad', 'surprised', 'sleep', 'fly'];
  // Book.person({ label, about, age, skin, hair, hairStyle, clothes, top, bottom, hat, … }) → a character for Book.cast.add
  Book.person = (d = {}) => ({ label: d.label, about: d.about, aspect: 0.62, poses: POSES, draw: biped(d, personHead(d)) });

  // ---------------------------------------------------------------- animals
  const K = {   // fur, light parts, ears, snout, tail, legs (2 or 4), and what makes the kind itself
    bear: { fur: '#a8754a', light: '#e5c49c', ear: 'round', snout: 'short', tail: 'stub', legs: 2, build: 'round' }, panda: { fur: '#fbfaf6', light: '#ffffff', ear: 'round', dark: '#33323a', patch: true, snout: 'short', tail: 'stub', legs: 2, build: 'round' },
    rabbit: { fur: '#cbb29a', light: '#f7ecdf', ear: 'long', snout: 'tiny', tail: 'puff', legs: 2 }, mouse: { fur: '#a9a4ae', light: '#eee6e6', ear: 'big', snout: 'point', tail: 'string', legs: 2, child: true }, squirrel: { fur: '#c4703a', light: '#f8e0c0', ear: 'point', snout: 'tiny', tail: 'plume', legs: 2 },
    hedgehog: { fur: '#d9b38c', light: '#f3dec4', ear: 'small', snout: 'point', spikes: '#6f543f', legs: 2, child: true }, pig: { fur: '#f3b3b3', light: '#f9cfcb', ear: 'flop', snout: 'pig', tail: 'curl', legs: 2, build: 'round' }, frog: { fur: '#6fb04f', light: '#dff0b8', ear: 'frog', snout: 'none', legs: 2 }, monkey: { fur: '#8c5d3f', light: '#efcda6', ear: 'side', snout: 'monkey', tail: 'long', legs: 2 }, raccoon: { fur: '#8f929c', light: '#e6e6ea', ear: 'point', snout: 'short', mask: '#3f3f49', tail: 'rings', legs: 2 },
    cat: { fur: '#e09a50', light: '#fdeed8', ear: 'point', snout: 'tiny', whiskers: true, tail: 'long', legs: 4 }, dog: { fur: '#c08a55', light: '#f6e4cb', ear: 'flop', snout: 'mid', tail: 'long', legs: 4 }, fox: { fur: '#dd7235', light: '#fff1df', ear: 'point', snout: 'long', tail: 'plume', socks: '#4b332a', legs: 4 }, wolf: { fur: '#83899a', light: '#dfe3ea', ear: 'point', snout: 'long', tail: 'plume', legs: 4 },
    lion: { fur: '#e4ae5b', light: '#f9e3b8', ear: 'round', snout: 'short', mane: '#a8602c', tail: 'tuft', legs: 4 }, tiger: { fur: '#ec9a3f', light: '#fff2de', ear: 'round', snout: 'short', stripes: '#4a3428', tail: 'long', legs: 4 },
    horse: { fur: '#a5704a', light: '#d6b08a', ear: 'point', snout: 'horse', mane: '#59382a', tail: 'hair', legs: 4, tall: 1 }, unicorn: { fur: '#fdf8fb', light: '#ffffff', ear: 'point', snout: 'horse', mane: '#d99be0', horn: true, tail: 'hair', legs: 4, tall: 1 }, donkey: { fur: '#97928f', light: '#e5dfd8', ear: 'long', snout: 'horse', mane: '#4e4a4b', tail: 'tuft', legs: 4, tall: 0.9 }, zebra: { fur: '#fbf9f4', light: '#ffffff', ear: 'point', snout: 'horse', mane: '#33323a', stripes: '#33323a', tail: 'tuft', legs: 4, tall: 1 },
    cow: { fur: '#fbf7ef', light: '#f6c9bf', ear: 'flop', snout: 'cow', horns: 'small', spots: '#5a4038', tail: 'tuft', legs: 4, tall: 0.75, fat: 1.15 }, goat: { fur: '#ece5da', light: '#fffaf2', ear: 'flop', snout: 'mid', horns: 'back', goatee: true, tail: 'stub', legs: 4, tall: 0.7 }, sheep: { fur: '#4d4650', light: '#6b6370', ear: 'flop', snout: 'mid', wool: '#fbf6ea', tail: 'puff', legs: 4, tall: 0.6 },
    deer: { fur: '#b97b48', light: '#f5dfc0', ear: 'leaf', snout: 'mid', horns: 'antlers', tail: 'puff', dots: true, legs: 4, tall: 1 }, reindeer: { fur: '#a06c48', light: '#ecd8be', ear: 'leaf', snout: 'mid', horns: 'antlers', ruff: true, tail: 'puff', legs: 4, tall: 0.95 }, giraffe: { fur: '#f2c766', light: '#fdeec0', ear: 'leaf', snout: 'mid', horns: 'knobs', spots: '#b9793a', tail: 'tuft', legs: 4, tall: 2 },
    elephant: { fur: '#a3a9b8', light: '#d7b7bf', ear: 'elephant', snout: 'trunk', tail: 'tuft', legs: 4, tall: 0.55, fat: 1.4 }, dragon: { fur: '#5fae74', light: '#f3e3a0', ear: 'fin', snout: 'long', horns: 'back', wings: '#e8a24a', ridge: '#e8a24a', tail: 'dragon', legs: 4, tall: 0.95 },
  };
  Book.kinds = Object.keys(K);
  const antlers = (c, r, col, small) => { for (const [k, cc] of [[0.5, shade(col, -0.12)], [0, col]]) { const x = -r * 0.1 + k * r * 0.7, h = small ? 0.55 : 1; for (const [a, q, b, w] of [[[x, -r * 0.8], [x - r * 0.7, -r * (0.8 + h * 0.8)], [x - r * 0.35, -r * (0.8 + h * 1.6)], 0.17], [[x - r * 0.4, -r * (0.8 + h * 0.75)], [x + r * 0.1, -r * (0.8 + h * 0.9)], [x + r * 0.2, -r * (0.8 + h * 1.3)], 0.13], [[x - r * 0.42, -r * (0.8 + h * 0.95)], [x - r * 0.95, -r * (0.8 + h * 1.05)], [x - r * 1, -r * (0.8 + h * 1.45)], 0.12]]) curve(c, a, q, b, cc, r * w); } };
  const animalHead = (d) => (c, r, o, mood, closed) => {
    const f = d.fur, l = d.light, inner = d.inner || '#f0a9a6', dk = d.dark || f, tw = Math.sin(o.t * 2.1) * 0.05;
    if (d.mane && d.snout !== 'horse') crown(c, Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * TAU; return [Math.cos(a) * r * 1.02 - r * 0.1, Math.sin(a) * r * 1.02, r * 0.42]; }), d.mane, o, 0.2);
    if (d.spikes) for (const [r2, k] of [[1.62, 0], [1.34, 0.12]]) { const pts = []; for (let i = 0; i <= 14; i++) { const a = 1.9 + (i / 14) * 3.1; pts.push([Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86], [Math.cos(a + 0.11) * r * r2, Math.sin(a + 0.11) * r * r2]); } poly(c, pts, shade(d.spikes, k), 0.9); }
    if (d.horns === 'antlers') antlers(c, r, d.hornColor || '#7a5638', d.young); if (d.horns === 'back') for (const x of [-0.3, 0.15]) limb(c, [x * r, -r * 0.75], [(x - 0.2) * r, -r * 1.6], [(x - 0.85) * r, -r * 1.65], d.hornColor || '#cdbb98', r * 0.2); if (d.horns === 'small') for (const k of [-0.55, 0.45]) limb(c, [k * r, -r * 0.7], [k * r * 1.3, -r * 1.1], [k * r * 1.1, -r * 1.35], '#efe3c8', r * 0.17); if (d.horns === 'knobs') for (const x of [-0.25, 0.25]) { line(c, [[x * r, -r * 0.8], [x * r, -r * 1.4]], f, r * 0.16); dot(c, x * r, -r * 1.45, r * 0.15, d.spots || '#8a5a30'); }
    const E = d.ear, ear = (x, y, a, w, h, col, inn) => { c.save(); c.translate(x * r, y * r); c.rotate(a + tw); ell(c, 0, -h * r, w * r, h * r, 0, col); if (inn) ell(c, r * 0.03, -h * r * 0.92, w * r * 0.5, h * r * 0.7, 0, inn, 0); c.restore(); }, tri = (x, a) => { c.save(); c.translate(x * r, -r * 0.62); c.rotate(a + tw); poly(c, [[-r * 0.36, r * 0.1], [0, -r * 0.86], [r * 0.36, r * 0.1]], dk); poly(c, [[-r * 0.17, r * 0.02], [r * 0.01, -r * 0.55], [r * 0.18, r * 0.02]], inner, 0); c.restore(); };
    if (E === 'round') for (const x of [-0.66, 0.5]) { dot(c, x * r, -r * 0.8, r * 0.36, dk, 1.1); dot(c, x * r, -r * 0.76, r * 0.18, d.dark ? shade(dk, 0.15) : inner); } if (E === 'big') for (const x of [-0.8, 0.52]) { dot(c, x * r, -r * 0.95, r * 0.62, f, 1.1); dot(c, x * r, -r * 0.92, r * 0.38, inner); } if (E === 'small') dot(c, -r * 0.42, -r * 0.7, r * 0.24, shade(f, -0.1), 1);
    if (E === 'long') { ear(-0.42, -0.72, -0.3, 0.27, 0.86, f, inner); ear(0.14, -0.84, 0.06, 0.27, 0.86, f, inner); } if (E === 'point') { tri(-0.52, -0.32); tri(0.4, 0.2); } if (E === 'leaf' || E === 'fin') { ear(-0.62, -0.5, -1.15, 0.22, 0.48, E === 'fin' ? d.ridge : f, inner); } if (E === 'side') for (const x of [-0.98]) { dot(c, x * r, 0, r * 0.38, f, 1.1); dot(c, x * r, 0, r * 0.22, l); }
    if (d.snout === 'horse' && d.mane) { blob(c, [[-r * 0.25, -r * 1.3], [-r * 1.15, -r * 0.7], [-r * 1.35, r * 0.8], [-r * 0.7, r * 1], [-r * 0.45, -r * 0.4], [r * 0.25, -r * 0.75]], d.mane, 1); }
    if (d.horn) { poly(c, [[r * 0.02, -r * 0.82], [r * 0.45, -r * 1.95], [r * 0.4, -r * 0.72]], C.gold, 1); for (const k of [0.25, 0.5]) line(c, [[r * (0.08 + k * 0.33), -r * (0.86 + k * 0.95)], [r * (0.4 + k * 0.03), -r * (0.82 + k * 0.85)]], shade(C.gold, -0.2), 0.8); }
    // the head itself, its snout to the right
    let ex = [0.08, 0.62], ey = -0.1, mx = 0.5, my = 0.55, nose = d.nose || (d.snout === 'point' || d.snout === 'tiny' ? '#d97b7b' : '#463a3a');
    if (d.snout === 'horse' || d.snout === 'mid' || d.snout === 'long' || d.snout === 'cow') {
      const L = d.snout === 'horse' ? 1.55 : d.snout === 'long' ? 1.62 : d.snout === 'cow' ? 1.35 : 1.4, th = d.snout === 'horse' ? 0.5 : d.snout === 'long' ? 0.3 : 0.48;
      blob(c, [[-r * 0.98, -r * 0.55], [-r * 0.1, -r * 1.12], [r * 0.72, -r * 0.62], [r * L, r * 0.02], [r * (L + 0.06), r * (th + 0.18)], [r * 0.5, r * 0.95], [-r * 0.75, r * 0.98]], f, 1.2);
      if (d.snout === 'long') blob(c, [[-r * 0.55, r * 0.5], [r * 0.35, r * 0.18], [r * (L - 0.05), r * 0.2], [r * L, r * 0.45], [r * 0.45, r * 0.95], [-r * 0.4, r * 0.92]], l, 0); else ell(c, r * (L - 0.45), r * 0.3, r * 0.5, r * 0.42, 0.18, l, 0);
      ex = [0.2, 0.2]; ey = -0.2; mx = L - 0.55; my = 0.55; if (d.snout === 'horse' || d.snout === 'cow') { ell(c, r * (L - 0.22), r * 0.12, r * 0.07, r * 0.1, 0.3, '#6b4a45', 0); } else ell(c, r * (L - 0.1), r * 0.02, r * 0.18, r * 0.14, 0.2, nose, 0);
    } else {
      dot(c, 0, 0, r, f, 1.2);
      if (d.patch) for (const x of [0.08, 0.66]) ell(c, x * r, -r * 0.08, r * 0.24, r * 0.3, x < 0.3 ? 0.4 : -0.4, dk, 0); if (d.mask) ell(c, r * 0.38, -r * 0.08, r * 0.64, r * 0.24, 0, d.mask, 0);
      if (d.snout === 'short' || d.snout === 'monkey') { if (d.snout === 'monkey') ell(c, r * 0.36, -r * 0.05, r * 0.6, r * 0.5, 0, l, 0); ell(c, r * 0.44, r * 0.4, r * 0.5, r * 0.38, 0, l, 0); ell(c, r * 0.5, r * 0.18, r * 0.17, r * 0.12, 0, nose, 0); my = 0.5; } if (d.snout === 'tiny') { ell(c, r * 0.44, r * 0.4, r * 0.42, r * 0.3, 0, l, 0); ell(c, r * 0.52, r * 0.22, r * 0.1, r * 0.075, 0, nose, 0); my = 0.42; }
      if (d.snout === 'point') { blob(c, [[r * 0.35, -r * 0.25], [r * 1.45, r * 0.28], [r * 0.9, r * 0.62], [r * 0.1, r * 0.8]], f, 0); dot(c, r * 1.2, r * 0.27, r * 0.15, nose); ex = [0.1, 0.56]; mx = 0.62; my = 0.52; } if (d.snout === 'pig') { ell(c, r * 0.62, r * 0.24, r * 0.32, r * 0.26, 0, shade(f, -0.1), 1); for (const x of [0.54, 0.72]) ell(c, x * r, r * 0.24, r * 0.05, r * 0.09, 0, '#a3605f', 0); mx = 0.45; my = 0.66; }
      if (E === 'frog') for (const x of [-0.05, 0.66]) { dot(c, x * r, -r * 0.82, r * 0.36, f, 1.1); dot(c, x * r, -r * 0.84, r * 0.25, '#ffffff'); } if (E === 'frog') { ey = -0.82; ex = [0, 0.7]; mx = 0.4; my = 0.25; ell(c, r * 0.4, r * 0.5, r * 0.62, r * 0.38, 0, l, 0); }
      if (d.snout === 'trunk') { const s = Math.sin(o.t * 1.2) * 0.12; limb(c, [r * 0.7, r * 0.15], [r * 1.35, r * (0.9 + s)], [r * (1.15 + s), r * 2], f, r * 0.42); for (const k of [0.8, 1.15, 1.5]) line(c, [[r * 1, r * k], [r * 1.32, r * (k + 0.04)]], shade(f, -0.2), 0.8); ex = [0.34, 0.34]; mx = 0.45; my = 0.72; }
      if (E === 'elephant') { c.save(); c.translate(-r * 0.4, -r * 0.1); c.rotate(tw * 1.6); blob(c, [[r * 0.15, -r * 0.8], [-r * 1.1, -r * 1.05], [-r * 1.45, r * 0.2], [-r * 0.75, r * 1.15], [r * 0.2, r * 0.6]], shade(f, -0.05)); blob(c, [[-r * 0.1, -r * 0.5], [-r * 0.85, -r * 0.65], [-r * 1.05, r * 0.15], [-r * 0.6, r * 0.75], [-r * 0.05, r * 0.4]], l, 0); c.restore(); }
    }
    if (d.wool) crown(c, [[-0.55, -0.72, 0.38], [0, -0.95, 0.42], [0.45, -0.72, 0.3]].map(([x, y, k]) => [x * r, y * r, k * r]), d.wool, o, 0);
    if (d.stripes) for (const [x, a] of [[-0.35, -0.3], [0, 0], [0.32, 0.25]]) line(c, [[x * r, -r * 0.95], [(x * 0.8 + a * 0.1) * r, -r * 0.6]], d.stripes, r * 0.11);
    if (E === 'flop') { c.save(); c.translate(-r * 0.55, -r * 0.55); c.rotate(0.35 + tw * 2 + (d.snout === 'cow' || d.snout === 'mid' && d.tall ? 0.8 : 0)); ell(c, 0, r * 0.5, r * 0.27, r * 0.56, 0, d.earColor || shade(d.spots || f, d.spots ? 0 : -0.12)); c.restore(); }
    const side = ex[0] === ex[1], er = r * (side ? 0.15 : 0.13) * (mood === 'surprised' ? 1.3 : 1); for (const x of side ? [ex[0]] : ex) eye(c, x * r, ey * r, er, closed ? 1 : o.blink, mood === 'happy' && !closed);
    if (mood === 'sad') for (const x of side ? [ex[0]] : ex) line(c, [[(x - 0.16) * r, (ey - 0.22) * r], [(x + 0.14) * r, (ey - 0.34) * r]], C.ink, r * 0.07);
    dot(c, r * (side ? ex[0] - 0.12 : -0.08), r * 0.32, r * 0.16, 'rgba(236,110,100,.28)'); if (d.snout !== 'trunk') mouth(c, mx * r, my * r, r * 0.85, mood, C.ink);
    if (d.whiskers || d.ear === 'big') for (const k of [-0.1, 0.12]) line(c, [[r * 0.8, r * (0.32 + k)], [r * 1.35, r * (0.26 + k * 2)]], 'rgba(60,50,50,.5)', 0.7); if (d.goatee) blob(c, [[r * 0.4, r * 0.85], [r * 0.45, r * 1.5], [r * 0.85, r * 0.85]], l, 0.9);
    if (d.glasses) { c.beginPath(); c.arc(ex[0] * r, ey * r, r * 0.26, 0, TAU); c.moveTo(ex[1] * r + r * 0.26, ey * r); if (!side) c.arc(ex[1] * r, ey * r, r * 0.26, 0, TAU); c.strokeStyle = C.ink; c.lineWidth = r * 0.07; c.stroke(); }
    hat(c, r, d.hat, d.hatColor, o);
  };
  const tails = (d) => (c, x, y, o, k = 1) => { // the tail, its root at (x, y), going left
    const w = Math.sin(o.t * 2.6) * 4 * k, f = d.fur;
    if (d.tailKind === 'stub') dot(c, x - 2 * k, y, 5 * k, f, 1); if (d.tailKind === 'puff') dot(c, x - 3 * k, y, 6 * k, d.wool || d.light, 1); if (d.tailKind === 'string') curve(c, [x, y], [x - 16 * k, y + 8 * k], [x - 26 * k, y - 8 * k + w], shade(f, -0.1), 2.4 * k); if (d.tailKind === 'curl') { c.beginPath(); c.arc(x - 5 * k, y, 4.5 * k, 0, 5); c.strokeStyle = shade(f, -0.2); c.lineWidth = 2.6 * k; c.stroke(); }
    if (d.tailKind === 'long') { limb(c, [x, y], [x - 18 * k, y + 4 * k], [x - 22 * k, y - 22 * k + w], f, 5 * k); if (d.stripes) dot(c, x - 22 * k, y - 22 * k + w, 3.4 * k, d.stripes); } if (d.tailKind === 'tuft') { curve(c, [x, y], [x - 12 * k, y + 8 * k], [x - 12 * k + w * 0.4, y + 24 * k], shade(f, -0.15), 3 * k); ell(c, x - 12 * k + w * 0.4, y + 27 * k, 4 * k, 6 * k, 0, d.mane || shade(f, -0.4), 0.8); }
    if (d.tailKind === 'hair') blob(c, [[x + 2 * k, y - 4 * k], [x - 16 * k, y - 4 * k], [x - 22 * k + w * 0.4, y + 22 * k], [x - 14 * k + w * 0.5, y + 36 * k], [x - 5 * k, y + 14 * k]], d.mane, 1); if (d.tailKind === 'rings' || d.tailKind === 'plume') { const pl = [[x + 3 * k, y + 4 * k], [x - 15 * k, y + 10 * k], [x - 32 * k, y - 8 * k + w], [x - 25 * k, y - 34 * k + w], [x - 10 * k, y - 22 * k + w], [x - 6 * k, y - 6 * k]]; blob(c, pl, f, 1.1); if (d.tailKind === 'plume' && d.kind !== 'squirrel') ell(c, x - 25 * k, y - 21 * k + w, 5.5 * k, 8 * k, 0.4, d.light, 0); if (d.tailKind === 'rings') for (const q of [0, 1, 2]) line(c, [[x - 30 * k + q * 4 * k, y - 18 * k + q * 9 * k + w], [x - 13 * k + q * 2 * k, y - 14 * k + q * 9 * k + w]], d.mask, 3.4 * k); }
    if (d.tailKind === 'dragon') { blob(c, [[x + 6 * k, y - 8 * k], [x - 20 * k, y - 2 * k], [x - 42 * k, y - 12 * k + w], [x - 46 * k, y - 8 * k + w], [x - 22 * k, y + 14 * k], [x + 6 * k, y + 12 * k]], f, 1.2); poly(c, [[x - 40 * k, y - 16 * k + w], [x - 58 * k, y - 16 * k + w], [x - 45 * k, y - 2 * k + w]], d.ridge, 1); }
  };
  const quad = (d, head) => (c, box, o) => {   // four legs, seen from the side
    c.save(); c.scale(box.u, box.u);
    const g = d.tall || 0.5, pose = o.pose || 'stand', fly = pose === 'fly', walking = o.moving || pose === 'walk' || pose === 'run' || fly, ph = o.walk >= 0 && !fly ? o.walk : M.loop(o.t, fly ? 1 : pose === 'run' ? 0.45 : 0.9), closed = pose === 'sleep', mood = pose === 'happy' || pose === 'cheer' ? 'happy' : pose === 'sad' ? 'sad' : pose === 'surprised' ? 'surprised' : '';
    // sizes from how long-legged it is: g 0.5 a cat, 1 a horse, 2 a giraffe
    const tallest = g > 1.5, r = tallest ? 7.5 : (g > 0.85 ? 11.5 : 17 - g * 4) * (d.fat ? 1.12 : 1), leg = tallest ? 38 : 20 + g * 14, bw = (tallest ? 19 : 27) * (d.long || 1), bh = (tallest ? 12 : 17 - g * 1.5) * (d.fat || 1), by = -(leg + bh * 0.72), hx = tallest ? 31 : bw * 0.92 + r * 0.42, hy = tallest ? -86 : Math.max(-100 + r * 1.35 + (d.horns === 'antlers' ? r * 0.75 : 0), by - bh * 0.5 - r * (0.7 + g * 0.75)), f = d.fur;
    c.translate(-bw * 0.18, 0); const sit = pose === 'sit', down = closed ? leg * 0.86 : 0; if (!fly) shadow(c, 0, 0, bw * 1.25, 4.5); c.translate(0, down);
    if (fly) c.rotate(-0.1 + Math.sin(o.t * 2) * 0.03); if (sit) { c.translate(0, leg * 0.25); c.rotate(-0.3); }
    const bob = walking ? Math.abs(Math.sin(ph * TAU)) * -1.4 : Math.sin(o.t * 1.5) * 0.4, dip = pose === 'eat' ? 1 : closed ? 0.55 : pose === 'sad' ? 0.25 : 0, H = { x: hx + dip * 5, y: hy + (by + leg * (closed ? 0.2 : 0.55) - hy) * dip + bob - (mood === 'happy' ? 2 : 0) };
    const at = { head: { x: H.x, y: H.y, r }, back: { x: 0, y: by - bh }, neck: { x: bw * 0.72, y: by - bh * 0.35 }, body: { x: 0, y: by, w: bw, h: bh }, hand: { x: H.x + r * 1.3, y: H.y + r * 0.6 } };
    if (d.behind) d.behind(c, o, at);
    const wing = (k) => { const a = (fly ? Math.sin(o.t * 6) * 0.6 : Math.sin(o.t * 1.4) * 0.08 + 0.35) * k; c.save(); c.translate(-2, by - bh * 0.7); c.rotate(a); blob(c, [[4, 2], [-6, -40], [-34, -50], [-28, -34], [-36, -26], [-24, -18], [-26, -6], [-6, 4]], k < 0 ? shade(d.wings, -0.15) : d.wings, 1.2); c.restore(); }; if (d.wings) wing(-1);
    tails(d)(c, -bw * 0.95, by - bh * 0.25, o, 0.75 + (tallest ? 0 : g * 0.25));
    const L = (x, k, far) => { const s = walking ? Math.sin(ph * TAU + k) : 0, col = far ? shade(f, -0.13) : f, th = (tallest ? 5 : 7.4 - g * 1) * (d.fat ? 1.45 : 1), lift = walking && !fly ? Math.max(0, Math.cos(ph * TAU + k)) * 4 : 0; if (closed) { ell(c, x + (x > 0 ? 7 : 3), by + bh * 0.82, 11, 4, 0, col, 1); return; } const fx = x + (fly ? (x > 0 ? 13 : -9) + s * 5 : s * 7), fy = fly ? -leg * 0.36 : -lift; limb(c, [x, by + bh * 0.3], [x + (x > 0 ? s * 2 : -2 + s * 2), by + bh * 0.3 + (fy - by) * 0.45], [fx, fy - th * 0.45], col, th); if (d.socks || d.tall) limb(c, [fx, fy - th * 1.1], [fx, fy - th * 0.8], [fx, fy - th * 0.42], d.socks || shade(f, -0.45), th * 0.96); };
    L(-bw * 0.52, Math.PI, true); L(bw * 0.72, 0, true);
    // neck, body
    if (g > 0.55 || tallest) blob(c, [[bw * 0.25, by - bh * 0.6], [H.x - r * 0.95, H.y - r * 0.1], [H.x + r * 0.15, H.y + r * 0.7], [bw * 1.02, by + bh * 0.25]], f, 1.2);
    blob(c, [[-bw * 1.12, by - bh * 0.75], [-bw * 0.2, by - bh * 1.12], [bw * 0.95, by - bh * 1.02], [bw * 1.12, by + bh * 0.5], [bw * 0.3, by + bh * 1.12], [-bw * 0.95, by + bh * 1.0]], f, 1.3); if (g > 0.55 && !d.wool) { c.save(); c.beginPath(); c.ellipse(bw * 0.72, by - bh * 0.35, bw * 0.3, bh * 0.62, 0.3, 0, TAU); c.fillStyle = f; c.fill(); c.restore(); }
    ell(c, bw * 0.1, by + bh * 0.62, bw * 0.66, bh * 0.3, 0, d.wool ? f : d.light, 0);
    if (d.wool) crown(c, [[-0.95, -0.2, 0.6], [-0.6, -0.8, 0.62], [0, -0.95, 0.68], [0.6, -0.75, 0.62], [0.95, -0.1, 0.55], [0.55, 0.5, 0.6], [-0.05, 0.55, 0.62], [-0.65, 0.45, 0.6], [0, -0.2, 0.9]].map(([x, y, k]) => [x * bw, by + y * bh, k * bh]), d.wool, o, 0);
    if (d.spots) for (const [x, y, a, b] of tallest && closed ? [[-0.6, -0.3, 3.4, 3], [0, -0.5, 3.8, 3], [0.5, 0.1, 3.4, 3], [-0.2, 0.25, 3, 2.6]] : tallest ? [[-0.6, -0.3, 3.4, 3], [0, -0.5, 3.8, 3], [0.5, 0.1, 3.4, 3], [-0.2, 0.25, 3, 2.6], [0.95, -1.9, 3, 3], [1.12, -3, 2.6, 2.6], [1.35, -4, 2.2, 2.2]] : [[-0.62, -0.25, 9, 7], [0.2, -0.55, 8, 5], [0.7, 0.2, 6, 5]]) ell(c, x * bw, by + y * bh, a, b, 0.4, d.spots, 0);
    if (d.stripes) for (const x of [-0.75, -0.42, -0.08, 0.28, 0.62]) curve(c, [x * bw, by - bh * 0.9], [(x + 0.1) * bw, by - bh * 0.3], [x * bw, by + bh * 0.25], d.stripes, 2.4); if (d.dots) for (const [x, y] of [[-0.6, -0.5], [-0.3, -0.2], [-0.05, -0.6], [0.25, -0.3], [-0.7, -0.05]]) dot(c, x * bw, by + y * bh, 1.6, d.light);
    if (d.ridge) for (let i = 0; i < 5; i++) poly(c, [[-bw * 0.85 + i * bw * 0.36, by - bh * 0.9], [-bw * 0.72 + i * bw * 0.36, by - bh * 1.45], [-bw * 0.55 + i * bw * 0.36, by - bh * 0.92]], d.ridge, 0.9);
    if (d.blanket) { blob(c, [[-bw * 0.5, by - bh * 1.12], [bw * 0.4, by - bh * 1.12], [bw * 0.46, by + bh * 0.1], [-bw * 0.56, by + bh * 0.1]], d.blanket, 1); line(c, [[-bw * 0.48, by - bh * 0.02], [bw * 0.38, by - bh * 0.02]], C.gold, 2); }
    L(-bw * 0.72, 0, false); L(bw * 0.52, Math.PI, false); if (d.wings) wing(1);
    if (d.ruff) blob(c, [[H.x - r * 0.9, H.y + r * 0.35], [H.x + r * 0.35, H.y + r * 0.75], [bw * 1.12, by + bh * 0.1], [bw * 0.9, by + bh * 0.75], [bw * 0.5, by - bh * 0.1]], d.light, 0);
    if (d.scarf || d.collar || d.bells) { const nx = (H.x + bw * 0.75) / 2 + r * 0.1, ny = (H.y + by) / 2 + r * 0.35; c.save(); c.translate(nx, ny); c.rotate(0.35); box4(c, -r * 0.82, -r * 0.2, r * 1.64, r * 0.42, r * 0.2, d.scarf || d.collar || C.red, 1); if (d.scarf) blob(c, [[-r * 0.5, 0], [-r * 0.95, r * 0.95], [-r * 0.45, r * 1.05], [-r * 0.1, r * 0.1]], d.scarf, 1); if (d.bells || d.collar) for (const x of d.bells ? [-0.5, 0, 0.5] : [0.1]) dot(c, x * r, r * 0.34 + Math.sin(o.t * 8 + x) * 0.5, r * 0.18, C.gold, 0.8); c.restore(); }
    c.save(); c.translate(H.x, H.y); c.rotate((sit ? 0.3 : 0) + dip * 0.35 + (mood === 'happy' ? -0.12 : 0) + Math.sin(o.t * 1.4) * 0.03); head(c, r, o, mood, closed); c.restore();
    if (d.front) d.front(c, o, at);
    c.restore(); if (closed) zzz(c, hx * box.u, (by + leg * 0.6) * box.u, 13 * box.u, o.t);
  };
  // Book.animal({ kind: 'fox', fur, light, legs: 2 | 4, clothes…, hat, scarf }) → a character. legs 2 walks upright and can wear clothes
  Book.animal = (d = {}) => {
    const k = K[d.kind]; if (!k) throw new Error(`no animal "${d.kind}" (there are: ${Book.kinds.join(', ')}; birds and others: Book.bird, Book.creature)`);
    const q = Object.assign({}, k, Object.fromEntries(Object.entries(d).filter((e) => e[1] !== undefined))); q.tailKind = k.tail; if (d.color) q.fur = d.color;
    if (q.legs === 4) return { label: d.label, about: d.about, aspect: q.tall > 1.5 ? 0.95 : 1.2, poses: ['stand', 'walk', 'run', 'happy', 'eat', 'sad', 'surprised', 'sit', 'sleep', 'fly'], draw: quad(q, animalHead(q)) };
    const limbs = k.dark || q.fur; Object.assign(q, { skin: q.fur, clothes: d.clothes || 'none', shoes: d.shoes || shade(limbs, -0.15), mittens: d.mittens || limbs, belly: (d.clothes || 'none') === 'none' ? d.belly || q.light : null, headSize: d.headSize || (q.age === 'child' || q.child ? 19 : 17.5), tail: (c, w, hip, o) => tails(q)(c, -w * 0.95, hip + 1, o, 0.8) });
    if (k.dark) { q.limb = k.dark; q.tights = k.dark; }
    return { label: d.label, about: d.about, aspect: 0.7, poses: POSES, draw: biped(q, animalHead(q)) };
  };

  // ---------------------------------------------------------------- birds
  const BIRDS = {
    robin: { body: '#8a6f55', belly: '#e2683c', beak: '#f0a83c' }, bluebird: { body: '#5b8fd8', belly: '#f7e3cb', beak: '#f0a83c' }, crow: { body: '#3a3c4a', belly: '#4a4d5e', beak: '#6b6b72' }, chick: { body: '#fbd65a', belly: '#fff0b0', beak: '#ef8f35' }, parrot: { body: '#d9433f', belly: '#f2bb45', beak: '#3f3b40', wing: '#3f8fd0' },
    duck: { body: '#fdf8ec', belly: '#ffffff', beak: '#f0962f', bill: true, neck: 0.5 }, goose: { body: '#f7f4ee', belly: '#ffffff', beak: '#ef8f35', bill: true, neck: 1.1 }, swan: { body: '#ffffff', belly: '#ffffff', beak: '#e8763a', bill: true, neck: 1.4 }, hen: { body: '#c9703f', belly: '#f0c79a', beak: '#f0b03c', comb: true, neck: 0.4 }, rooster: { body: '#b8502f', belly: '#f0a24a', beak: '#f0b03c', comb: true, neck: 0.6, plume: '#2f6f5e' },
    owl: { body: '#9a7550', belly: '#ecd6b2', beak: '#e8a13c', upright: true, disc: '#f5e6cc' }, penguin: { body: '#363c50', belly: '#ffffff', beak: '#f0962f', upright: true, disc: '#ffffff', flippers: true },
  };
  Book.birds = Object.keys(BIRDS);
  // Book.bird({ kind: 'owl', body, belly, hat, scarf }) → a character (poses sit, stand, walk, fly, happy, sleep)
  Book.bird = (d = {}) => {
    const k = Object.assign({}, BIRDS[d.kind] || BIRDS.bluebird, d);
    return { label: d.label, about: d.about, aspect: k.upright ? 0.75 : 1.2, poses: ['stand', 'walk', 'fly', 'happy', 'sad', 'sleep'], draw(c, box, o) {
      c.save(); c.scale(box.u, box.u);
      const pose = o.pose || 'stand', fly = pose === 'fly' || (o.moving && pose !== 'walk' && !k.flippers && !k.bill && !k.comb), happy = pose === 'happy', closed = pose === 'sleep', walk = !fly && (pose === 'walk' || o.moving), ph = o.walk >= 0 ? o.walk : M.loop(o.t, 0.7), wc = k.wing || shade(k.body, -0.12);
      const flap = fly ? Math.sin(o.t * 13) * 0.95 : happy ? Math.abs(Math.sin(o.t * 9)) * 0.9 : 0;
      if (!fly) shadow(c, 0, 0, 24, 4);
      if (k.upright) {   // owl, penguin
        c.rotate(walk ? Math.sin(ph * TAU) * 0.08 : 0); for (const x of [-9, 9]) ell(c, x + 3, -3, 9, 4, 0, k.beak, 1);
        for (const s of [-1, 1]) { c.save(); c.translate(s * 24, -54); c.rotate(s * (-0.16 - flap)); blob(c, [[-7, -8], [7, -8], [10, 26], [0, 38], [-10, 26]], wc, 1.2); c.restore(); }
        blob(c, [[-24, -92], [24, -92], [36, -40], [28, -3], [-28, -3], [-36, -40]], k.body, 1.4); ell(c, 4, -30, 21, 26, 0, k.belly, 0); if (k.kind === 'owl') { for (let r = 0; r < 3; r++) for (let i = 0; i < 3 + (r % 2); i++) curve(c, [-10 + i * 10 - (r % 2) * 5, -40 + r * 11], [-6 + i * 10 - (r % 2) * 5, -35 + r * 11], [-2 + i * 10 - (r % 2) * 5, -40 + r * 11], shade(k.belly, -0.18), 1.6); for (const s of [-1, 1]) poly(c, [[s * 12, -88], [s * 25, -101], [s * 25, -82]], k.body, 1); }
        for (const x of [-8, 13]) { dot(c, x, -70, k.flippers ? 10 : 13, k.disc, k.flippers ? 0 : 1); eye(c, x + 1, -70, k.flippers ? 3 : 5, closed ? 1 : o.blink, happy); } poly(c, [[-2, -65], [k.flippers ? 18 : 8, -61], [-1, -56]], k.beak, 1); if (k.scarf) { box4(c, -29, -54, 58, 9, 4, k.scarf, 1); box4(c, -24, -50, 10, 22, 4, k.scarf, 1); } c.save(); c.translate(2, -74); hat(c, 23, d.hat, d.hatColor, o); c.restore();
      } else {
        const n = (k.neck || 0) * 26, leg = fly ? 0 : 15, y0 = -leg - 21 - (fly ? 14 : 0), hx = 22 + n * 0.22, hy = y0 - 21 - n + (closed ? n * 0.5 + 6 : 0) + Math.sin(o.t * 1.6) * 0.6; const s = 100 / Math.max(62, 62 + n * 0.9 + (k.comb ? 6 : 0)); c.scale(s, s);
        if (!fly) for (const [x, q] of [[-5, 0], [7, Math.PI]]) { const m = walk ? Math.sin(ph * TAU + q) * 5 : 0; line(c, [[x, y0 + 14], [x + m, -1]], k.beak, 2.6); line(c, [[x + m, -1], [x + m + 6, -1]], k.beak, 2.6); }
        if (k.plume) for (const a of [-0.9, -0.5, -0.1]) curve(c, [-24, y0 - 4], [-44, y0 - 24 + a * 16], [-50, y0 - 2 + a * 26], k.plume, 6); else blob(c, [[-20, y0 - 8], [-46, y0 - 14], [-44, y0 + 2], [-20, y0 + 8]], wc, 1.1);
        blob(c, [[-32, y0 - 8], [-4, y0 - 24], [28, y0 - 16], [32, y0 + 8], [6, y0 + 22], [-24, y0 + 14]], k.body, 1.3); if (n) limb(c, [20, y0 - 4], [30 + n * 0.2, y0 - 14 - n * 0.4], [hx, hy + 5], k.body, 13); ell(c, 9, y0 + 7, 18, 11, 0, k.belly, 0);
        if (k.comb) crown(c, [[hx - 5, hy - 13, 4.5], [hx + 1, hy - 15, 5], [hx + 7, hy - 12, 4]], C.red, o, 0); dot(c, hx, hy, 13.5, k.body, 1.3); if (k.bill) blob(c, [[hx + 9, hy - 3], [hx + 30, hy + 1], [hx + 28, hy + 8], [hx + 9, hy + 7]], k.beak, 1); else poly(c, [[hx + 11, hy - 4], [hx + 25, hy + 1], [hx + 11, hy + 6]], k.beak, 1); if (k.comb) ell(c, hx + 13, hy + 11, 3, 5, 0, C.red, 0);
        eye(c, hx + 4, hy - 2, 2.9, closed ? 1 : o.blink, happy); dot(c, hx - 1, hy + 5, 2.8, 'rgba(236,110,100,.35)'); if (k.scarf) { box4(c, hx - 13, hy + 9, 23, 7, 3, k.scarf, 1); box4(c, hx - 13, hy + 11, 7, 15, 3, k.scarf, 1); } c.save(); c.translate(hx, hy); hat(c, 13.5, d.hat, d.hatColor, o); c.restore();
        c.save(); c.translate(-2, y0 - 6); c.rotate(fly ? -0.5 - flap : -flap * 0.8); blob(c, fly ? [[8, 4], [-4, -28], [-30, -38], [-28, -16], [-16, 4]] : [[14, -5], [-2, -10], [-30, 4], [-24, 14], [6, 12]], wc, 1.1); c.restore();
      }
      if (d.front) d.front(c, o, { head: k.upright ? { x: 2, y: -74, r: 23 } : { x: 22, y: -76, r: 14 }, hand: { x: 30, y: -60 }, back: { x: -14, y: -40 } });
      c.restore(); if (closed) zzz(c, box.w * 0.2, -80 * box.u, 12 * box.u, o.t);
    } };
  };

  // ---------------------------------------------------------------- the rest: sea, garden and invented creatures
  const swim = (o) => Math.sin(o.t * 5);
  const face = (c, x, y, r, o, gap = 2.4) => { const p = o.pose, h = p === 'happy'; for (const k of [0, 1]) eye(c, x + k * r * gap, y, r, p === 'sleep' ? 1 : o.blink, h); mouth(c, x + r * gap * 0.55, y + r * 2, r * 3, p === 'happy' || p === 'sad' || p === 'surprised' ? p : ''); };
  const CREATURES = {
    fish: [1.5, '#f2913d', '#ffe2b8', (c, o, a, b) => { const s = swim(o) * 7; blob(c, [[-34, -50], [-74, -88 + s], [-64, -50 + s], [-74, -12 + s]], shade(a, -0.1), 2); blob(c, [[-10, -84], [22, -104], [34, -78]], shade(a, -0.1), 1.6); blob(c, [[-48, -50], [-10, -98], [54, -86], [74, -48], [54, -12], [-10, -4]], a, 2); for (const x of [-6, 18]) curve(c, [x, -84], [x + 12, -50], [x, -16], b, 7); ell(c, 4, -38, 13, 7, 0.5 + s * 0.03, shade(a, -0.14), 1.4); face(c, 46, -60, 6, o, 0); }],
    whale: [1.7, '#5a88b8', '#e6f1f6', (c, o, a, b) => { const s = swim({ t: o.t * 0.4 }) * 6; blob(c, [[-52, -46], [-84, -74 + s], [-104, -96 + s], [-76, -98 + s], [-64, -84 + s], [-52, -102 + s], [-44, -70 + s]], a, 2); blob(c, [[-66, -50], [-30, -86], [40, -98], [86, -66], [80, -16], [20, 4], [-36, -14]], a, 2); blob(c, [[-20, -14], [40, -34], [84, -40], [76, -12], [20, 3]], b, 0); ell(c, 14, -20, 22, 9, 0.6 + s * 0.02, shade(a, -0.12), 1.6); face(c, 58, -58, 5, o, 0); for (let i = 0; i < 6; i++) { const k = (o.t * 0.8 + i / 6) % 1; c.globalAlpha = 0.8 * (1 - k); dot(c, 22 + (i % 2 ? 1 : -1) * k * 16, -92 - Math.sin(k * 2.6) * 26, 4.5, '#dff2fb'); } c.globalAlpha = 1; }],
    octopus: [1.1, '#d96b8a', '#f9c6d2', (c, o, a, b) => { for (let i = 0; i < 6; i++) { const x = -34 + i * 13.6, s = Math.sin(o.t * 2.4 + i) * 7; limb(c, [x * 0.7, -36], [x * 1.1 + s, -16], [x * 1.35 - s, -4], i % 2 ? a : shade(a, -0.08), 10); } blob(c, [[-38, -30], [-46, -76], [0, -112], [46, -76], [38, -30], [0, -20]], a, 2); face(c, -2, -58, 5.5, o, 3.6); for (const [x, y, r] of [[-26, -78, 6], [-14, -90, 4], [-30, -62, 3.5]]) dot(c, x, y, r, b); }],
    crab: [1.7, '#e0573f', '#f9b59b', (c, o, a) => { const s = Math.sin(o.t * 4); for (const k of [-1, 1]) { for (let i = 0; i < 3; i++) limb(c, [k * 38, -30], [k * (60 + i * 8), -40 + i * 12], [k * (56 + i * 11), -2], a, 5); limb(c, [k * 40, -48], [k * 70, -56], [k * 66, -76 + s * 3], a, 8); dot(c, k * 66, -86 + s * 3, 15, a, 1.8); poly(c, [[k * 62, -92 + s * 3], [k * 60, -108 + s * 3], [k * 76, -102 + s * 3]], shade(a, 0.3), 0); line(c, [[k * 12, -58], [k * 13, -78]], a, 5); dot(c, k * 13, -82, 9, '#ffffff', 1.4); eye(c, k * 13 + 1, -82, 4, o.blink || 0, o.pose === 'happy'); } blob(c, [[-56, -44], [-30, -72], [30, -72], [56, -44], [30, -8], [-30, -8]], a, 2); mouth(c, 0, -36, 22, o.pose === 'happy' ? 'happy' : ''); }],
    turtle: [1.7, '#8cc07a', '#7a9a4a', (c, o, a, b) => { const s = Math.sin((o.walk >= 0 ? o.walk : M.loop(o.t, 1.6)) * TAU) * (o.moving || o.pose === 'walk' ? 8 : 0); for (const [x, k] of [[-44, 1], [30, -1]]) limb(c, [x, -26], [x + s * k * 0.5, -14], [x + s * k, -7], a, 16); poly(c, [[-62, -24], [-86, -16], [-60, -12]], a, 1.4); limb(c, [50, -30], [66, -36], [72, -52], a, 17); ell(c, 78, -62 + Math.sin(o.t * 1.4) * 1.5, 21, 18, 0, a, 1.8); eye(c, 85, -66, 4, o.pose === 'sleep' ? 1 : o.blink, o.pose === 'happy'); mouth(c, 88, -55, 13, o.pose === 'happy' ? 'happy' : ''); blob(c, [[-72, -20], [-58, -80], [0, -104], [56, -78], [64, -20]], b, 2); for (const [x, y, r] of [[-4, -62, 17], [-36, -48, 12], [28, -48, 12]]) dot(c, x, y, r, shade(b, 0.18), 1.4); box4(c, -72, -30, 136, 13, 6, shade(b, -0.14), 1.4); }],
    snail: [1.4, '#e6c79c', '#c9704f', (c, o, a, b) => { blob(c, [[-66, -2], [-40, -20], [30, -18], [46, -62], [66, -62], [66, -14], [40, 2]], a, 1.8); for (const x of [50, 64]) { limb(c, [x, -58], [x + 2, -76], [x + 5, -84 + Math.sin(o.t * 2 + x) * 2], a, 4); eye(c, x + 5, -88, 5, o.blink || 0, o.pose === 'happy'); } mouth(c, 58, -44, 14, o.pose === 'happy' ? 'happy' : ''); dot(c, -10, -50, 42, b, 2); c.beginPath(); for (let i = 0; i < 60; i++) { const k = i / 60, an = k * 15; c.lineTo(-10 + Math.cos(an) * 34 * (1 - k), -50 + Math.sin(an) * 34 * (1 - k)); } c.strokeStyle = shade(b, 0.4); c.lineWidth = 5; c.stroke(); }],
    butterfly: [1.2, '#c58be8', '#ffd76a', (c, o, a, b) => { const k = 0.35 + 0.65 * Math.abs(Math.sin(o.t * (o.moving || o.pose === 'fly' ? 9 : 3))); for (const s of [-1, 1]) { blob(c, [[0, -52], [s * 26 * k, -104], [s * 60 * k, -96], [s * 52 * k, -54]], a, 1.6); blob(c, [[0, -50], [s * 46 * k, -52], [s * 44 * k, -10], [s * 16 * k, -12]], shade(a, 0.15), 1.6); dot(c, s * 36 * k, -78, 8 * k, b); dot(c, s * 28 * k, -32, 6 * k, b); } box4(c, -5, -72, 10, 50, 5, '#5a4458', 0); dot(c, 0, -76, 9, '#5a4458'); for (const s of [-1, 1]) curve(c, [s * 3, -82], [s * 6, -96], [s * 14, -100], '#5a4458', 2); eye(c, -3, -77, 2.4, 0, true); eye(c, 5, -77, 2.4, 0, true); }],
    bee: [1.3, '#f7c843', '#4a3a34', (c, o, a, b) => { const f = Math.sin(o.t * 30) * 0.35; c.translate(0, Math.sin(o.t * 4) * 4); for (const k of [0, 1]) { c.save(); c.translate(-4 + k * 16, -70); c.rotate(-0.5 + k * 0.7 + f); ell(c, 0, -18, 12, 24, 0, 'rgba(225,242,250,.85)', 1); c.restore(); } poly(c, [[-52, -44], [-68, -40], [-52, -34]], b, 0); blob(c, [[-56, -40], [-30, -74], [26, -74], [56, -42], [28, -8], [-30, -8]], a, 1.8); c.save(); c.clip(); for (const x of [-32, -8]) box4(c, x, -80, 13, 80, 0, b, 0); c.restore(); face(c, 28, -48, 5, o, 3); for (const x of [32, 44]) curve(c, [x, -66], [x + 2, -80], [x + 10, -86], b, 3); }],
    robot: [0.75, '#8fb0c9', '#f2bb45', (c, o, a, b) => { const p = o.pose, w = o.moving || p === 'walk', ph = o.walk >= 0 ? o.walk : M.loop(o.t, 0.9); shadow(c, 0, 0, 26, 4); for (const k of [-1, 1]) { const s = w ? Math.sin(ph * TAU + (k > 0 ? Math.PI : 0)) * 6 : 0; line(c, [[k * 10, -26], [k * 10 + s, -7]], shade(a, -0.3), 6); box4(c, k * 10 - 8 + s, -8, 18, 8, 3, shade(a, -0.2), 1.2); const up = p === 'happy' || (p === 'wave' && k > 0); limb(c, [k * 21, -50], [k * 33, up ? -58 : -40], [k * 34, up ? -76 + Math.sin(o.t * 7) * 3 : -26], shade(a, -0.15), 6); dot(c, k * 34, up ? -78 + Math.sin(o.t * 7) * 3 : -23, 5, b, 1); } box4(c, -22, -58, 44, 36, 7, a, 1.6); box4(c, -12, -50, 24, 16, 3, shade(a, -0.35), 1); for (let i = 0; i < 3; i++) { c.globalAlpha = 0.5 + 0.5 * Math.sin(o.t * 3 + i * 2); dot(c, -7 + i * 7, -42, 2.6, [C.red, C.gold, C.green][i]); } c.globalAlpha = 1; box4(c, -24, -92, 48, 32, 9, shade(a, 0.14), 1.6); face(c, -4, -79, 4.6, o, 3.6); line(c, [[0, -92], [0, -101]], shade(a, -0.3), 2.6); dot(c, 0, -103, 4, b, 1); }],
    ghost: [0.85, '#fbfaff', '#cfc8ea', (c, o, a, b) => { c.translate(0, -5 + Math.sin(o.t * 1.6) * 3); c.globalAlpha = 0.94; const pts = [[-32, -20], [-38, -74], [0, -108], [38, -74], [34, -20]]; for (let i = 0; i < 5; i++) pts.push([26 - i * 13, (i % 2 ? -14 : 2) + Math.sin(o.t * 3 + i) * 2]); blob(c, pts, a, 1.8); face(c, -2, -66, 5.5, o, 3.6); dot(c, -12, -54, 5, b); }],
  };
  const HEADS = { fish: [44, -56, 22], whale: [40, -62, 32], octopus: [0, -68, 38], crab: [0, -46, 28], turtle: [78, -62, 20], snail: [57, -58, 13], butterfly: [0, -76, 9], bee: [32, -50, 22], robot: [0, -76, 25], ghost: [0, -72, 34] };   // where a hat goes
  Book.creatures = Object.keys(CREATURES);
  // Book.creature({ kind: 'whale', color, color2, front }) → a character (poses stand, happy, sad, sleep; walk or fly by moving)
  Book.creature = (d = {}) => { const k = CREATURES[d.kind]; if (!k) throw new Error(`no creature "${d.kind}" (there are: ${Book.creatures.join(', ')})`); return { label: d.label, about: d.about, aspect: k[0], poses: ['stand', 'walk', 'happy', 'sad', 'surprised', 'sleep'], draw(c, box, o) { c.save(); c.scale(box.u, box.u); k[3](c, o, d.color || k[1], d.color2 || k[2]); const [hx, hy, r] = HEADS[d.kind], at = { head: { x: hx, y: hy, r }, hand: { x: hx + r, y: hy + r }, back: { x: hx - r, y: hy } }; if (d.hat) { c.save(); c.translate(hx, hy); hat(c, r, d.hat, d.hatColor, o); c.restore(); } if (d.front) d.front(c, o, at); c.restore(); } }; };

  // ================================================================ a whole page in a few lines
  // Book.page('p1', { place: ['snow', { time: 'night', weather: 'snow' }], duration: 8, camera, layers: [
  //   { prop: 'house', x: 0.2, h: 0.5 }, { actor: 'nina', x: 0.5, h: 0.4, pose: 'wave', tap: 'Hello!' },
  //   { group: [ … layers with dx, dy … ], along: [[seconds, x, y], …] } ] })
  const many = (list, time) => (list || []).flatMap((l) => {
    if (l.group) { // layers that travel together: each at its dx, dy from the point the group has reached
      const pts = l.along && l.along.length ? l.along : [[0, l.x == null ? 0.5 : l.x, l.y == null ? 0.5 : l.y]];
      return many(l.group.map((g) => { const dx = (g.dx || 0) * (l.flip ? -1 : 1), dy = g.dy || 0; return Object.assign({}, g, { x: pts[0][1] + dx, y: pts[0][2] + dy, flip: l.flip ? !g.flip : g.flip, z: (g.z || 0) + (l.z || 0), keys: Object.assign({}, g.keys, pts.length > 1 ? { x: pts.map((p) => [p[0], p[1] + dx]), y: pts.map((p) => [p[0], p[2] + dy]) } : {}) }); }), time);
    }
    if (l.weather) return [Book.weather(l.weather, l)];
    const q = l.prop ? Book.prop(l.prop, l, time) : Object.assign({}, l);
    if (typeof q.tap === 'string' && !/^(hop|wiggle|spin|grow)$/.test(q.tap)) q.tap = { do: l.actor ? 'hop' : 'wiggle', say: q.tap };   // tap: 'Hello!' speaks
    if (l.actor) { if (q.y == null) q.y = 0.88; if (q.h == null) q.h = 0.35; if (q.blink == null) q.blink = true; if (q.breathe == null && !q.path) q.breathe = { amp: 0.01 }; }
    return [q];
  });
  Book.page = (id, p) => {
    const pl = p.place ? [].concat(p.place) : null, s = (pl && pl[1]) || {}, layers = (pl ? Book.place(pl[0], s) : []).concat(many(p.layers, s.time)), names = {};
    for (const l of layers) { const n = l.name || l.actor || 'drawing'; names[n] = (names[n] || 0) + 1; l.name = names[n] > 1 ? `${n} ${names[n]}` : n; }   // each its own name, so a tap moves only that one
    Book.scene(id, Object.assign({ duration: 8 }, p, { layers }));
  };
  Book.ready = { places: Object.keys(PLACES), weather: Object.keys(AIR), props: Object.keys(T), animals: Book.kinds, birds: Book.birds, creatures: Book.creatures, hats: Object.keys(HATS), hair: Object.keys(HAIR), poses: POSES };
})();

/* Pictures.*: x is the middle, y where the feet are, h the height, all in the canvas's own pixels.
 *   Pictures.look({ mood, outline, texture, colors … })          as Book.look
 *   Pictures.actor(c, who, x, y, h, { t, pose, flip, walk, blink, alpha })   who = Book.person / animal / bird / creature ({ … })
 *   Pictures.thing(c, 'house', x, y, h, { t, flip, rot, alpha, color, color2, … })
 *   Pictures.place(c, { x, y, w, h }, 'forest', { time, weather, … }, t, { from, to })   from, to: which depths (0 sky … 1 ground)
 *   Pictures.weather(c, box, 'snow', { n, from, seed }, t)                                                             */
(function () {
  const B = window.Book, M = B.M, defs = new Map();
  const box = (w, h) => ({ x: -w / 2, y: -h, w, h, cx: 0, cy: -h / 2, u: h / 100 });
  function put(c, draw, aspect, x, y, h, o) {
    c.save(); c.translate(x, y); if (o.rot) c.rotate((o.rot * Math.PI) / 180); if (o.flip) c.scale(-1, 1); if (o.alpha != null) c.globalAlpha *= o.alpha;
    const t = o.t || 0;
    try { draw(c, box(h * aspect, h), { t, pose: o.pose || 'stand', blink: o.blink == null ? M.blink(t, { seed: 3 }) : o.blink, walk: o.walk == null ? -1 : o.walk, moving: o.walk != null, flip: !!o.flip, tapped: -1, layer: {} }); } finally { c.restore(); }
  }
  const thing = (name, o) => { const k = name + JSON.stringify(o, (n, v) => (n === 't' || n === 'alpha' || n === 'rot' || n === 'flip' ? undefined : v)); if (!defs.has(k)) { if (defs.size > 400) defs.clear(); defs.set(k, B.prop(name, o)); } return defs.get(k); };
  const layers = (name, s) => { const k = '@' + name + JSON.stringify(s); if (!defs.has(k)) defs.set(k, B.place(name, s)); return defs.get(k); };
  const wide = (c, b, draw, t) => { c.save(); c.translate(0, b.y); draw(c, { x: b.x, y: 0, w: b.w, h: b.h, cx: b.x + b.w / 2, cy: b.h / 2, u: b.h / 100 }, { t, cam: 0, pose: 'stand', blink: 0, walk: -1, tapped: -1, layer: {} }); c.restore(); };
  window.Pictures = {
    ready: B.ready, look: B.look, layers,
    aspect: (who) => (typeof who === 'string' ? thing(who, {}).aspect : who.aspect || 1),
    actor: (c, who, x, y, h, o = {}) => put(c, who.draw, who.aspect || 1, x, y, h, o),
    thing: (c, name, x, y, h, o = {}) => { const d = thing(name, o); put(c, d.draw, d.aspect, x, y, h, o); },
    place: (c, b, name, s = {}, t = 0, o = {}) => { c.save(); c.beginPath(); c.rect(b.x, b.y, b.w, b.h); c.clip(); for (const l of layers(name, s)) if (l.depth >= (o.from || 0) && l.depth <= (o.to == null ? 1 : o.to)) wide(c, b, l.draw, t); c.restore(); },
    weather: (c, b, name, s = {}, t = 0) => wide(c, b, B.weather(name, s).draw, t),
  };
})();

