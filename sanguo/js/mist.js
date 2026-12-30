/* Summoning fog (唤雾), played over the screen when Zhuge Liang does it: he raises his fan on the river bank and the fog
 * rolls in until the far bank is lost. A click, Esc or Enter skips it. Its movement is in css/mist.css. */
import { t, cv } from './i18n.js';

const LONG = 6400;                                  // the whole play, in ms (css/mist.css keeps the same time)

const tent = (x, y) => `<path d="M${x - 34} ${y}L${x} ${y - 34}L${x + 34} ${y}Z" fill="#b9a27a" stroke="#4a3a28" stroke-width="2"/><path d="M${x - 8} ${y}L${x} ${y - 16}L${x + 8} ${y}Z" fill="#4a3a28"/>`;
const pennant = (x, y) => `<path d="M${x} ${y}V${y - 70}" stroke="#3b2b1a" stroke-width="3"/><path d="M${x} ${y - 70}H${x + 36}L${x + 26} ${y - 59}L${x + 36} ${y - 48}H${x}Z" fill="#9d2f22"/>`;
// a bank of fog: it comes in from one side (from = -1 the left, 1 the right) or rises from the water (from = 0)
const bank = (x, y, rx, ry, from, delay) => `<g class="fg-bank" style="--fx:${from * 760}px;--fy:${from ? 0 : 110}px;animation-delay:${delay}s"><g class="fg-drift" style="animation-delay:${-delay * 3}s"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#fg-veil)"/></g></g>`;

const BANKS = [[180, 330, 330, 80, -1, 0.9], [820, 310, 340, 90, 1, 1.1], [500, 360, 380, 70, 0, 1.4], [330, 270, 300, 75, -1, 1.7], [700, 250, 320, 80, 1, 1.9],
  [120, 420, 300, 80, -1, 2.2], [880, 410, 320, 85, 1, 2.4], [520, 230, 360, 90, 0, 2.6], [500, 140, 420, 80, 0, 3]];

const sage = `<g transform="translate(250 372)">
  <path d="M-26 -40Q-34 -10 -44 40H44Q36 -10 26 -40Z" fill="#e8e2cf" stroke="#6b5f4a" stroke-width="3"/>
  <path d="M-26 -40H26" stroke="#2f55a4" stroke-width="5"/>
  <circle cy="-56" r="15" fill="#f0d2ad" stroke="#6b5f4a" stroke-width="2.5"/>
  <path d="M-16 -62Q0 -82 16 -62V-70H-16Z" fill="#26324f"/>
  <g class="fg-fan"><path d="M18 -34L50 -110" stroke="#6b5f4a" stroke-width="3"/><path d="M50 -110Q20 -128 24 -92Q32 -76 50 -110Z M50 -110Q70 -128 76 -96Q64 -78 50 -110Z M50 -110Q50 -140 38 -126Q36 -108 50 -110Z" fill="#fff" stroke="#6b5f4a" stroke-width="2"/></g>
</g>`;

const scene = () => `<svg viewBox="0 0 1000 520" role="img" aria-label="${t('Zhuge Liang raises his fan and fog rolls over the river')}">
  <defs>
    <radialGradient id="fg-veil"><stop offset="0" stop-color="#f4f3ee" stop-opacity="0.95"/><stop offset="0.55" stop-color="#f4f3ee" stop-opacity="0.7"/><stop offset="1" stop-color="#f4f3ee" stop-opacity="0"/></radialGradient>
    <linearGradient id="fg-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f86b8"/><stop offset="1" stop-color="#f0d9a8"/></linearGradient>
  </defs>
  <rect width="1000" height="520" fill="url(#fg-sky)"/>
  <circle cx="820" cy="90" r="34" fill="#f6d67a"/>
  <path d="M0 270Q120 170 250 245Q380 160 520 250Q680 170 800 245Q910 190 1000 230V300H0Z" fill="#6f8478"/>
  <path d="M560 300Q700 270 1000 280V320H560Z" fill="#7d7652"/>
  ${tent(690, 300)}${tent(770, 296)}${tent(860, 300)}${pennant(730, 302)}${pennant(820, 298)}${pennant(930, 300)}
  <rect y="312" width="1000" height="208" fill="#7e9ea0"/>
  ${[336, 376, 424, 478].map((y, i) => `<path class="fg-wave" style="animation-delay:${-i * 0.9}s" d="M-200 ${y}${'q30 -7 60 0t60 0'.repeat(11)}" stroke="#eef2ea" stroke-width="2" opacity="0.5" fill="none"/>`).join('')}
  <rect class="fg-pale" width="1000" height="520" fill="#dcdcd4"/>
  ${BANKS.slice(0, 5).map((b) => bank(...b)).join('')}
  <path d="M100 520L150 430Q250 395 360 430L420 520Z" fill="#5c5a42"/>
  ${sage}
  ${BANKS.slice(5).map((b) => bank(...b)).join('')}
</svg>`;

export function summonedFog() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = document.createElement('div');
  el.className = `callfog${still ? ' still' : ''}`;
  el.innerHTML = `<figure>${scene()}<figcaption><b>${cv('唤雾')}</b><span class="fg-got">${t('A great fog rises!')}</span><button type="button">${t('Skip')} <kbd>Esc</kbd></button></figcaption></figure>`;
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
