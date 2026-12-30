/* A battle on a field of squares: the rules, and the general who plays the other side. Plain data in G.s.battle, no drawing.
 * side 'a' attacks from the left, 'd' holds the city on the right. An act returns { text, hits: [{ id, n, word }], duel? }. */
import { CITIES, OFFICERS, TYPES } from './data.js';
import { SET } from './settings.js';
import { G, rnd, clamp, fmt, officersIn, cityName, officerName } from './game.js';
import { t, join } from './i18n.js';
import { deed } from './title.js';
import { burnDay, burning, burnt, rollWeather } from './fire.js';
export const un = (u) => (u.o ? officerName(u.o) : t('Garrison'));   // a unit's name in the person's language

export const W = 15, H = 9, KEEP = { x: 13, y: 4 };
export const LAND = {
  p: { name: 'Plain', cost: 1, def: 0 }, f: { name: 'Forest', cost: 2, def: 0.2 }, h: { name: 'Hills', cost: 2, def: 0.3 }, r: { name: 'River', cost: 3, def: -0.2 }, b: { name: 'Bridge', cost: 1, def: 0 },
  m: { name: 'Mountain', cost: 99, def: 0 }, w: { name: 'Wall', cost: 99, def: 0 }, g: { name: 'City gate', cost: 1, def: 0.2 }, c: { name: 'City street', cost: 1, def: 0.15 }, k: { name: 'Palace', cost: 1, def: 0.2 },
};
const K = (x, y) => y * W + x;
export const at = (b, x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 'm' : b.land[K(x, y)]);
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const live = (b, side) => b.units.filter((u) => !u.out && (!side || u.side === side));
export const unitAt = (b, x, y) => b.units.find((u) => !u.out && u.x === x && u.y === y);
export const other = (side) => (side === 'a' ? 'd' : 'a');
// in fog a side loses sight of enemies far from all its soldiers; flames light a unit up
// cavalry ride out as scouts and see farther (SET.scoutSight) than other soldiers (SET.fogSight)
export const sight = (q) => (q.type === 'cavalry' ? SET.scoutSight : SET.fogSight);
export const near = (b, x, y, side) => live(b, side).some((q) => dist(q, { x, y }) <= sight(q));
export const inFog = (b, u, side) => b.weather === 'fog' && u.side !== side && !burning(b, u.x, u.y) && !near(b, u.x, u.y, side);
export const sees = (b, u, side) => u.side === side || (!u.hidden && !inFog(b, u, side));
const count = (us) => us.reduce((n, u) => n + u.n, 0);

function field(city) {                          // the same field each time for one city
  let h = 7; for (const ch of city) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const r = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
  const g = Array(W * H).fill('p');
  const patch = (t, n, size) => { for (let i = 0; i < n; i++) { let x = 2 + Math.floor(r() * 8), y = Math.floor(r() * H); for (let j = 0; j < size; j++) { if (x > 1 && x < 10 && y >= 0 && y < H) g[K(x, y)] = t; if (r() < 0.5) x += r() < 0.5 ? 1 : -1; else y += r() < 0.5 ? 1 : -1; } } };
  patch('f', 5, 5); patch('h', 3, 4);
  for (let i = 0; i < 4; i++) g[K(3 + Math.floor(r() * 6), Math.floor(r() * H))] = 'm';
  if (CITIES[city].river) { let x = 5 + Math.floor(r() * 2); for (let y = 0; y < H; y++) { g[K(x, y)] = y === 2 || y === 6 ? 'b' : 'r'; if (y % 3 === 0 && y) { x = clamp(x + (r() < 0.5 ? 1 : -1), 4, 8); g[K(x, y)] = 'r'; } } }
  for (let y = 0; y < H; y++) { g[K(11, y)] = y === 2 || y === 6 ? 'g' : 'w'; for (let x = 12; x < W; x++) g[K(x, y)] = 'c'; }
  g[K(KEEP.x, KEEP.y)] = 'k';
  if (distances({ land: g }, KEEP)[K(0, 4)] > 90) for (let i = 0; i < g.length; i++) if (g[i] === 'm') g[i] = 'f';
  return g.join('');
}
function distances(b, to) {                     // walking cost from everywhere to one square, units ignored
  const d = Array(W * H).fill(999), open = [[to.x, to.y]]; d[K(to.x, to.y)] = 0;
  while (open.length) { const [x, y] = open.shift(); for (const [p, q] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (p < 0 || q < 0 || p >= W || q >= H) continue; const c = LAND[b.land[K(p, q)]].cost, n = d[K(x, y)] + c; if (c < 99 && n < d[K(p, q)]) { d[K(p, q)] = n; open.push([p, q]); } } }
  return d;
}

export function makeBattle(war, soldiers) {
  const s = G.s, city = s.cities[war.to];
  const b = { ...war, player: war.lord === s.lord ? 'a' : 'd', day: 1, turn: 'a', walls: city.walls, land: field(war.to), units: [], fires: [], burnt: [], wind: Math.floor(rnd() * 4), weather: rollWeather(), log: [], start: { a: soldiers, d: city.soldiers }, winner: null };
  const add = (side, list, n, spots) => {
    const lead = list.length ? list : [null];
    lead.forEach((o, i) => {
      const q = o ? OFFICERS[o] : { name: 'Garrison', war: 45, int: 35, lead: 45, unit: 'spear' };
      const m = Math.max(20, Math.round(n / lead.length));
      b.units.push({ id: side + i, o, name: q.name, side, type: q.unit, war: q.war, int: q.int, lead: q.lead, n: m, max: m, x: spots[i][0], y: spots[i][1], sp: Math.floor(q.int / 30), moved: false, done: false, confused: false, hidden: false, dueled: false, out: false });
    });
  };
  add('a', war.officers, soldiers, [[1, 4], [1, 2], [1, 6], [0, 3], [0, 5]]);
  add('d', officersIn(war.to).sort((p, q) => OFFICERS[q].lead - OFFICERS[p].lead).slice(0, 5), city.soldiers, [[11, 2], [11, 6], [12, 4], [12, 1], [12, 7]]);
  note(b, join(t('The army stands before {c}.', { c: cityName(war.to) }), b.player === 'a' ? t('Rout every defender, or enter the palace.') : t('Hold the city for {n} days.', { n: SET.battleDays })));
  return (s.battle = b);
}
export function note(b, text) { b.log.push(text); if (b.log.length > 60) b.log.shift(); return text; }

// ---- moving
export function reach(b, u) {                   // square → cost, for every square this unit can stop on
  const best = new Map([[K(u.x, u.y), 0]]), from = new Map(), open = [[u.x, u.y, 0]], max = u.moved || u.done ? 0 : TYPES[u.type].move;
  while (open.length) {
    open.sort((p, q) => p[2] - q[2]); const [x, y, c] = open.shift();
    for (const [p, q] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const t = at(b, p, q), step = u.type === 'cavalry' && (t === 'f' || t === 'h') ? 3 : LAND[t].cost, n = c + step, on = unitAt(b, p, q);
      if (n > max || (on && on.side !== u.side && !inFog(b, on, u.side)) || (best.has(K(p, q)) && best.get(K(p, q)) <= n)) continue;
      best.set(K(p, q), n); from.set(K(p, q), K(x, y)); open.push([p, q, n]);
    }
  }
  for (const k of [...best.keys()]) { const on = unitAt(b, k % W, Math.floor(k / W)); if (on && on !== u && !(on.side !== u.side && inFog(b, on, u.side))) best.delete(k); }
  best.from = from;
  return best;
}
export const canReach = (b, u, x, y) => reach(b, u).has(K(x, y));
// walks the way to a square; an enemy unseen in the fog stops the unit short. Gives the line about that, or ''
export function move(b, u, x, y) {
  const { from } = reach(b, u), path = [], known = () => live(b, other(u.side)).filter((e) => sees(b, e, u.side));
  for (let k = K(x, y); k !== K(u.x, u.y) && from.has(k); k = from.get(k)) path.unshift(k);
  let stop = K(u.x, u.y), met = null;
  for (const k of path) { const on = unitAt(b, k % W, Math.floor(k / W)); if (on && on.side !== u.side) { met = on; break; } if (!on) stop = k; }
  const before = known(); u.was = { x: u.x, y: u.y, hidden: u.hidden }; if (stop !== K(u.x, u.y)) u.hidden = false; u.x = stop % W; u.y = Math.floor(stop / W); u.moved = true;
  if (met) met.hidden = false;
  if (met || (b.weather === 'fog' && known().some((e) => !before.includes(e)))) u.was = null;   // what has been found out cannot be taken back
  end(b);
  return met ? note(b, t('{u} runs into {e} in the fog and halts.', { u: un(u), e: un(met) })) : '';
}
export function undoMove(b, u) { if (!u.was || u.done) return false; Object.assign(u, u.was, { moved: false, was: null }); return true; }

// ---- fighting
// how well a unit is protected; the defenders fight on home ground, better behind good walls
const cover = (b, u, p = u) => { const t = at(b, p.x, p.y), home = u.side === 'd' ? 0.25 + b.walls / 250 : 0; return home + (t === 'g' ? (u.side === 'd' ? 0.4 + b.walls / 110 : 0.1) : LAND[t].def); };
export const inRange = (u, e, from = u) => dist(from, e) <= TYPES[u.type].range;
export function expected(b, u, e) {
  const atk = 0.4 + (u.lead + u.war) / 200, def = 0.4 + (e.lead * 0.7 + e.int * 0.3) / 100;
  const edge = TYPES[u.type].beats === e.type ? 1.3 : TYPES[e.type].beats === u.type ? 0.85 : 1;
  // after the arrows are borrowed, that side's archers have plenty and the other side's run short
  const bows = !b.arrows || u.type !== 'archer' ? 1 : u.side === b.arrows ? SET.borrowGain : SET.borrowDrain;
  return Math.min(e.n, Math.max(30, (0.24 * u.n * atk * edge * bows * (u.hidden ? 1.8 : 1)) / def / (1 + cover(b, e))));
}
function hurt(b, u, n, hits, word) {
  n = Math.min(u.n, Math.round(n)); u.n -= n; hits.push({ id: u.id, n, word });
  if (u.n < u.max * 0.12 || u.n < 50) { u.out = true; u.n = 0; hits.push({ id: u.id, n: 0, word: 'Routed!' }); note(b, t("{u}'s unit is routed!", { u: un(u) })); }
}
const tire = (u) => { u.done = true; u.moved = true; u.was = null; };
export function strike(b, u, e) {
  const hits = [], n = expected(b, u, e) * (0.88 + rnd() * 0.24), wasHidden = u.hidden;
  hurt(b, e, n, hits); u.hidden = false; e.hidden = false;
  if (!e.out && !e.confused && dist(u, e) === 1 && !wasHidden) hurt(b, u, expected(b, e, u) * 0.55 * (0.88 + rnd() * 0.24), hits);
  tire(u); const text = note(b, t(wasHidden ? '{u} springs an ambush on {e}: {n} fall.' : '{u} attacks {e}: {n} fall.', { u: un(u), e: un(e), n: fmt(hits[0].n) })); end(b);
  return { text, hits };
}
// how likely a stratagem is to work; a fire is harder to light in the rain
export const chance = (u, e, b, kind) => clamp(0.55 + (u.int - e.int) / 110, 0.12, 0.95) * (kind === 'fire' && b.weather === 'rain' ? SET.rainFire : 1);
// why a stratagem cannot be used now, or ''
export function cannot(b, u, kind, e) {
  if (u.done) return t('{u} has already acted today.', { u: un(u) });
  if (u.sp < 1) return t('{u} has no stratagems left.', { u: un(u) });
  if (kind === 'ambush') return at(b, u.x, u.y) === 'f' ? '' : t('An ambush needs a forest to hide in.');
  if (kind === 'wind') return u.o !== 'zhugeliang' ? t('Only Zhuge Liang can call the wind.') : b.windCalled ? t('The wind has been called once already in this battle.') : '';
  if (kind === 'southeast') return u.o !== 'zhouyu' ? t('Only Zhou Yu can call the south-east wind.') : b.seCalled ? t('The wind has been called once already in this battle.') : '';
  if (kind === 'mist') return u.o !== 'zhugeliang' ? t('Only Zhuge Liang can summon fog.') : b.mistCalled ? t('Fog has been summoned once already in this battle.') : b.weather === 'fog' ? t('The field is already wrapped in fog.') : '';
  if (kind === 'arrows') return u.o !== 'zhugeliang' ? t('Only Zhuge Liang can borrow arrows.') : b.arrows ? t('The arrows have been borrowed once already in this battle.') : b.weather !== 'fog' ? t('Borrowing arrows needs fog.') : '';
  if (e && dist(u, e) > 3) return t('Too far: stratagems reach 3 squares.');
  if (e && kind === 'fire' && /[rb]/.test(at(b, e.x, e.y))) return t('Nothing burns on the water.');
  if (e && kind === 'fire' && (burning(b, e.x, e.y) || burnt(b, e.x, e.y))) return t('That ground is already burning or burnt.');
  return '';
}
export function stratagem(b, u, kind, e) {
  u.sp--; const hits = []; let text;
  if (kind === 'ambush') { tire(u); u.hidden = true; text = inFog(b, u, b.player) ? '' : note(b, t('{u} hides in the forest. The next attack strikes harder.', { u: un(u) })); return { text, hits: [{ id: u.id, n: 0, word: 'Hidden' }] }; }
  if (kind === 'wind') {                       // an altar, a prayer, and the wind turns east (it blows toward the west) and drives off any fog
    tire(u); b.windCalled = true; b.wind = 1; b.windHeld = false; if (b.weather === 'fog') b.weather = 'clear'; b.next = rollWeather(b.weather); b.sure = false;
    text = note(b, t('{u} climbs the altar and calls the east wind! It blows toward the west, and the fog is swept away.', { u: un(u) })); end(b); return { text, hits: [{ id: u.id, n: 0, word: 'Wind' }] };
  }
  if (kind === 'southeast') {                  // Red Cliffs: it blows toward the north-west, drives off any fog and holds through tomorrow
    tire(u); b.seCalled = true; b.wind = 4; b.windHeld = true; if (b.weather === 'fog') b.weather = 'clear'; b.next = rollWeather(b.weather); b.sure = false;
    text = note(b, t('{u} raises his sword and calls the south-east wind! It blows toward the north-west through tomorrow, and any fog is swept away.', { u: un(u) })); end(b); return { text, hits: [{ id: u.id, n: 0, word: 'Wind' }], southeast: true };
  }
  if (kind === 'mist') {                       // the fog comes at once and is sure to stay through tomorrow
    tire(u); b.mistCalled = true; b.weather = b.next = 'fog'; b.sure = true;
    text = note(b, t('{u} waves his feather fan, and a thick fog rolls over the field. It will hold through tomorrow.', { u: un(u) })); end(b); return { text, hits: [{ id: u.id, n: 0, word: 'Fog' }] };
  }
  if (kind === 'arrows') {                     // straw boats in the fog: the enemy shoots at shadows
    tire(u); b.arrows = u.side;
    text = note(b, t("{u}'s straw boats drift into the fog and come back bristling with a hundred thousand arrows. Your archers now strike harder, and the enemy's archers run short.", { u: un(u) })); end(b); return { text, hits: [{ id: u.id, n: 0, word: 'Arrows' }] };
  }
  const works = rnd() < chance(u, e, b, kind);
  if (!works) { hits.push({ id: e.id, n: 0, word: 'Failed' }); text = note(b, t(kind === 'fire' ? "{e} sees through {u}'s fire attack." : "{e} sees through {u}'s trick.", { e: un(e), u: un(u) })); } else if (kind === 'fire') {
    const wood = at(b, e.x, e.y) === 'f'; text = note(b, t("{u} sets fire to {e}'s camp!", { u: un(u), e: un(e) })); b.fires.push({ x: e.x, y: e.y, days: wood ? 3 : 2, gen: 0, born: b.day });
    hurt(b, e, (e.n * (wood ? 0.24 : 0.15) + u.int * 2) * (at(b, e.x, e.y) === 'g' ? 0.5 : 1), hits, 'Fire');
  } else { e.confused = true; hits.push({ id: e.id, n: 0, word: 'Confused' }); text = note(b, t("{e}'s soldiers are thrown into confusion.", { e: un(e) })); }
  u.hidden = false; tire(u); end(b);
  return { text, hits };
}
export const canDuel = (u, e) => !u.done && !u.dueled && !!u.o && !!e.o && !e.hidden && dist(u, e) === 1;
export function duel(b, u, e) {
  const hits = []; u.dueled = true; u.hidden = false; tire(u);
  if (e.war < u.war - 12 && rnd() < 0.6) { hurt(b, e, e.n * 0.08, hits, 'Refused'); deed({ k: 'duel', w: u.o, l: e.o, refused: true }); const text = note(b, t('{e} refuses to fight {u}. His soldiers lose heart.', { e: un(e), u: un(u) })); end(b); return { text, hits, duel: { a: u.id, b: e.id, refused: true, rounds: [] } }; }
  let p = 100, q = 100; const rounds = [], blow = (w, v) => Math.round((9 + rnd() * 20) * Math.pow(w / v, 2));
  while (p > 0 && q > 0 && rounds.length < 12) { q -= blow(u.war, e.war); if (q > 0) p -= blow(e.war, u.war); rounds.push([Math.max(0, p), Math.max(0, q)]); }
  const won = q <= 0 || p > q, w = won ? u : e, l = won ? e : u;
  deed({ k: 'duel', w: w.o, l: l.o, rounds: rounds.length });
  note(b, t('{w} defeats {l} in a duel after {n} rounds!', { w: un(w), l: un(l), n: rounds.length }));
  l.confused = !l.out; hurt(b, l, l.n * 0.4, hits, 'Defeated'); end(b);
  return { text: b.log[b.log.length - 1], hits, duel: { a: u.id, b: e.id, winner: w.id, rounds } };
}

// ---- turns
export function end(b) {
  if (b.winner) return b.winner;
  if (!live(b, 'd').length || live(b, 'a').some((u) => u.x === KEEP.x && u.y === KEEP.y)) b.winner = 'a'; else if (!live(b, 'a').length || b.day > SET.battleDays) b.winner = 'd';
  return b.winner;
}
export function endTurn(b) {                    // hands the field to the other side
  const hits = [];
  for (const u of live(b, b.turn)) { if (u.confused && u.done) u.confused = false; u.was = null; }
  if (b.turn === 'd') {
    b.day++;
    hits.spread = burnDay(b, hurt, hits);
  }
  b.turn = other(b.turn);
  for (const u of live(b, b.turn)) { u.moved = u.done = u.confused; }
  end(b);
  return hits;
}
const go = (b, u, k) => (k !== K(u.x, u.y) ? move(b, u, k % W, Math.floor(k / W)) : '');

/* One unit of the side whose turn it is acts; null when all have. Both the rival general and "Let the officers fight" use it. */
export function step(b) {
  const u = live(b, b.turn).find((q) => !q.done); if (!u || b.winner) return null;
  const foes = live(b, other(u.side)).filter((e) => sees(b, e, u.side)), hold = u.side === 'd', squares = reach(b, u), far = distances(b, KEEP);
  if (!hold && squares.has(K(KEEP.x, KEEP.y))) {
    const met = move(b, u, KEEP.x, KEEP.y); if (met) tire(u);
    return { text: met || note(b, t('{u} enters the palace!', { u: un(u) })), hits: [], id: u.id };
  }
  const palace = K(KEEP.x, KEEP.y), guard = hold && u.x === KEEP.x && u.y === KEEP.y;   // somebody guards the palace once the enemy is close
  if (hold && !guard && b.land[K(u.x, u.y)] !== 'g' && squares.has(palace) && (b.weather === 'fog' || foes.some((e) => far[K(e.x, e.y)] <= 9))) go(b, u, palace);
  if (guard || (u.x === KEEP.x && u.y === KEEP.y)) for (const k of [...squares.keys()]) if (k !== palace) squares.delete(k);
  const safe = [...squares.keys()].filter((k) => !burning(b, k % W, Math.floor(k / W)));   // nobody stops in the flames if he can help it
  if (safe.length) for (const k of [...squares.keys()]) if (!safe.includes(k)) squares.delete(k);
  if (u.o === 'zhouyu' && u.side !== b.player) {   // the rival's Zhou Yu: first the wind, then the fire
    // downwind of a square (north-west of it) none of his own men may stand near, or the fire would take them
    const safeToBurn = (e) => !live(b, u.side).some((q) => q.x <= e.x && q.y <= e.y && dist(q, e) <= 4);
    if (b.weather !== 'rain' && u.sp > 1 && !cannot(b, u, 'southeast') && foes.some((e) => dist(u, e) <= 7 && safeToBurn(e))) return { ...stratagem(b, u, 'southeast'), id: u.id };
    if (b.seCalled && b.wind === 4 && b.weather !== 'rain' && u.sp > 0) {
      const e = foes.filter((q) => !cannot(b, u, 'fire', q) && safeToBurn(q)).sort((p, q) => chance(u, q, b, 'fire') - chance(u, p, b, 'fire'))[0];
      if (e) return { ...stratagem(b, u, 'fire', e), id: u.id };
    }
  }
  if (u.sp > 0 && rnd() < 0.4) {
    const e = foes.filter((q) => dist(u, q) <= 3 && chance(u, q) > 0.4).sort((p, q) => q.n - p.n)[0];
    if (e) { const fire = !cannot(b, u, 'fire', e) && b.weather !== 'rain' && (e.confused || at(b, e.x, e.y) === 'f' || rnd() < 0.55); if (fire || !e.confused) return { ...stratagem(b, u, fire ? 'fire' : 'confuse', e), id: u.id }; }
  }
  const rival = foes.find((e) => canDuel(u, e) && u.war - e.war >= 8); if (rival && rnd() < 0.35) return { ...duel(b, u, rival), id: u.id };
  let best = null;
  for (const k of squares.keys()) {
    const p = { x: k % W, y: Math.floor(k / W) }, gate = at(b, p.x, p.y) === 'g';
    for (const e of foes) {
      if (!inRange(u, e, p)) continue;
      const n = expected(b, u, e), back = dist(p, e) === 1 && !e.confused ? (expected(b, e, u) * 0.55) / (1 + cover(b, u, p)) : 0;
      const v = n + (n >= e.n * 0.88 ? 900 : 0) - back * 0.8 + (hold && gate ? u.max * 0.25 : 0) - (hold && p.x < 11 ? u.max * 0.12 : 0) - (hold ? 0 : far[k] * 12);
      if (!best || v > best.v) best = { v, k, e };
    }
  }
  if (best && (!hold || best.v > 0)) {
    const met = go(b, u, best.k); if (inRange(u, best.e)) return { ...strike(b, u, best.e), id: u.id };
    tire(u); return { text: met, hits: [], id: u.id };
  }
  if (!hold) { const k = [...squares.keys()].sort((p, q) => far[p] - far[q])[0]; go(b, u, k); } else {   // an empty gate is filled
    const gate = [...squares.keys()].find((k) => b.land[k] === 'g'); if (gate != null && b.land[K(u.x, u.y)] !== 'g') go(b, u, gate);
  }
  tire(u);
  return { text: '', hits: [], id: u.id };
}
export function fightOut(b) { for (let i = 0; i < 2000 && !b.winner; i++) if (!step(b)) endTurn(b); if (!b.winner) b.winner = 'd'; }

// what is left, for season.settle: a quarter of the fallen find their way back
export function outcome(b) {
  const left = {}; for (const side of ['a', 'd']) { const n = count(live(b, side)); left[side] = n + (b.start[side] - n) * 0.25; }
  return { won: b.winner === 'a', left, beaten: b.units.filter((u) => u.out && u.o).map((u) => u.o) };
}
export const strength = (b, side) => count(live(b, side));
