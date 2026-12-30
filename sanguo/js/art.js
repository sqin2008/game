/* Portraits (woodblock pictures, with a drawn fallback from lib/pictures.js), battle figures and the city gate. */
import { LORDS, OFFICERS } from './data.js';

Pictures.look({ outline: 1.1, mood: 'earthy' });
const LOOKS = {
  liubei: { top: '#2f7d46', beard: 'short', wear: 'guan' }, guanyu: { skin: '#c4553c', beard: 'long', top: '#1f6f4a', wear: 'jin', wearColor: '#1f6f4a' }, zhangfei: { skin: '#a8714f', beard: 'short', top: '#33283d', build: 'round' },
  zhaoyun: { top: '#e9edf2', trim: '#7f9db8', wear: 'helm', wearColor: '#c9d4de' }, caocao: { top: '#27407d', beard: 'long', wear: 'guan' }, sunquan: { top: '#a02c25', beard: 'short', beardColor: '#6b2f4a', wear: 'guan' },
  zhugeliang: { top: '#f1ede0', trim: '#5f7f8f', moustache: true, wear: 'jin', wearColor: '#3f5f6e' }, zhouyu: { top: '#c23b46', trim: '#e8c35a', hairStyle: 'ponytail', beard: null }, yuanshao: { beard: 'short', wear: 'guan', top: '#a87410' },
  huangzhong: { age: 'elder', beard: 'long' }, yanyan: { age: 'elder', beard: 'long' }, huanggai: { age: 'elder', beard: 'short' }, zhangzhao: { age: 'elder', beard: 'long' }, liubiao: { age: 'elder', beard: 'long', wear: 'guan' }, mateng: { beard: 'long', wear: 'guan' },
  liuzhang: { build: 'round', beard: 'short', wear: 'guan' }, machao: { top: '#e4e2dc', trim: '#c08a3a', wear: 'helm', wearColor: '#d9d3c4', beard: null }, huangyueying: { hairStyle: 'long', hair: '#7a4a22', top: '#d08a3c', beard: null, moustache: false, clothes: 'dress' },
  simayi: { top: '#4b3a6b', beard: 'long' }, pangtong: { top: '#6a5a3a', beard: 'short', skin: '#c98f68' }, xiahoudun: { top: '#27407d', beard: 'short', patch: true }, ganning: { top: '#8f3f22', hairStyle: 'ponytail', scarf: '#e0b040' }, xuchu: { build: 'round', beard: 'short' }, luxun: { hairStyle: 'ponytail', beard: null },
};
const WEAR = {   // Han headwear, on a head of radius r at (x, y)
  guan: (c, { x, y, r }) => { c.save(); c.translate(x - r * 0.1, y); c.scale(r, r); c.lineWidth = 0.07; c.fillStyle = '#1c1410'; c.beginPath(); c.ellipse(0, -1.32, 0.36, 0.4, 0, 0, 7); c.fill(); shape(c, [[-0.5, -1.02], [-0.44, -1.5], [-0.2, -1.4], [0, -1.86], [0.2, -1.4], [0.44, -1.5], [0.5, -1.02]], '#e2ac34'); c.strokeStyle = '#b57f17'; c.lineWidth = 0.1; c.beginPath(); c.moveTo(-0.85, -1.22); c.lineTo(0.85, -1.22); c.stroke(); c.fillStyle = '#c2281f'; c.beginPath(); c.arc(0, -1.3, 0.13, 0, 7); c.fill(); c.restore(); },
  jin: (c, { x, y, r }, col = '#2b2a31') => { c.save(); c.translate(x, y); c.scale(r, r); shape(c, [[-1.08, -0.3], [-1.02, -1.35], [-0.5, -1.72], [0.55, -1.6], [0.98, -0.42], [0.2, -0.62]], col); shape(c, [[-1.08, -0.24], [-1.06, -0.52], [0.2, -0.84], [1, -0.66], [1, -0.38], [0.2, -0.58]], '#cfa64a'); c.restore(); },
  helm: (c, { x, y, r }, col = '#8f959f') => { c.save(); c.translate(x, y); c.scale(r, r); shape(c, [[-1.05, -0.4], [-1.32, 0.7], [-0.72, 0.75], [-0.62, -0.3]], '#7d3328'); c.beginPath(); c.arc(-0.02, -0.36, 1.08, Math.PI, 0); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = '#2a1c14'; c.lineWidth = 0.08; c.stroke(); shape(c, [[-1.14, -0.28], [-1.14, -0.52], [1.12, -0.52], [1.12, -0.28]], '#cfa64a'); shape(c, [[-0.1, -1.4], [0, -1.8], [0.1, -1.4]], '#cfa64a'); shape(c, [[0, -1.75], [-0.5, -2.05], [-1.1, -1.7], [-0.6, -1.72], [-0.75, -1.4]], '#c2281f'); c.restore(); },
};
function shape(c, p, f) { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = f; c.fill(); c.strokeStyle = '#2a1c14'; c.lineWidth = 0.07; c.lineJoin = 'round'; c.stroke(); }
const hash = (t) => [...t].reduce((n, c) => (n * 33 + c.charCodeAt(0)) >>> 0, 5);
const people = new Map(), cache = new Map();
function person(id, lord) {
  const key = id + lord; if (people.has(key)) return people.get(key);
  const o = OFFICERS[id], h = hash(id || 'guard'), wise = o && o.int > o.war, base = lord ? LORDS[lord].color : '#7a7468';
  const d = { age: 'adult', shoes: '#2d221c', skin: ['#f0c8a0', '#e2b086', '#cf9a70', '#ebbd94'][h % 4], hair: ['#120e0c', '#1b1411', '#241a15'][(h >>> 3) % 3], hairStyle: 'bun', clothes: wise ? 'robe' : 'coat', top: base, bottom: '#3d342c', belt: wise ? '#d8c08a' : true, cape: wise ? undefined : base,
    beard: [null, 'short', 'long', 'short'][(h >>> 5) % 4], moustache: (h >>> 7) % 3 === 0, wear: wise ? (h % 3 ? 'jin' : null) : h % 4 ? 'helm' : null, ...(LOOKS[id] || {}) };
  if (d.wear) { d.hairStyle = d.hairStyle === 'bun' ? 'short' : d.hairStyle; d.front = (c, _, at) => WEAR[d.wear](c, at.head, d.wearColor); }
  const p = Book.person(d); people.set(key, p); return p;
}
function paint(key, w, h, draw) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const url = c.toDataURL(); cache.set(key, url); return url;
}
// Portraits in the style of the novel's old illustrated editions (绣像): one hand-tinted woodblock picture per officer
// in art/p/<id>.jpg. An officer without one (none now) gets the drawn figure below.
const PAINTED = new Set(Object.keys(OFFICERS));
export function portrait(id, lord = OFFICERS[id].lord) {
  if (PAINTED.has(id)) return `art/p/${id}.jpg`;
  return paint(`p-${id}-${lord}`, 360, 360, (c) => { c.scale(2.5, 2.5);
    const g = c.createLinearGradient(0, 0, 0, 144); g.addColorStop(0, '#f3e6c6'); g.addColorStop(1, '#cdb789'); c.fillStyle = g; c.fillRect(0, 0, 144, 144);
    const h = 268; Pictures.actor(c, person(id, lord), 68, h * 1.03, h, { t: 0.2, blink: 0 });
    if (LOOKS[id]?.patch) { c.fillStyle = '#1d1714'; c.beginPath(); c.arc(98, 76, 9, 0, 7); c.fill(); c.strokeStyle = '#1d1714'; c.lineWidth = 3; c.beginPath(); c.moveTo(45, 50); c.lineTo(112, 88); c.stroke(); }
  });
}
export const face = (id, size = 40, lord) => `<img class="face" data-o="${id}" src="${portrait(id, lord)}" width="${size}" height="${size}" alt="">`;

// Battle figures: one hand-tinted woodblock soldier per kind of unit (art/u/<type>.png, facing right); the battle
// view flips the defenders and adds each lord's banner, so both sides read apart.
export const soldier = (type) => `art/u/${type}.png`;
// ---- a Han city gate, for the map and the city screen
// the painted gate (art/m/city.png, the map's own) with the lord's banner beside it
export const tower = (color, flag) => `<g class="tower"><image href="art/m/city.png" x="-26" y="-14" width="44" height="25"/><g transform="translate(15 11)"><path d="M0 0V-38" stroke="#2a1f17" stroke-width="1.6"/><path d="M0-38h18l-4 7 4 7H0Z" fill="${color}" stroke="#2a1f17" stroke-width=".8"/><text x="7.5" y="-27.6" font-size="10" text-anchor="middle" fill="#fff" font-weight="700">${flag}</text></g></g>`;
