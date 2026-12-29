/* The pictures, painted in code once when a level starts. G.paint(scene, key, w, h, draw) makes a texture named key;
 * draw gets a normal 2D canvas. Everything on the grid is painted for a 128-pixel square and scaled to fit the garden. */
window.TIE = { a: '#ffd23e', b: '#ff7ab8', c: '#a98bff' };         // the ribbons; each has its own shape too
window.paintArt = function (scene) {
  const p = (key, w, h, draw) => G.paint(scene, key, w, h, draw);
  const dot = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const round = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const S = 128, H = 64;

  // ---- the garden: a mown lawn between two hedges
  p('lawn', 1280, 800, (c, w, h) => {
    for (let i = 0; i < 17; i++) { c.fillStyle = i % 2 ? '#86c365' : '#7ab959'; c.beginPath(); c.moveTo(i * 90 - 160, 0); c.lineTo(i * 90 - 70, 0); c.lineTo(i * 90 + 90, h); c.lineTo(i * 90, h); c.fill(); }
    for (let i = 0; i < 900; i++) { const x = rnd() * w, y = rnd() * h; c.strokeStyle = i % 3 ? 'rgba(54,112,44,.28)' : 'rgba(220,245,170,.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd() * 6 - 3, y - 5 - rnd() * 5); c.stroke(); }
    for (let i = 0; i < 90; i++) {                        // daisies in the grass, near the sides
      const x = i % 2 ? rnd() * 190 : w - rnd() * 190, y = 90 + rnd() * (h - 180), r = 2.6 + rnd() * 1.6;
      for (let k = 0; k < 6; k++) dot(c, x + Math.cos(k * 1.047) * r * 1.3, y + Math.sin(k * 1.047) * r * 1.3, r * 0.8, i % 5 ? '#fffdf4' : '#ffc9dd'); dot(c, x, y, r * 0.8, '#ffcf3d');
    }
    const g = c.createRadialGradient(250, 60, 60, 250, 60, 900); g.addColorStop(0, 'rgba(255,246,190,.42)'); g.addColorStop(1, 'rgba(255,246,190,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const hedge = (y0, y1, edge) => {
      c.fillStyle = 'rgba(30,70,30,.28)'; c.fillRect(0, edge > 0 ? y1 : y0 - 9, w, 9);
      round(c, -10, y0, w + 20, y1 - y0, 0, '#2c6b3a');
      for (let i = 0; i < 520; i++) { const x = rnd() * w, y = y0 + rnd() * (y1 - y0); dot(c, x, y, 5 + rnd() * 8, ['#2c6b3a', '#34783f', '#286335', '#3c8547'][i % 4]); }
      for (let x = 0; x < w + 20; x += 17) dot(c, x, edge > 0 ? y1 : y0, 10 + rnd() * 5, x % 2 ? '#34783f' : '#3c8547');
    };
    hedge(0, 70, 1); hedge(h - 62, h, -1);
  });

  // ---- squares. Slabs do not turn; the pipe on them does
  const slab = (key, top, side, line) => p(key, S, S, (c) => {
    round(c, 4, 6, 120, 120, 16, side); round(c, 4, 3, 120, 118, 16, top);
    c.strokeStyle = line; c.lineWidth = 2; c.beginPath(); c.roundRect(7, 6, 114, 112, 13); c.stroke();
    for (let i = 0; i < 26; i++) dot(c, 14 + rnd() * 100, 12 + rnd() * 98, 0.8 + rnd() * 1.8, i % 2 ? 'rgba(120,100,70,.18)' : 'rgba(255,255,255,.5)');
  });
  slab('slab', '#f0e6cc', '#bba97f', 'rgba(255,255,255,.75)');
  p('slabbolt', S, S, (c) => {
    round(c, 4, 6, 120, 120, 10, '#5d6a75'); round(c, 4, 3, 120, 118, 10, '#9fadb8'); round(c, 14, 13, 100, 98, 8, '#b7c3cc');
    for (const x of [20, 108]) for (const y of [19, 105]) { dot(c, x, y + 1.5, 10, '#55616c'); dot(c, x, y, 9, '#e6edf2'); c.strokeStyle = '#55616c'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 5, y - 3); c.lineTo(x + 5, y + 3); c.stroke(); }
  });
  for (const k in TIE) p('tie' + k, S, S, (c) => {
    c.strokeStyle = '#6b4a1f'; c.lineWidth = 9; c.beginPath(); c.roundRect(10, 9, 108, 106, 12); c.stroke();
    c.strokeStyle = TIE[k]; c.lineWidth = 6; c.stroke();
    for (const x of [22, 106]) for (const y of [21, 103]) {
      const shape = (r) => { c.beginPath(); if (k === 'a') c.arc(x, y, r, 0, 7); else if (k === 'b') { c.moveTo(x, y - r * 1.25); c.lineTo(x + r * 1.25, y); c.lineTo(x, y + r * 1.25); c.lineTo(x - r * 1.25, y); } else { c.moveTo(x, y - r * 1.15); c.lineTo(x + r * 1.15, y + r * 0.9); c.lineTo(x - r * 1.15, y + r * 0.9); } c.closePath(); c.fill(); };
      c.fillStyle = '#6b4a1f'; shape(14); c.fillStyle = TIE[k]; shape(10);
    }
  });
  p('earth', S, S, (c) => { for (let i = 0; i < 14; i++) dot(c, 12 + rnd() * 104, 12 + rnd() * 104, 2 + rnd() * 3, i % 2 ? '#6b4a30' : '#8f6a48'); for (let i = 0; i < 3; i++) { const x = 30 + rnd() * 70, y = 35 + rnd() * 60; c.fillStyle = '#7fbd5a'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * 6, y, 7, 3.4, s * -0.6, 0, 7); c.fill(); } } });
  p('pond', S, S, (c) => {
    round(c, 2, 2, 124, 124, 40, '#cfc3a4'); for (let i = 0; i < 16; i++) { const a = i * 0.3927; dot(c, H + Math.cos(a) * 53, H + Math.sin(a) * 53, 11 + (i % 3) * 1.5, ['#d9cfb6', '#b9ad8e', '#c9bea2'][i % 3]); }
    dot(c, H, H, 46, '#2f86ad'); dot(c, H - 3, H - 5, 40, '#4aa7cc');
    for (const [x, y, r, a] of [[50, 74, 15, 0.5], [82, 56, 12, 2.4], [76, 86, 9, 4]]) { c.fillStyle = '#3f8f4c'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, a, a + 5.6); c.fill(); }
    for (let k = 0; k < 6; k++) dot(c, 50 + Math.cos(k * 1.047) * 5, 72 + Math.sin(k * 1.047) * 5, 4, '#ffd9ea'); dot(c, 50, 72, 3, '#ffd23e');
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2.5; c.beginPath(); c.arc(60, 52, 24, 3.5, 4.6); c.stroke();
  });
  const bed = (key, col, rim, spots) => p(key, S, S, (c) => { dot(c, H, H + 2, 59, rim); dot(c, H, H, 57, '#c98a5a'); dot(c, H, H, 50, col); for (let i = 0; i < 22; i++) { const a = rnd() * 6.3, r = rnd() * 44; dot(c, H + Math.cos(a) * r, H + Math.sin(a) * r, 1.5 + rnd() * 2.6, spots[i % 2]); } });
  bed('dry', '#b08a62', '#8a5633', ['#c5a27c', '#977150']); bed('wet', '#5b3b26', '#8a5633', ['#6f4a31', '#472c1b']);

  // ---- the pipes: copper, with an open channel the water is seen in. Lit evenly, because they turn
  const lay = (shape) => (c) => { c.beginPath(); if (shape === 'bend') c.arc(S, S, H, Math.PI, 1.5 * Math.PI); else { c.moveTo(0, H); c.lineTo(S, H); if (shape === 'tee') { c.moveTo(H, H); c.lineTo(H, S); } } c.stroke(); };
  for (const [shape, ends] of [['line', [0, 2]], ['bend', [0, 1]], ['tee', [0, 1, 2]]]) p('pipe_' + shape, S, S, (c) => {
    const path = lay(shape), stroke = (w, col) => { c.strokeStyle = col; c.lineWidth = w; path(c); };
    stroke(52, '#7a3f1d'); stroke(46, '#d9864a'); stroke(38, '#f0aa6d'); stroke(33, '#a85a2c'); stroke(28, '#4b3630');
    for (const d of ends) { c.save(); c.translate(H, H); c.rotate((d * Math.PI) / 2); round(c, 50, -32, 14, 64, 4, '#7a3f1d'); round(c, 52, -29, 12, 58, 3, '#e79a5c'); c.fillStyle = '#4b3630'; c.fillRect(50, -14, 14, 28); c.restore(); }
  });
  p('tap', S, S, (c) => {                                 // pointing right
    round(c, 60, -32 + H, 64, 64, 6, '#6c5312'); round(c, 60, -28 + H, 68, 56, 4, '#e9c04a'); c.fillStyle = '#4b3630'; c.fillRect(64, H - 14, 64, 28);
    dot(c, 56, H + 2, 50, '#6c5312'); dot(c, 56, H, 47, '#e9c04a'); dot(c, 56, H, 39, '#f7da7d');
    c.lineCap = 'round'; for (const [w, col] of [[20, '#8c1f22'], [14, '#e8484c']]) { c.strokeStyle = col; c.lineWidth = w; for (const a of [0.785, 2.356]) { c.beginPath(); c.moveTo(56 - Math.cos(a) * 30, H - Math.sin(a) * 30); c.lineTo(56 + Math.cos(a) * 30, H + Math.sin(a) * 30); c.stroke(); } }
    dot(c, 56, H, 14, '#8c1f22');
  });

  p('tapdrop', 32, 32, (c) => { dot(c, 16, 16, 11.5, '#fff'); c.fillStyle = '#2f9fe6'; c.beginPath(); c.moveTo(16, 6); c.quadraticCurveTo(25, 23, 16, 23); c.quadraticCurveTo(7, 23, 16, 6); c.fill(); });   // on the handle, always upright

  // ---- flowers seen from above: a closed bud, and five kinds in bloom
  const leaves = (c, n, r, col, vein) => { for (let k = 0; k < n; k++) { c.save(); c.translate(H, H); c.rotate((k * 2 * Math.PI) / n + 0.4); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r * 0.5, -r * 0.42, r, 0); c.quadraticCurveTo(r * 0.5, r * 0.42, 0, 0); c.fill(); c.strokeStyle = vein; c.lineWidth = 2; c.beginPath(); c.moveTo(6, 0); c.lineTo(r - 7, 0); c.stroke(); c.restore(); } };
  p('bud', S, S, (c) => { leaves(c, 4, 36, '#8a9a55', '#6f7e41'); dot(c, H, H, 15, '#6f7e41'); dot(c, H, H - 1, 12.5, '#a9b56c'); for (let k = 0; k < 3; k++) { c.strokeStyle = '#d8c9a0'; c.lineWidth = 3; c.beginPath(); c.arc(H, H, 5, k * 2.1, k * 2.1 + 1.2); c.stroke(); } });
  const petals = (c, n, r, w, col, off = 0) => { for (let k = 0; k < n; k++) { c.save(); c.translate(H, H); c.rotate((k * 2 * Math.PI) / n + off); c.fillStyle = col; c.beginPath(); c.ellipse(r * 0.56, 0, r * 0.46, w, 0, 0, 7); c.fill(); c.restore(); } };
  const bloom = (i, draw) => p('bloom' + i, S, S, (c) => { leaves(c, 5, 58, '#3f9a4a', '#2c7438'); draw(c); });
  bloom(0, (c) => { petals(c, 12, 52, 8.5, '#c9d6ea'); petals(c, 12, 50, 7, '#ffffff'); dot(c, H, H, 15, '#e29a1c'); dot(c, H, H - 1, 12, '#ffd23e'); });                                        // daisy
  bloom(1, (c) => { petals(c, 6, 52, 19, '#c22d4b'); petals(c, 6, 47, 15, '#f2516c'); petals(c, 5, 26, 9, '#ff8ea0', 0.5); dot(c, H, H, 8, '#ffd23e'); });                                         // red
  bloom(2, (c) => { petals(c, 14, 54, 8.5, '#e08a00', 0.2); petals(c, 14, 48, 7.5, '#ffc21f'); dot(c, H, H, 19, '#5a3218'); for (let k = 0; k < 9; k++) dot(c, H + Math.cos(k * 0.7) * 12, H + Math.sin(k * 0.7) * 12, 1.8, '#a5662f'); });   // sunflower
  bloom(3, (c) => { petals(c, 5, 54, 21, '#6d47c9'); petals(c, 5, 48, 16, '#9a78f0'); petals(c, 5, 27, 6, '#e6dbff'); dot(c, H, H, 8, '#ffe27a'); });                                             // violet
  bloom(4, (c) => { petals(c, 8, 53, 15, '#e0599a'); petals(c, 8, 44, 13, '#ff8fc4', 0.39); petals(c, 7, 30, 10, '#ffc0de'); dot(c, H, H, 9, '#fff0f7'); });                                    // pink
  for (const [k, col] of [['0', '#ffffff'], ['1', '#f2516c'], ['2', '#ffc21f'], ['3', '#9a78f0'], ['4', '#ff8fc4']]) p('petal' + k, 14, 10, (c) => { c.fillStyle = col; c.beginPath(); c.ellipse(7, 5, 6.5, 4, 0, 0, 7); c.fill(); });

  // ---- small things
  p('drop', 12, 12, (c) => { dot(c, 6, 6, 5, '#2f9fe6'); dot(c, 5, 4.5, 2, '#d5f1ff'); });
  p('ring', S + 24, S + 24, (c) => { c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 6; c.beginPath(); c.roundRect(12, 12, S, S - 2, 20); c.stroke(); });
  for (const [i, a, b] of [[0, '#ff9d3c', '#ffe08a'], [1, '#6fb7ff', '#d9efff'], [2, '#fff6d8', '#ffd1e4']]) p('fly' + i, 44, 36, (c) => {
    for (const s of [-1, 1]) { c.fillStyle = a; c.beginPath(); c.ellipse(22 + s * 10, 12, 10, 10, 0, 0, 7); c.ellipse(22 + s * 8, 25, 7, 8, 0, 0, 7); c.fill(); dot(c, 22 + s * 11, 12, 4.5, b); }
    round(c, 20, 6, 4, 25, 2, '#3a2a22');
  });
  p('ladybird', 44, 44, (c) => { dot(c, 22, 11, 8, '#2a2230'); dot(c, 18.5, 7.5, 2, '#fff'); dot(c, 25.5, 7.5, 2, '#fff'); dot(c, 22, 25, 16, '#8c1f22'); dot(c, 22, 24, 14.5, '#e8484c'); c.strokeStyle = '#2a2230'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(22, 10); c.lineTo(22, 39); c.stroke(); for (const [x, y] of [[14, 20], [30, 20], [15, 31], [29, 31]]) dot(c, x, y, 3.2, '#2a2230'); });
  const button = (key, w, a, b) => p(key, w, 50, (c) => { round(c, 1, 3, w - 2, 46, 23, 'rgba(15,45,22,.75)'); round(c, 1, 1, w - 2, 44, 22, b); round(c, 3, 3, w - 6, 38, 19, a); });
  button('btn', 132, '#fff8e6', '#d8c79c'); button('btnnext', 270, '#ffd23e', '#c98a12');
};
