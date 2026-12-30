/* The straw boats (草船借箭), played over the screen when Zhuge Liang borrows arrows: the boats sail into the fog,
 * the far bank shoots, and they come home bristling. A click, Esc or Enter skips it. Its movement is in css/boats.css. */
import { t, cv } from './i18n.js';

const LONG = 7200;                                  // the whole play, in ms (css/boats.css keeps the same time)
const BOATS = [[300, 300, 0.85], [470, 372, 1], [250, 440, 1.1]];   // where each boat waits under the arrows: x, y, size
const SPOTS = [[-62, -30], [-30, -46], [4, -36], [36, -50], [62, -28], [-46, -12], [20, -14], [50, -8], [-12, -22]];   // where arrows stick

const shaft = '<path d="M-30 0H8" stroke="#3b2b1a" stroke-width="2.4"/><path d="M8 -4L18 0L8 4Z" fill="#555"/><path d="M-30 0l-8 -6h8l6 6l-6 6h-8Z" fill="#b8432f"/>';
const straw = (x, h) => `<g transform="translate(${x} 0)"><path d="M-13 0L-8 ${-h}H8L13 0Z" fill="#d9ae55" stroke="#8c6a2a" stroke-width="2"/><circle cy="${-h - 9}" r="10" fill="#e3bd68" stroke="#8c6a2a" stroke-width="2"/><path d="M-15 ${-h - 13}L0 ${-h - 27}L15 ${-h - 13}Z" fill="#7a5a26"/><path d="M-9 ${-h / 2}H9" stroke="#8c6a2a" stroke-width="2"/></g>`;

// a stuck arrow appears when its flying twin arrives
const boat = ([x, y, k], n) => `<g transform="translate(${x} ${y}) scale(${k})"><g class="sb-sail" style="animation-delay:${n * 0.12}s"><g class="sb-bob" style="animation-delay:${-n * 0.7}s">
  ${straw(-48, 30)}${straw(-16, 40)}${straw(18, 34)}${straw(50, 28)}
  ${SPOTS.map(([ax, ay], i) => `<g transform="translate(${ax} ${ay}) rotate(${150 + ((i * 37 + n * 11) % 50) - 10})"><g class="sb-stuck" style="animation-delay:${arrive(n, i)}s">${shaft}</g></g>`).join('')}
  <path d="M-104 -6Q-80 26 -50 28H54Q86 24 108 -10Q60 4 0 4Q-60 4 -104 -6Z" fill="#6e4526" stroke="#3b2413" stroke-width="3"/>
  <path d="M-80 12Q0 24 82 10" stroke="#3b2413" stroke-width="2" fill="none"/></g></g></g>`;

const leave = (n, i) => 1.9 + i * 0.26 + n * 0.09;
function arrive(n, i) { return (leave(n, i) + 0.7).toFixed(2); }
const flights = BOATS.map(([x, y, k], n) => SPOTS.map(([ax, ay], i) => {
  const fx = 868 + ((i * 29 + n * 17) % 90), fy = 175 + ((i * 53 + n * 31) % 120), tx = x + ax * k, ty = y + ay * k;
  return `<g class="sb-fly" style="--x0:${fx}px;--y0:${fy}px;--xm:${(fx + tx) / 2}px;--ym:${Math.min(fy, ty) - 110}px;--x1:${tx}px;--y1:${ty}px;--a:${200 + (i % 3) * 6}deg;--b:${150 - (i % 3) * 6}deg;animation-delay:${leave(n, i).toFixed(2)}s">${shaft}</g>`;
}).join('')).join('');

const bowman = (x, y) => `<g transform="translate(${x} ${y})" fill="#33291f"><circle cy="-34" r="9"/><path d="M-10 -24H10L14 12H-14Z"/><path d="M-22 -44Q-40 -18 -22 8" stroke="#33291f" stroke-width="4" fill="none"/></g>`;
const flag = (x, y) => `<g transform="translate(${x} ${y})"><path d="M0 0V-90" stroke="#33291f" stroke-width="4"/><path d="M0 -90H-44L-34 -72L-44 -56H0Z" fill="#2f55a4"/></g>`;
const mist = (y, h, o, d) => `<g class="sb-mist" style="animation-duration:${d}s" opacity="${o}">${[0, 380, 760, 1140].map((x) => `<ellipse cx="${x - 200}" cy="${y}" rx="260" ry="${h}" fill="url(#sb-veil)"/>`).join('')}</g>`;

const scene = () => `<svg viewBox="0 0 1000 520" role="img" aria-label="${t('Straw boats in the fog, gathering arrows')}">
  <defs><radialGradient id="sb-veil"><stop offset="0" stop-color="#fff" stop-opacity="0.95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
  <rect width="1000" height="520" fill="#e6ddc6"/>
  <path d="M0 190Q110 100 230 170Q330 90 470 175Q600 120 720 180Q860 90 1000 160V230H0Z" fill="#a9ab9b" opacity="0.6"/>
  <rect y="220" width="1000" height="300" fill="#8fa8a4"/>
  ${[252, 292, 338, 390, 446, 496].map((y, i) => `<path class="sb-wave" style="animation-delay:${-i * 0.6}s" d="M-80 ${y}${'q30 -9 60 0t60 0'.repeat(10)}" stroke="#eef2ea" stroke-width="2" opacity="0.55" fill="none"/>`).join('')}
  <path d="M1000 160Q900 200 872 260Q830 330 900 400Q940 440 1000 450Z" fill="#6f6a52"/>
  ${flag(940, 215)}${flag(985, 250)}${bowman(895, 250)}${bowman(935, 295)}${bowman(885, 340)}${bowman(955, 375)}
  ${mist(230, 60, 0.75, 13)}
  ${BOATS.map(boat).join('')}
  ${flights}
  ${mist(330, 70, 0.34, 9)}${mist(470, 60, 0.4, 11)}
</svg>`;

export function strawBoats() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = document.createElement('div');
  el.className = `boats${still ? ' still' : ''}`;
  el.innerHTML = `<figure>${scene()}<figcaption><b>${cv('草船借箭')}</b><span class="sb-got">${t('A hundred thousand arrows!')}</span><button type="button">${t('Skip')} <kbd>Esc</kbd></button></figcaption></figure>`;
  return new Promise((done) => {
    const over = () => { clearTimeout(timer); removeEventListener('keydown', key, true); el.remove(); done(); };
    const key = (e) => { e.stopPropagation(); e.preventDefault(); if (e.key === 'Escape' || e.key === 'Enter') over(); };
    const timer = setTimeout(over, still ? 2500 : LONG);
    addEventListener('keydown', key, true);
    el.addEventListener('click', (e) => { e.stopPropagation(); over(); });
    document.body.append(el);
    el.querySelector('button').focus();
  });
}
