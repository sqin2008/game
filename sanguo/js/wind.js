/* Calling the east wind (借东风), played over the screen when Zhuge Liang does it: he climbs the altar, raises his fan,
 * the banners swing to the west, and the wind sweeps the fog away. A click, Esc or Enter skips it. Its movement is in css/wind.css. */
import { t, cv } from './i18n.js';

const LONG = 6400;                                  // the whole play, in ms (css/wind.css keeps the same time)

// a banner on a pole: it hangs down until the wind comes, then streams toward the west (left)
const banner = (x, y, h, color, n) => `<g transform="translate(${x} ${y})"><path d="M0 0V${h}" stroke="#3b2b1a" stroke-width="4"/>
  <g class="wd-flag" style="animation-delay:${(n * 0.09).toFixed(2)}s"><g class="wd-flutter" style="animation-delay:${-n * 0.3}s"><path d="M0 4H-62L-48 17L-62 30H0Z" fill="${color}" stroke="#2b2118" stroke-width="2"/><circle cx="-20" cy="17" r="5" fill="#f4ecd8"/></g></g></g>`;

const POLES = [[470, 300, 130, '#2f55a4'], [530, 285, 150, '#9d2f22'], [750, 285, 150, '#d6a43a'], [810, 300, 130, '#2e7d5b'], [580, 330, 100, '#2f55a4'], [700, 330, 100, '#9d2f22'], [850, 330, 100, '#d6a43a']];
const STREAKS = Array.from({ length: 14 }, (_, i) => [60 + ((i * 197) % 880), 70 + ((i * 61) % 300), 90 + (i % 4) * 40, (1.5 + (i % 5) * 0.28).toFixed(2)]);
const BITS = Array.from({ length: 10 }, (_, i) => [130 + ((i * 131) % 800), 110 + ((i * 47) % 260), (1.7 + (i % 4) * 0.3).toFixed(2)]);

const streak = ([x, y, w, d]) => `<path class="wd-streak" style="animation-delay:${d}s" d="M${x} ${y}h${w}q${12} 0 ${12} ${-8}" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>`;
const bit = ([x, y, d]) => `<path class="wd-bit" style="animation-delay:${d}s" d="M${x} ${y}q8 -8 16 0q-8 6 -16 0Z" fill="#6f7f4a"/>`;
const mist = (y, h, o, n) => `<g class="wd-mist" style="animation-delay:${(n * 0.35).toFixed(2)}s" opacity="${o}">${[0, 330, 660, 990].map((x) => `<ellipse cx="${x}" cy="${y}" rx="250" ry="${h}" fill="url(#wd-veil)"/>`).join('')}</g>`;

const sage = `<g class="wd-sage" transform="translate(668 312)">
  <path class="wd-robe" d="M-26 -40Q-34 -10 -44 30H44Q36 -10 26 -40Z" fill="#e8e2cf" stroke="#6b5f4a" stroke-width="3"/>
  <path class="wd-sash" d="M-20 -20Q-60 -10 -90 -22Q-60 -2 -22 -4Z" fill="#2f55a4"/>
  <path d="M-26 -40H26" stroke="#2f55a4" stroke-width="5"/>
  <circle cy="-56" r="15" fill="#f0d2ad" stroke="#6b5f4a" stroke-width="2.5"/>
  <path d="M-16 -62Q0 -82 16 -62V-70H-16Z" fill="#26324f"/>
  <path class="wd-hair" d="M-14 -50Q-48 -48 -64 -62Q-44 -38 -14 -40Z" fill="#26324f"/>
  <g class="wd-fan"><path d="M18 -34L50 -110" stroke="#6b5f4a" stroke-width="3"/><path d="M50 -110Q20 -128 24 -92Q32 -76 50 -110Z M50 -110Q70 -128 76 -96Q64 -78 50 -110Z M50 -110Q50 -140 38 -126Q36 -108 50 -110Z" fill="#fff" stroke="#6b5f4a" stroke-width="2"/></g>
</g>`;

// Zhou Yu: a red cloak, a commander's plume, and a sword raised to the sky
const general = `<g class="wd-sage" transform="translate(668 312)">
  <path class="wd-sash" d="M-20 -30Q-70 -30 -104 -8Q-66 6 -24 12Z" fill="#9d2f22"/>
  <path d="M-26 -40Q-34 -10 -40 30H40Q36 -10 26 -40Z" fill="#b8322a" stroke="#4a1a12" stroke-width="3"/>
  <path d="M-18 -36H18L14 4H-14Z" fill="#c9b37a" stroke="#4a1a12" stroke-width="2"/>
  <circle cy="-56" r="15" fill="#f0d2ad" stroke="#6b5f4a" stroke-width="2.5"/>
  <path d="M-17 -60Q-14 -80 0 -80Q14 -80 17 -60Q0 -70 -17 -60Z" fill="#c9a23c" stroke="#4a1a12" stroke-width="2"/>
  <path class="wd-hair" d="M0 -80Q-30 -100 -58 -84Q-30 -88 -4 -72Z" fill="#b8322a"/>
  <g class="wd-fan"><path d="M18 -34L58 -128" stroke="#e8eef2" stroke-width="6" stroke-linecap="round"/><path d="M14 -52L38 -42" stroke="#c9a23c" stroke-width="6" stroke-linecap="round"/></g>
</g>`;

const scene = (se) => `<svg viewBox="0 0 1000 520" role="img" aria-label="${se ? t('Zhou Yu calls the south-east wind on the river bank') : t('Zhuge Liang calls the east wind from his altar')}">
  <defs>
    <radialGradient id="wd-veil"><stop offset="0" stop-color="#fff" stop-opacity="0.95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <linearGradient id="wd-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f86b8"/><stop offset="1" stop-color="#f0d9a8"/></linearGradient>
  </defs>
  <rect width="1000" height="520" fill="#cfc9b8"/>
  <rect class="wd-clear" width="1000" height="520" fill="url(#wd-sky)"/>
  <path d="M0 270Q120 190 250 250Q380 170 520 255Q680 190 800 250Q910 200 1000 240V340H0Z" fill="#7f8c86" opacity="0.7"/>
  <rect y="330" width="1000" height="190" fill="#7e9ea0"/>
  ${[352, 392, 440, 490].map((y, i) => `<path class="wd-wave" style="animation-delay:${-i * 0.5}s" d="M-80 ${y}${'q30 -9 60 0t60 0'.repeat(10)}" stroke="#eef2ea" stroke-width="2" opacity="0.5" fill="none"/>`).join('')}
  <path d="M430 520L470 400Q640 360 830 400L880 520Z" fill="#5c5a42"/>
  <path d="M520 420H780V450H520Z" fill="#8a6a44" stroke="#3b2413" stroke-width="3"/>
  <path d="M550 385H750V420H550Z" fill="#a07b50" stroke="#3b2413" stroke-width="3"/>
  <path d="M580 350H720V385H580Z" fill="#b98f5d" stroke="#3b2413" stroke-width="3"/>
  <path d="M600 350V342H700V350" fill="#8a6a44" stroke="#3b2413" stroke-width="3"/>
  <g transform="translate(614 342)"><path d="M-14 0H14V-12H-14Z" fill="#6e4526"/><path class="wd-smoke" d="M0 -12Q-8 -30 2 -44Q-10 -62 0 -78" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.8"/></g>
  ${POLES.map(([x, y, h, c], n) => banner(x, y + 40, h, c, n)).join('')}
  ${se ? general : sage}
  <g ${se ? 'transform="rotate(20 500 260)"' : ''}>${STREAKS.map(streak).join('')}${BITS.map(bit).join('')}</g>
  ${mist(230, 70, 0.8, 0)}${mist(330, 80, 0.7, 1)}${mist(430, 70, 0.6, 2)}
</svg>`;

export const eastWind = () => play(false);
export const southEastWind = () => play(true);      // the rival's Zhou Yu: the banners stream north-west
function play(se) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = document.createElement('div');
  el.className = `eastwind${se ? ' se' : ''}${still ? ' still' : ''}`;
  el.innerHTML = `<figure>${scene(se)}<figcaption><b>${cv(se ? '周瑜借风' : '借东风')}</b><span class="wd-got">${se ? t('The south-east wind rises!') : t('The east wind rises!')}</span><button type="button">${t('Skip')} <kbd>Esc</kbd></button></figcaption></figure>`;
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
