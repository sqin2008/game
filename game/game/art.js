/* The pictures, painted in code once when a level starts. G.paint(scene, key, w, h, draw) makes a texture named key;
 * draw gets a normal 2D canvas. To use a picture file instead, load it in Play.preload under the same key
 * (this.load.image('lumi', 'game/art/lumi.png')): a key that is there already is not painted again. */
window.paintArt = function (scene) {
  const p = (key, w, h, draw) => G.paint(scene, key, w, h, draw);
  const round = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const dot = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const T = 48;
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---- the sky and the wood behind, each as wide as the screen and tiling sideways
  p('sky', 960, 528, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a0f2c'); g.addColorStop(0.55, '#1d2b5c'); g.addColorStop(1, '#3d4f86');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 110; i++) dot(c, rnd() * w, rnd() * h * 0.65, rnd() * 1.3 + 0.3, `rgba(255,255,255,${0.25 + rnd() * 0.6})`);
    const m = c.createRadialGradient(760, 105, 20, 760, 105, 170); m.addColorStop(0, 'rgba(255,244,214,.45)'); m.addColorStop(1, 'rgba(255,244,214,0)');
    c.fillStyle = m; c.fillRect(560, 0, 400, 300);
    dot(c, 760, 105, 38, '#fff3d0'); dot(c, 748, 96, 7, '#f0e0b4'); dot(c, 772, 118, 5, '#f0e0b4');
  });
  const hills = (key, base, amp, col, trees) => p(key, 960, 528, (c, w, h) => {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
    const y = (x) => base + Math.sin((x / w) * Math.PI * 2) * amp + Math.sin((x / w) * Math.PI * 6 + 1) * amp * 0.35;
    for (let x = 0; x <= w; x += 8) c.lineTo(x, y(x));
    c.lineTo(w, h); c.fill();
    for (let i = 0; i < trees; i++) {                       // firs; kept off the edges so the picture tiles
      const x = 40 + ((w - 80) * (i + rnd() * 0.7)) / trees, s = 46 + rnd() * 62, top = y(x) - s;
      for (let k = 0; k < 3; k++) { const yy = top + (s * k) / 3.6, ww = s * (0.16 + k * 0.09); c.beginPath(); c.moveTo(x, yy); c.lineTo(x + ww, yy + s * 0.45); c.lineTo(x - ww, yy + s * 0.45); c.fill(); }
      c.fillRect(x - 2, y(x) - s * 0.15, 4, s * 0.3);
    }
  });
  hills('far', 345, 26, '#22336a', 15); hills('near', 410, 20, '#172553', 11);

  // ---- the ground: 0 nothing, 1-3 top (left end, middle, right end), 4 a single column, 5 earth, 6 branch
  p('tiles', T * 7, T, (c) => {
    const earth = (i) => { c.fillStyle = '#2b2440'; c.fillRect(i * T, 0, T, T); for (let k = 0; k < 6; k++) dot(c, i * T + 6 + rnd() * 36, 8 + rnd() * 34, 1.5 + rnd() * 2.5, k % 2 ? '#372e52' : '#221c35'); };
    for (let i = 1; i <= 5; i++) earth(i);
    for (let i = 1; i <= 4; i++) {
      const x = i * T, l = i === 1 || i === 4 ? 10 : 0, r = i === 3 || i === 4 ? 10 : 0;
      if (l) c.clearRect(x, 0, 10, 10); if (r) c.clearRect(x + T - 10, 0, 10, 10);
      c.fillStyle = '#2f8f6b'; c.beginPath(); c.roundRect(x, 0, T, 17, [l, r, 0, 0]); c.fill();
      c.fillStyle = '#7be0a0'; c.beginPath(); c.roundRect(x, 0, T, 6, [l, r, 0, 0]); c.fill();
      c.fillStyle = '#2f8f6b'; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + 5 + k * 9.5, 16, 5, 0, Math.PI); c.fill(); }
    }
    round(c, 6 * T, 2, T, 14, 4, '#7a5236'); round(c, 6 * T, 2, T, 5, 3, '#b98254');
  });

  // ---- Lumi, a little lantern spirit
  const lumi = (key, foot, eyes) => p(key, 44, 50, (c) => {
    dot(c, 15, 46 - foot, 4.5, '#5a3218'); dot(c, 29, 46 - (foot ? 4 - foot : 0), 4.5, '#5a3218');
    const g = c.createLinearGradient(0, 6, 0, 46); g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#f59a3c');
    c.fillStyle = g; c.beginPath(); c.moveTo(22, 2); c.bezierCurveTo(30, 12, 41, 16, 41, 30); c.bezierCurveTo(41, 42, 32, 46, 22, 46); c.bezierCurveTo(12, 46, 3, 42, 3, 30); c.bezierCurveTo(3, 16, 14, 12, 22, 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(14, 23, 4, 7, 0.5, 0, 7); c.fill();
    if (eyes) { dot(c, 22, 28, 3.6, '#2a1608'); dot(c, 33, 28, 3.6, '#2a1608'); dot(c, 23.2, 26.8, 1.2, '#fff'); dot(c, 34.2, 26.8, 1.2, '#fff'); }
    else { c.strokeStyle = '#2a1608'; c.lineWidth = 2.4; for (const x of [22, 33]) { c.beginPath(); c.moveTo(x - 3, 28); c.lineTo(x + 3, 28); c.stroke(); } }
    c.strokeStyle = '#2a1608'; c.lineWidth = 2; c.beginPath(); c.arc(27.5, 33, 3.4, 0.2, Math.PI - 0.2); c.stroke();
    dot(c, 17, 34, 2.6, 'rgba(226,92,60,.45)'); dot(c, 37.4, 34, 2.4, 'rgba(226,92,60,.45)');
  });
  lumi('lumi', 0, true); lumi('lumi2', 4, true); lumi('lumiblink', 0, false);

  // ---- what lives in the wood
  p('glow', 160, 160, (c) => { const g = c.createRadialGradient(80, 80, 4, 80, 80, 80); g.addColorStop(0, 'rgba(255,214,120,.75)'); g.addColorStop(0.4, 'rgba(255,190,90,.22)'); g.addColorStop(1, 'rgba(255,180,80,0)'); c.fillStyle = g; c.fillRect(0, 0, 160, 160); });
  p('firefly', 24, 24, (c) => { c.fillStyle = 'rgba(255,255,255,.65)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(12 + s * 5, 7, 5, 3.2, s * 0.6, 0, 7); c.fill(); } dot(c, 12, 13, 6.5, '#ffe45c'); dot(c, 12, 14, 3.5, '#fffbd6'); });
  p('spark', 10, 10, (c) => dot(c, 5, 5, 4, '#ffe9a0'));
  p('beetle', 46, 32, (c) => {
    for (const x of [10, 22, 34]) round(c, x, 25, 4, 7, 2, '#1a1022');
    c.fillStyle = '#c2375a'; c.beginPath(); c.ellipse(21, 27, 20, 23, 0, Math.PI, 0); c.fill();
    c.strokeStyle = '#7d1d3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(21, 4); c.lineTo(21, 26); c.stroke();
    dot(c, 12, 15, 3, '#7d1d3a'); dot(c, 29, 17, 3, '#7d1d3a'); dot(c, 38, 21, 7, '#33203f'); dot(c, 40, 19.5, 2.6, '#fff'); dot(c, 41, 19.5, 1.3, '#111');
  });
  p('thorns', 48, 30, (c) => { for (const [x, h] of [[8, 20], [19, 28], [30, 23], [40, 18]]) { c.fillStyle = '#8b5fd0'; c.beginPath(); c.moveTo(x - 7, 30); c.lineTo(x, 30 - h); c.lineTo(x + 7, 30); c.fill(); c.fillStyle = '#c7a5f5'; c.beginPath(); c.moveTo(x - 2, 30 - h * 0.6); c.lineTo(x, 30 - h); c.lineTo(x + 2, 30 - h * 0.6); c.fill(); } });
  p('spring', 48, 34, (c) => { round(c, 17, 14, 14, 20, 5, '#f1dfc8'); c.fillStyle = '#ef6a6a'; c.beginPath(); c.ellipse(24, 17, 23, 16, 0, Math.PI, 0); c.fill(); round(c, 1, 14, 46, 6, 3, '#ef6a6a'); dot(c, 14, 9, 3.4, '#ffe3e3'); dot(c, 27, 6, 3, '#ffe3e3'); dot(c, 37, 11, 2.8, '#ffe3e3'); });
  p('leaf', 112, 22, (c) => { c.fillStyle = '#49b36b'; c.beginPath(); c.moveTo(0, 8); c.quadraticCurveTo(56, -8, 112, 8); c.quadraticCurveTo(56, 34, 0, 8); c.fill(); c.strokeStyle = '#a8ecb6'; c.lineWidth = 2; c.beginPath(); c.moveTo(6, 8); c.quadraticCurveTo(56, 5, 106, 8); c.stroke(); });
  p('gate', 84, 116, (c) => {
    c.fillStyle = '#ffd98a'; c.beginPath(); c.moveTo(16, 116); c.lineTo(16, 42); c.arc(42, 42, 26, Math.PI, 0); c.lineTo(68, 116); c.fill();
    const g = c.createLinearGradient(0, 20, 0, 116); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,190,90,.2)'); c.fillStyle = g; c.fill();
    c.strokeStyle = '#8d8aa8'; c.lineWidth = 13; c.beginPath(); c.moveTo(10, 116); c.lineTo(10, 42); c.arc(42, 42, 32, Math.PI, 0); c.lineTo(74, 116); c.stroke();
    c.strokeStyle = '#6a678a'; c.lineWidth = 2; for (let a = 0; a <= 6; a++) { const t = Math.PI + (a * Math.PI) / 6; c.beginPath(); c.moveTo(42 + Math.cos(t) * 26, 42 + Math.sin(t) * 26); c.lineTo(42 + Math.cos(t) * 38, 42 + Math.sin(t) * 38); c.stroke(); }
  });
  p('heart', 26, 24, (c) => { c.fillStyle = '#ff6b7d'; c.beginPath(); c.moveTo(13, 22); c.bezierCurveTo(-6, 9, 4, -3, 13, 6); c.bezierCurveTo(22, -3, 32, 9, 13, 22); c.fill(); });
};
