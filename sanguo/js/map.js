/* The map of China, drawn like a map in an old printed edition: aged paper, a brush-ink coast with waves in the sea,
 * ink-outlined rivers, painted mountains (art/m/hills.png), each city's country washed in its ruler's colour, dotted
 * roads, and painted city gates (art/m/city.png) flying their lord's banner. An SVG string. */
import { CITIES, LORDS, ROADS } from './data.js';
import { G, fmt, mine, ordersLeft, lordName } from './game.js';
import { t, full, cv, zh } from './i18n.js';

const LAND = 'M860-900L865 10 800 85 772 128 790 168 860 160 935 185 880 232 862 285 905 360 945 428 905 452 955 500 940 575 880 655 790 770 700 1500H-2500V-900Z';
const YELLOW = 'M-900 210Q-100 200 120 160T330 70Q410 60 415 150T440 238Q520 240 590 225T710 180L785 160';
const YANGTZE = 'M-900 640Q-100 640 170 592T330 548Q400 560 440 562T560 545Q610 470 660 495T760 462Q800 405 850 412T915 452';
// painted mountains: [x, y of their foot, width, mirrored]; placed clear of the cities and their names
const HILLS = [[100, 215, 84], [205, 330, 70, 1], [85, 405, 92, 1], [245, 448, 58], [405, 345, 60, 1], [560, 112, 82], [450, 172, 66, 1], [300, 185, 70],
  [380, 612, 68, 1], [580, 622, 80], [860, 592, 66, 1], [560, 472, 58], [700, 242, 48, 1], [60, 565, 90], [250, 605, 78, 1], [760, 628, 56]];
const SERIF = '"Songti SC","STSong","SimSun","Noto Serif CJK SC","Source Han Serif SC",Georgia,serif';

const cells = {};                               // each city's country: the points nearer to it than to any other
for (const [id, c] of Object.entries(CITIES)) {
  let p = [[-2500, -900], [2500, -900], [2500, 1500], [-2500, 1500]];
  for (const [o, d] of Object.entries(CITIES)) {
    if (o === id) continue;
    const mx = (c.x + d.x) / 2, my = (c.y + d.y) / 2, nx = d.x - c.x, ny = d.y - c.y, f = ([x, y]) => (x - mx) * nx + (y - my) * ny, q = [];
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], u = f(a), v = f(b); if (u <= 0) q.push(a); if ((u < 0 && v > 0) || (u > 0 && v < 0)) { const t = u / (u - v); q.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
    p = q;
  }
  cells[id] = p.map((q) => q.map((n) => n.toFixed(1)).join(' ')).join('L');
}

// the width of a label in this font, near enough: Chinese characters are square, Latin letters about half
const width = (s, size) => [...s].reduce((w, ch) => w + (/[⺀-鿿]/.test(ch) ? size : ch === ' ' ? size * 0.3 : size * 0.55), 0);

const DEFS = `<defs>
  <clipPath id="land"><path d="${LAND}"/></clipPath>
  <pattern id="waves" width="28" height="14" patternUnits="userSpaceOnUse"><g fill="none" stroke="#4f7a7a" stroke-opacity=".38" stroke-width="1"><path d="M0 14a14 14 0 0 1 28 0M4 14a10 10 0 0 1 20 0M8 14a6 6 0 0 1 12 0"/><path d="M-14 7a14 14 0 0 1 28 0M-10 7a10 10 0 0 1 20 0M14 7a14 14 0 0 1 28 0M18 7a10 10 0 0 1 20 0"/></g></pattern>
  <filter id="brush" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
  <filter id="wash" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="8"/><feDisplacementMap in="SourceGraphic" scale="9"/><feGaussianBlur stdDeviation="1.2"/></filter>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" values="0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .12  0 0 0 -.9 .55"/></filter>
  <filter id="mottle" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".008 .012" numOctaves="3" seed="11" result="n"/><feColorMatrix in="n" values="0 0 0 0 .45  0 0 0 0 .32  0 0 0 0 .14  0 0 0 -1.4 .75"/></filter>
  <radialGradient id="vignette" cx="50%" cy="50%" r="70%"><stop offset="60%" stop-color="#6b4a22" stop-opacity="0"/><stop offset="100%" stop-color="#6b4a22" stop-opacity=".35"/></radialGradient>
</defs>`;

// the title in its cartouche, with a red seal
function cartouche() {
  const title = t('Map of the Three Kingdoms'), size = zh() ? 21 : 16, gap = zh() ? 4 : 1, w = Math.max(128, width(title, size) + gap * [...title].length + 56);
  return `<g class="m-title" transform="translate(22 22)"><rect width="${w}" height="44" rx="2" class="m-plate"/><rect x="4" y="4" width="${w - 8}" height="36" class="m-plate-in"/>
    <text x="${(w - 30) / 2 + 2 + gap / 2}" y="29" font-size="${size}" letter-spacing="${gap}">${title}</text>
    <g transform="translate(${w - 30} 10)"><rect width="22" height="24" rx="2" class="m-seal"/><text x="11" y="11" class="m-sealt">${cv('天')}</text><text x="11" y="21" class="m-sealt">${cv('下')}</text></g></g>`;
}
// a small compass in the sea, north up
const compass = () => `<g class="m-compass" transform="translate(942 78)"><circle r="25"/><circle r="19" class="in"/><path d="M0-22L4 0 0 22-4 0Z" class="needle"/><path d="M0-22L4 0H-4Z" class="north"/>
  ${[['北', 0, -29], ['南', 0, 36], ['东', 33, 4], ['西', -33, 4]].map(([c, x, y]) => `<text x="${x}" y="${y}">${cv(c)}</text>`).join('')}</g>`;

function city(id, c, picked) {
  const s = G.s, q = s.cities[id], L = LORDS[q.owner], own = mine(id), n = own ? ordersLeft(id) : 0, name = full(c), nw = width(name, 13) + 14;
  const say = t('{c}: {l}, {n} soldiers', { c: name, l: lordName(q.owner), n: fmt(q.soldiers) });
  return `<g class="m-city${picked === id ? ' on' : ''}${own ? ' own' : ''}" data-act="pick" data-id="${id}" tabindex="0" role="button" aria-label="${say}" transform="translate(${c.x} ${c.y})">
    <title>${say}${own ? t('. Click to give orders ({n} left)', { n }) : ''}</title><ellipse rx="44" ry="36" cy="2" class="m-hit"/>
    <ellipse cy="7" rx="31" ry="5" class="m-shadow"/><image href="art/m/city.png" x="-32" y="-28" width="64" height="36.5"/>
    <g transform="translate(29 6)"><path d="M0 0V-40" class="m-pole"/><path d="M0-40h19l-4 7.5 4 7.5H0Z" fill="${L.color}" class="m-banner"/><text x="8.5" y="-28.5" class="m-flag">${cv(L.flag)}</text></g>
    ${n ? `<g transform="translate(-30 -22)"><circle r="8.5" class="m-dot"/><text class="m-dotn" y="3.8">${n}</text></g>` : ''}
    <rect x="${-nw / 2}" y="11" width="${nw}" height="18" rx="2" class="m-label"/><path d="M${-nw / 2} 13v14M${nw / 2} 13v14" stroke="${L.color}" stroke-width="3"/>
    <text class="m-name" y="24.5">${name}</text><text class="m-num" y="41">${fmt(q.soldiers)}</text></g>`;
}

export function mapSVG(picked) {
  const s = G.s, col = (id) => LORDS[s.cities[id].owner].color;
  // each country's edge, brushed in its lord's colour
  const borders = Object.keys(CITIES).map((id) => `<path d="M${cells[id]}Z" stroke="${col(id)}"/>`).join('');
  return `<svg class="map" viewBox="0 0 1000 640" preserveAspectRatio="xMidYMid meet" role="group" aria-label="${t('Map of China')}" font-family='${zh() ? SERIF : `Georgia,"Times New Roman",${SERIF}`}'>${DEFS}
  <rect x="-600" y="-300" width="2200" height="1240" class="m-sea"/><rect x="-600" y="-300" width="2200" height="1240" fill="url(#waves)"/>
  <path class="m-shore" d="${LAND}" filter="url(#brush)"/>
  <path class="m-land" d="${LAND}" filter="url(#brush)"/>
  <g clip-path="url(#land)">
    <g filter="url(#wash)">${Object.keys(CITIES).map((id) => `<path d="M${cells[id]}Z" fill="${col(id)}" class="m-wash${picked === id ? ' on' : ''}"/>`).join('')}</g>
    <g class="m-border" filter="url(#brush)">${borders}</g>
    <rect x="-600" y="-300" width="2200" height="1240" filter="url(#mottle)"/><rect x="-600" y="-300" width="2200" height="1240" filter="url(#grain)" opacity=".5"/>
  </g>
  <path class="m-coast" d="${LAND}" filter="url(#brush)"/><path class="m-coast2" d="${LAND}" filter="url(#brush)"/>
  <g filter="url(#brush)"><path class="m-river-ink" d="${YELLOW}"/><path class="m-river" d="${YELLOW}"/><path class="m-river-ink wide" d="${YANGTZE}"/><path class="m-river wide" d="${YANGTZE}"/></g>
  ${HILLS.map(([x, y, w, flip]) => { const h = w * 0.815; return `<image href="art/m/hills.png" class="m-hill" x="${flip ? -w / 2 : x - w / 2}" y="${y - h}" width="${w}" height="${h}"${flip ? ` transform="translate(${x} 0) scale(-1 1)"` : ''}/>`; }).join('')}
  <text class="m-sea-t" x="955" y="300" transform="rotate(90 955 300)">${zh() ? cv('东海') : '东海 East Sea'}</text><text class="m-water" x="205" y="150" transform="rotate(-14 205 150)">${zh() ? cv('黄河') : '黄河 Yellow River'}</text><text class="m-water" x="500" y="588" transform="rotate(-4 500 588)">${zh() ? cv('长江') : '长江 Yangtze'}</text>
  ${ROADS.map(([a, b]) => `<path class="m-road${picked === a || picked === b ? ' on' : ''}" d="M${CITIES[a].x} ${CITIES[a].y + 4}L${CITIES[b].x} ${CITIES[b].y + 4}"/>`).join('')}
  ${Object.entries(CITIES).map(([id, c]) => city(id, c, picked)).join('')}
  ${cartouche()}${compass()}
  <rect x="0" y="0" width="1000" height="640" fill="url(#vignette)" pointer-events="none"/>
  <path class="m-mount" fill-rule="evenodd" d="M-2000-2000H3000V3000H-2000ZM0 0V640H1000V0Z"/>
  <rect x="3" y="3" width="994" height="634" class="m-frame"/><rect x="9" y="9" width="982" height="622" class="m-frame in"/></svg>`;
}
