/* Motion, a Studio Kit piece (ideas/storybook.md, order step 1): animation as a pure function of time. The same t always
 * gives the same value, so a picture can be drawn for any moment, rendered frame by frame, sought, or played live, and
 * nothing drifts. No timers, no requestAnimationFrame, no Math.random: the caller passes t (seconds).
 *
 * One copy for every user: Studio's Video runtime is built from this file (video.go videoRuntimeJS: this file, then
 * videoruntime/runtime.js, which hands these helpers out as V.*), and the Kit's storybook pieces (cutout.js, pages.js)
 * use it. A plain script that sets globalThis.Motion, so it works both ways:
 *
 *   <script src="/kit/1/motion.js"></script>            or      import './motion.js';  const M = globalThis.Motion;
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
