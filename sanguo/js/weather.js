/* The city paintings through the year: each scene (art/m/scene-<city>.jpg) is repainted on a canvas for the season
 * (0 spring, 1 summer, 2 autumn, 3 winter). Leaves and land change colour, the sky changes, snow settles on the tops of
 * things, and petals, rain, falling leaves or snowflakes are drawn over it. Always the same for a city and season. */
const done = new Map(), making = new Map();
const src = (id) => `art/m/scene-${id}.jpg`;

// what an element shows now (nothing yet: the paper behind it, never another season), and the key that fills it in
export function seasonURL(id, k) { const key = `${id}:${k}`; if (!done.has(key)) paint(id, k); return done.get(key) || ''; }

export function paint(id, k) {
  const key = `${id}:${k}`;
  if (!making.has(key)) making.set(key, new Promise((yes) => {
    const show = (url) => { done.set(key, url); for (const n of document.querySelectorAll(`[data-scene="${key}"]`)) { if (n.tagName === 'IMG') n.src = url; else n.style.backgroundImage = `url(${url})`; } yes(url); };
    const img = new Image(); img.onerror = () => show(src(id));
    img.onload = () => { try { const c = repaint(img, id, k); c.toBlob((b) => show(b ? URL.createObjectURL(b) : src(id)), 'image/jpeg', 0.92); } catch (e) { forge.log('weather', e); show(src(id)); } };
    img.src = src(id);
  }));
  return making.get(key);
}

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const mix = (a, b, f) => a + (b - a) * f;
function seeded(text) { let n = [...text].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); return () => { n = (n + 0x6d2b79f5) >>> 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// soft patches, so a hillside turns in clumps and not all at once
function patches(W, H, rnd, cell) {
  const cols = Math.ceil(W / cell) + 2, v = Array.from({ length: cols * (Math.ceil(H / cell) + 2) }, rnd);
  return (x, y) => { const gx = x / cell, gy = y / cell, i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j, a = j * cols + i; return mix(mix(v[a], v[a + 1], fx), mix(v[a + cols], v[a + cols + 1], fx), fy); };
}
function hsl(r, g, b) {
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, d = hi - lo; if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)), h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function rgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const p = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [p[0] + m, p[1] + m, p[2] + m];
}

function repaint(img, id, k) {
  const W = img.naturalWidth, H = img.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, W, H), d = data.data, rnd = seeded(`${id}${k}`), patch = patches(W, H, rnd, 90);
  const lum = new Float32Array(W * H); for (let p = 0; p < W * H; p++) lum[p] = (d[p * 4] * 0.3 + d[p * 4 + 1] * 0.59 + d[p * 4 + 2] * 0.11) / 255;
  const leaves = [];                                   // places in the greenery, for blossom
  for (let y = 0; y < H; y++) {
    const sky = clamp((0.55 - y / H) / 0.25);          // 1 at the top, 0 below the hills
    for (let x = 0; x < W; x++) {
      const p = y * W + x, i = p * 4;
      let r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
      // 北平 is painted under snow: outside winter the white patches on its plain melt into grass
      if (id === 'beiping' && k < 3 && y > H * 0.56 && lum[p] > 0.66) {
        const white = clamp((0.25 - (r - b)) / 0.09) * clamp((lum[p] - 0.66) / 0.1) * clamp((y - H * 0.56) / 40), ground = [[0.8, 0.7, 0.47], [0.73, 0.66, 0.42], [0.84, 0.64, 0.37]][k];
        r = mix(r, ground[0], white); gr = mix(gr, ground[1], white); b = mix(b, ground[2], white);
      }
      let [h, s, l] = hsl(r, gr, b);
      const green = clamp((h - 48) / 14) * clamp((185 - h) / 20) * clamp((s - 0.05) / 0.08) * clamp((l - 0.14) / 0.08) * clamp((0.78 - l) / 0.08);
      const open = clamp((l - 0.55) / 0.15);           // paper, sky, pale ground: not an inked line
      if (green > 0) {
        const n = patch(x, y);
        const to = k === 0 ? rgb(88, clamp(s * 1.6 + 0.08, 0, 0.55), clamp(l * 1.08 + 0.03))
          : k === 1 ? rgb(128, clamp(s * 1.7 + 0.1, 0, 0.5), l * 0.86)
          : k === 2 ? rgb(n < 0.4 ? 16 : n < 0.62 ? 30 : 43, clamp(s * 2 + 0.3, 0, 0.72), clamp(l * 1.02))
          : rgb(210, 0.1, mix(l, 0.93, clamp((l - 0.2) * 1.9) * (0.55 + n * 0.45)));
        r = mix(r, to[0], green); gr = mix(gr, to[1], green); b = mix(b, to[2], green);
        if (k === 0 && green > 0.8 && p % 7 === 0 && x > W * 0.2 && l < 0.6) leaves.push(p);
      }
      const air = open * sky;
      if (k === 0) { r = mix(r, 0.96, air * 0.12); gr = mix(gr, 0.91, air * 0.06); b = mix(b, 0.9, air * 0.1); }
      else if (k === 1) { r = mix(r, 0.52, air * 0.42 * sky); gr = mix(gr, 0.72, air * 0.42 * sky); b = mix(b, 0.8, air * 0.42 * sky); }
      else if (k === 2) {
        const gold = open * (1 - sky) * (1 - green);
        r = mix(r, 0.95, air * 0.32); gr = mix(gr, 0.68, air * 0.32); b = mix(b, 0.45, air * 0.32);
        r = mix(r, r * 1.04, gold); gr = mix(gr, gr * 0.95, gold); b = mix(b, b * 0.78, gold);
      } else {
        const red = clamp((28 - h) / 8) * clamp((s - 0.3) / 0.15), grey = lum[p];                                    // painted timber keeps its red
        const cold = lum[p] < 0.16 ? 0 : 0.34 * (1 - red);
        r = mix(r, grey * 0.95, cold); gr = mix(gr, grey, cold); b = mix(b, clamp(grey * 1.1), cold);
        r = mix(r, 0.55, air * 0.6); gr = mix(gr, 0.62, air * 0.6); b = mix(b, 0.7, air * 0.6);                      // a heavy sky
        const around = x > 6 && x < W - 7 && y > 6 && y < H - 7 ? (lum[p - 6] + lum[p + 6] + lum[p - W * 6] + lum[p + W * 6] + lum[p - W * 3 - 3] + lum[p + W * 3 + 3]) / 6 : lum[p];
        const snow = clamp((around - 0.6) / 0.1) * clamp((l - 0.6) / 0.1) * (1 - sky) * 0.6 * (1 - red);              // open pale ground turns white, not mortar lines
        r = mix(r, 0.92, snow); gr = mix(gr, 0.94, snow); b = mix(b, 0.96, snow);
      }
      d[i] = r * 255; d[i + 1] = gr * 255; d[i + 2] = b * 255;
    }
  }
  if (k === 3) caps(d, lum, W, H, patch);
  g.putImageData(data, 0, 0);
  [spring, summer, autumn, winter][k](g, W, H, rnd, leaves);
  return c;
}

// snow lies just under every upper edge: where something dark begins below something light (roofs, walls, boughs, rocks)
function caps(d, lum, W, H, patch) {
  for (let x = 0; x < W; x++) for (let y = 18; y < H - 14; y++) {
    const p = y * W + x;
    if (lum[p] > 0.34 || lum[p - W] <= 0.34 || lum[p - W * 5] < 0.55 || lum[p - W * 10] < 0.55 || lum[p - W * 17] < 0.5) continue;   // open air or ground above, not brickwork
    const deep = 5 + patch(x, y) * 9;
    for (let n = 1; n < deep; n++) {
      const q = p + n * W; if (lum[q] < 0.14) continue;
      const f = 0.92 * (1 - (n / deep) ** 3), i = q * 4;
      d[i] = mix(d[i], 244, f); d[i + 1] = mix(d[i + 1], 247, f); d[i + 2] = mix(d[i + 2], 250, f);
    }
  }
}

const INK = '#2a1f17';
function blob(g, x, y, rx, ry, turn, fill, line) { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, 7); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 1; g.stroke(); } }
function birds(g, list) {                              // ink strokes: two curved wings each
  g.strokeStyle = INK; g.lineCap = 'round';
  for (const [x, y, w] of list) { g.lineWidth = Math.max(1.6, w / 9); g.beginPath(); g.moveTo(x - w, y - w * 0.25); g.quadraticCurveTo(x - w * 0.4, y - w * 0.55, x, y); g.quadraticCurveTo(x + w * 0.4, y - w * 0.55, x + w, y - w * 0.25); g.stroke(); }
}
function spring(g, W, H, rnd, leaves) {
  for (let n = Math.min(620, leaves.length); n > 0; n--) {   // blossom in clusters
    const p = leaves[Math.floor(rnd() * leaves.length)], x = p % W, y = Math.floor(p / W), pink = rnd() < 0.7 ? '#f2a9b4' : '#fbe0e2';
    for (let j = 0; j < 3; j++) blob(g, x + (rnd() - 0.5) * 12, y + (rnd() - 0.5) * 10, 3.6, 3.2, rnd() * 3, pink, '#a8485888');
  }
  for (let n = 0; n < 130; n++) blob(g, rnd() * W, rnd() * H, 6.5, 3.6, rnd() * 3, '#f4b2bd', '#9c3f5299');
  birds(g, [[W * 0.45, H * 0.34, 17], [W * 0.5, H * 0.29, 13], [W * 0.4, H * 0.27, 11]]);
}
function summer(g, W, H, rnd) {                        // a passing shower
  g.lineCap = 'round'; g.lineWidth = 1.2;
  for (let n = 0; n < 520; n++) { const x = rnd() * W * 1.15, y = rnd() * H, len = 22 + rnd() * 34; g.strokeStyle = rnd() < 0.5 ? '#3d586655' : '#ffffff88'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - len * 0.28, y + len); g.stroke(); }
}
function autumn(g, W, H, rnd) {
  const colours = ['#c4461f', '#d9861f', '#e0ad2e', '#a8321c'];
  for (let n = 0; n < 120; n++) {
    const x = rnd() * W, y = H * (0.15 + rnd() * 0.85), turn = rnd() * 6.3;
    blob(g, x, y, 9, 4.2, turn, colours[Math.floor(rnd() * 4)], '#4a2414cc');
    g.strokeStyle = '#4a2414cc'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - Math.cos(turn) * 13, y - Math.sin(turn) * 13); g.lineTo(x + Math.cos(turn) * 7, y + Math.sin(turn) * 7); g.stroke();
  }
  birds(g, Array.from({ length: 9 }, (_, n) => { const i = n - 4; return [W * 0.45 + i * 30, H * 0.27 + Math.abs(i) * 14, 13]; }));   // wild geese going south
}
function winter(g, W, H, rnd) {
  for (let n = 0; n < 900; n++) { const r = 1.4 + rnd() ** 3 * 4.6; blob(g, rnd() * W, rnd() * H, r, r, 0, '#fffffff0', r > 3 ? '#5b6b7c66' : null); }
}
