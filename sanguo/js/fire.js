/* Fire on the battlefield: how it spreads with wind and weather each day (rules), and how it looks (flames, smoke, ash, rain, fog).
 * b.fires: [{x, y, days, gen, born}]; b.burnt: squares (y*15+x) that have burnt out and cannot catch again; b.wind: 0–3;
 * b.weather: 'clear' | 'rain' | 'fog'. */
import { W, H, at, unitAt, note, live, un } from './battle.js';
import { G, rnd, clamp } from './game.js';
import { t, n1 } from './i18n.js';
import { SET } from './settings.js';

// spread: how readily a square catches; still: no wind to push it; burn: days a fire uses up each night
export const WEATHER = {
  clear: { name: 'Clear', spread: 1, still: false, burn: 1 },
  rain: { name: 'Rain', spread: 0.35, still: false, burn: 2, comes: 'Rain begins to pour down.', tip: 'Rain: a fire attack is much less likely to catch. Fire seldom spreads, and burns out twice as fast.' },
  fog: { name: 'Fog', spread: 0.6, still: true, burn: 1, comes: 'A thick fog settles on the field.', tip: 'Fog: no wind, so fire creeps slowly and evenly on all sides.' },
};
export const weather = (b) => WEATHER[b.weather] || WEATHER.clear;
const ODDS = [[0.3, 0.15], [0.35, 0.05], [0.15, 0.3], [0.1, 0.25]];   // [rain, fog] in spring, summer, autumn, winter
export function rollWeather(was) {                                     // weather tends to hold for a while
  if (was && rnd() < 0.55) return was;
  const [rain, fog] = ODDS[(G.s?.turn || 0) % 4], r = rnd();
  return r < rain ? 'rain' : r < rain + fog ? 'fog' : 'clear';
}
// what is expected tomorrow. The cleverest officer still on the player's side reads the sky: the higher his
// intelligence, the more often it comes true (from SET.forecastLow at 30 or less to SET.forecastHigh at 100)
export const seer = (b) => live(b, b.player).reduce((best, u) => (!best || u.int > best.int ? u : best), null);
export const skill = (u) => SET.forecastLow + (SET.forecastHigh - SET.forecastLow) * clamp(((u?.int ?? 0) - 30) / 70, 0, 1);
const otherThan = (said) => { for (let i = 0; i < 30; i++) { const r = rollWeather(); if (r !== said) return r; } return said; };
export const forecast = (b) => (b.next ||= rollWeather(b.weather || 'clear'));
function newDay(b) {
  if (b.windHeld) b.windHeld = false; else if (rnd() < 0.2) b.wind = Math.floor(rnd() * 4);   // Zhou Yu's wind holds through tomorrow
  const was = b.weather || 'clear', said = forecast(b); b.weather = b.sure || rnd() < skill(seer(b)) ? said : otherThan(said); b.sure = false;   // a summoned fog cannot fail
  b.next = rollWeather(b.weather);
  if (b.weather !== was) note(b, t(weather(b).comes || 'The sky clears.'));
}

// the way the wind blows: dx, dy. A Chinese wind is named for where it comes from.
export const WINDS = [{ dx: 1, dy: 0, name: 'West wind', arrow: '→' }, { dx: -1, dy: 0, name: 'East wind', arrow: '←' }, { dx: 0, dy: 1, name: 'North wind', arrow: '↓' }, { dx: 0, dy: -1, name: 'South wind', arrow: '↑' },
  { dx: -1, dy: -1, name: 'South-east wind', arrow: '↖' }];   // only ever called up by Zhou Yu; the sky rolls the first four
export const wind = (b) => WINDS[(b.wind ??= 0)];
const CATCH = { f: 0.5, c: 0.25, h: 0.2, p: 0.18, g: 0.15, k: 0.15, b: 0.12 };   // chance to catch from a neighbour; water, rock and walls never
const REACH = 4;                                                                 // squares a fire travels from where it was set
export const burning = (b, x, y) => b.fires.some((f) => f.x === x && f.y === y);
export const burnt = (b, x, y) => !!b.burnt?.includes(y * W + x);

/* The night between two days: units in the flames are hurt, old fires die down, live ones jump to the squares beside them.
 * Returns how many squares newly caught. hurt is battle.js's own. */
export function burnDay(b, hurt, hits) {
  if (!b.fires.length) { newDay(b); return 0; }
  const w = wind(b), sky = weather(b), live = [...b.fires]; b.burnt ||= [];
  for (const f of live) { const u = unitAt(b, f.x, f.y); if (u) hurt(b, u, u.n * 0.08, hits, 'Fire'); f.days -= sky.burn; }
  let caught = 0;
  for (const f of live) {
    const gen = (f.gen || 0) + 1; if (gen > REACH) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = f.x + dx, y = f.y + dy; if (x < 0 || y < 0 || x >= W || y >= H || burning(b, x, y) || burnt(b, x, y)) continue;
      const land = at(b, x, y), along = dx * w.dx + dy * w.dy;
      if (rnd() >= (CATCH[land] || 0) * sky.spread * (sky.still ? 0.8 : along > 0 ? 1.8 : along < 0 ? 0.35 : 0.8)) continue;
      b.fires.push({ x, y, days: land === 'f' ? 3 : 2, gen, born: b.day }); caught++;
      const u = unitAt(b, x, y); if (u) { u.hidden = false; hurt(b, u, u.n * 0.1, hits, 'Fire'); }
    }
  }
  for (const f of b.fires) if (f.days <= 0 && !burnt(b, f.x, f.y)) b.burnt.push(f.y * W + f.x);
  b.fires = b.fires.filter((f) => f.days > 0);
  if (caught) note(b, sky === WEATHER.clear ? n1(caught, 'The wind carries the fire to {n} more square.', 'The wind carries the fire to {n} more squares.') : n1(caught, 'The fire creeps to {n} more square.', 'The fire creeps to {n} more squares.'));
  newDay(b);
  return caught;
}

// ---- how it looks
const lit = new Map();   // when each flame was first drawn, so that a redraw goes on with its blaze and does not start it again
export function flamesHTML(b) {
  const sky = weather(b), w = sky.still ? { dx: 0, dy: 0 } : wind(b), now = Date.now();
  return b.fires.map((f) => {
    const key = `${b.to}:${b.day}:${f.x},${f.y}`; if (!lit.has(key)) lit.set(key, now);
    const age = now - lit.get(key), fresh = (f.born === b.day || f.born == null) && age < 900, seed = ((f.x * 37 + f.y * 91) % 17) / 17;
    return `<div class="blaze${fresh ? ' fresh' : ''}${b.weather === 'rain' ? ' damp' : ''}" style="left:${(f.x / W) * 100}%;top:${(f.y / H) * 100}%;--d:${-seed.toFixed(2)}s;--age:${-age}ms;--wx:${w.dx};--wy:${w.dy}" aria-hidden="true"><i class="smoke"></i><i class="smoke two"></i><svg viewBox="0 0 60 60" preserveAspectRatio="none">
      <g class="tongue"><path d="M2 54Q0 38 8 30Q8 40 13 40Q10 22 20 12Q18 28 26 34Q28 40 24 54Z" fill="#d8431b"/><path d="M7 54Q5 44 11 39Q12 46 15 45Q14 34 20 26Q20 38 23 43Q23 50 19 54Z" fill="#f7a12a"/><path d="M11 54Q10 47 16 42Q19 49 16 54Z" fill="#ffe27a"/></g>
      <g class="tongue two"><path d="M58 54Q62 36 52 26Q53 36 48 37Q50 18 39 8Q42 25 35 32Q31 42 36 54Z" fill="#d8431b"/><path d="M53 54Q56 44 49 37Q48 44 45 43Q46 32 40 24Q40 36 37 42Q36 50 41 54Z" fill="#f7a12a"/><path d="M49 54Q50 47 44 41Q41 49 44 54Z" fill="#ffe27a"/></g>
      <g class="tongue three"><path d="M19 56Q17 46 26 40Q26 46 30 45Q29 35 35 31Q34 42 40 45Q43 50 40 56Z" fill="#ee6a1f"/><path d="M25 56Q25 50 31 45Q37 51 34 56Z" fill="#ffd45a"/></g></svg></div>`;
  }).join('');
}
// the veil of rain or fog over the field; --now keeps it moving on from where it was when the screen is redrawn
export const skyHTML = (b) => (weather(b) === WEATHER.clear ? '' : `<div class="sky ${b.weather}" style="--now:${-(Date.now() % 600000)}ms" aria-hidden="true"></div>`);
export function windHTML(b) {
  const sky = weather(b), tip = t('Fire spreads fastest the way the wind blows. Forests catch most easily; water, rock and walls do not burn.');
  const who = seer(b), by = who ? t('{u} reads the sky, right about {n}% of the time.', { u: un(who), n: Math.round(skill(who) * 100) }) : '';
  return `<p class="wind" title="${tip}"><b>${t(sky.name)}</b> · ${sky.still ? t('No wind') : `<b>${t(wind(b).name)}</b> <span aria-hidden="true">${wind(b).arrow}</span>`}${b.fires.length ? ` · ${n1(b.fires.length, '{n} square burning', '{n} squares burning')}` : ''}<small class="next" title="${t('Your cleverest officer on the field makes the forecast. The cleverer he is, the more often it comes true.')}">${t('Tomorrow: {w}', { w: `<b>${t(WEATHER[forecast(b)].name)}</b>` })}<br>${by}</small>${sky.tip ? `<small>${t(sky.tip)}${b.weather === 'fog' ? ` ${t('Enemies are hidden beyond {n} squares of your soldiers, or {m} of your cavalry scouts.', { n: SET.fogSight, m: SET.scoutSight })}` : ''}</small>` : ''}</p>`;
}
