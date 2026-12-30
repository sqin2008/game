/* The state of one game (G.s, plain JSON, saved after every change) and the orders a lord can give. */
import { LORDS, CITIES, NEAR, OFFICERS } from './data.js';
import { SET } from './settings.js';
import { t, nm } from './i18n.js';
import { deed } from './title.js';
import { thrones } from './wei.js';

export const G = { s: null, readOnly: false };
export const fmt = (n) => Math.round(n).toLocaleString('en');
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function rnd() {                       // seeded, kept in the save: a reload does not change the dice
  let t = (G.s.seed = (G.s.seed + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = (a) => a[Math.floor(rnd() * a.length)];

export function newGame(lord, seed = (Math.random() * 2 ** 31) | 0) {
  thrones(null);
  const s = { v: 1, lord, turn: 0, seed, lords: {}, cities: {}, officers: {}, ev: {}, visits: 0, news: [], report: null, queue: null, attack: null, battle: null, over: null, view: 'map', city: null, stats: { won: 0, lost: 0, taken: 0 } };
  for (const [id, l] of Object.entries(LORDS)) s.lords[id] = { gold: l.gold, food: l.food, alive: true };
  for (const [id, c] of Object.entries(CITIES)) s.cities[id] = { owner: c.owner, farms: c.farms, trade: c.trade, walls: c.walls, soldiers: c.soldiers, used: 0 };
  for (const [id, o] of Object.entries(OFFICERS)) s.officers[id] = { lord: o.lord || null, city: o.city, loyalty: o.loyalty, done: false, rewarded: false, gone: false };
  G.s = s;
  return s;
}
export function save() { if (!G.readOnly && G.s) forge.kv.setJSON('save', G.s); }
export function load() { const s = forge.kv.getJSON('save', null); return s && s.v === 1 ? s : null; }

// ---- looking things up (names in the person's language)
export const lordName = (id) => (id ? nm(LORDS[id]) : t('nobody'));
export const cityName = (id) => nm(CITIES[id]);
export const officerName = (id) => nm(OFFICERS[id]);
export const citiesOf = (lord) => Object.keys(G.s.cities).filter((c) => G.s.cities[c].owner === lord);
export const officersOf = (lord) => Object.keys(G.s.officers).filter((o) => G.s.officers[o].lord === lord && !G.s.officers[o].gone);
export const officersIn = (city) => officersOf(G.s.cities[city].owner).filter((o) => G.s.officers[o].city === city);
export const idleIn = (city) => officersIn(city).filter((o) => !G.s.officers[o].done);
export const freeIn = (city) => Object.keys(G.s.officers).filter((o) => { const q = G.s.officers[o]; return !q.lord && !q.gone && !q.held && q.city === city; });
export const ordersLeft = (city) => Math.min(idleIn(city).length, Math.max(0, SET.maxOrders - G.s.cities[city].used));
export const soldiersOf = (lord) => citiesOf(lord).reduce((n, c) => n + G.s.cities[c].soldiers, 0);
export const capacity = (city) => 4000 + G.s.cities[city].farms * 140;
export const year = () => SET.startYear + Math.floor(G.s.turn / 4);
export const isLord = (o) => !!LORDS[o];
export const mine = (city) => G.s.cities[city].owner === G.s.lord;
export function income(lord) {
  const cs = citiesOf(lord).map((c) => G.s.cities[c]);
  return { gold: Math.round(cs.reduce((n, c) => n + c.trade, 0) * SET.goldPerTrade - officersOf(lord).length * SET.officerPay),
    harvest: Math.round(cs.reduce((n, c) => n + c.farms, 0) * SET.foodPerFarm), eats: Math.round(soldiersOf(lord) * SET.foodPerSoldier) };
}

// ---- how strong an army is, for the comparison on the march form and for wars between rivals
export function power(officers, soldiers, walls = 0) {
  const top = officers.map((o) => OFFICERS[o]).sort((a, b) => b.lead - a.lead).slice(0, 5);
  const q = top.length ? top.reduce((n, o) => n + o.lead * 0.6 + o.war * 0.25 + o.int * 0.15, 0) / top.length : 35;
  return soldiers * (0.4 + q / 100) * (1 + walls / 300);
}
export const defence = (city) => power(officersIn(city), G.s.cities[city].soldiers, G.s.cities[city].walls);

// ---- orders. Each returns { ok, text }
const no = (text) => ({ ok: false, text });
const what_ = (w) => t(w === 'farms' ? 'farms' : w === 'trade' ? 'trade' : 'walls');
export const bestFor = (city, stat) => idleIn(city).sort((a, b) => OFFICERS[b][stat] - OFFICERS[a][stat])[0];
function check(city, cost) {
  const s = G.s, c = s.cities[city];
  if (!idleIn(city).length) return t('No officer here is free this season.');
  if (c.used >= SET.maxOrders) return t('{c} has given all its orders this season.', { c: cityName(city) });
  if (s.lords[c.owner].gold < cost) return t('Not enough gold: this costs {n}.', { n: cost });
  return '';
}
function spend(city, officer, cost) { const c = G.s.cities[city]; G.s.lords[c.owner].gold -= cost; c.used++; G.s.officers[officer].done = true; }

export function develop(city, what) {
  const why = check(city, SET.developCost); if (why) return no(why);
  const c = G.s.cities[city]; if (c[what] >= 100) return no(t("{c}'s {w} cannot grow any more.", { c: cityName(city), w: what_(what) }));
  const stat = what === 'walls' ? 'lead' : 'int', o = bestFor(city, stat);
  const add = Math.min(100 - c[what], Math.round(3 + OFFICERS[o][stat] / 16 + rnd() * 2));
  spend(city, o, SET.developCost); c[what] += add;
  return { ok: true, officer: o, text: t('{o} improved the {w} of {c} by {n}.', { o: officerName(o), w: what_(what), c: cityName(city), n: add }) };
}
export function recruit(city) {
  const why = check(city, SET.recruitCost); if (why) return no(why);
  const c = G.s.cities[city], room = capacity(city) - c.soldiers; if (room < 50) return no(t('{c} cannot house more soldiers. Better farms make room.', { c: cityName(city) }));
  const o = bestFor(city, 'lead'), add = Math.min(room, Math.round((700 + OFFICERS[o].lead * 11 + rnd() * 200) / 10) * 10);
  spend(city, o, SET.recruitCost); c.soldiers += add;
  return { ok: true, officer: o, text: t('{o} recruited {n} soldiers in {c}.', { o: officerName(o), n: fmt(add), c: cityName(city) }) };
}
export function search(city) {
  const why = check(city, 0); if (why) return no(why);
  const s = G.s, lord = s.cities[city].owner, o = bestFor(city, 'int'), free = freeIn(city);
  spend(city, o, 0);
  const seen = free.includes('zhugeliang') && (s.visits > 0 || free.length === 1 || rnd() < 0.6) ? 'zhugeliang' : pick(free.filter((f) => f !== 'zhugeliang')) || (free[0] ?? null);
  if (seen === 'zhugeliang') {
    s.visits++;
    if (s.visits < 3) return { ok: true, officer: o, text: t('Zhuge Liang is not at home in his thatched cottage. Visit again ({n} of 3).', { n: s.visits }) };
    join('zhugeliang', lord, city, 100); s.ev.visited = 1; deed({ k: 'find', o: 'zhugeliang', l: lord });
    return { ok: true, officer: o, joined: seen, text: t('After three visits, Zhuge Liang, the Sleeping Dragon, joins you!') };
  }
  if (seen && rnd() < 0.4 + OFFICERS[o].int / 220) {
    join(seen, lord, city, OFFICERS[seen].loyalty); deed({ k: 'find', o: seen, l: lord });
    return { ok: true, officer: o, joined: seen, text: t('{o} found {p}, who joins you!', { o: officerName(o), p: officerName(seen) }) };
  }
  if (rnd() < 0.5) { const g = 50 + Math.round(rnd() * 15) * 10; s.lords[lord].gold += g; return { ok: true, officer: o, text: t('{o} found no officer, but collected {n} gold in gifts.', { o: officerName(o), n: g }) }; }
  return { ok: true, officer: o, text: seen ? t('{o} heard that a gifted person lives near {c}. Search again.', { o: officerName(o), c: cityName(city) }) : t('{o} found nobody in {c}.', { o: officerName(o), c: cityName(city) }) };
}
export function join(o, lord, city, loyalty) { Object.assign(G.s.officers[o], { lord, city, loyalty: Math.round(loyalty), done: true, rewarded: false }); }

export function reward(o) {
  const s = G.s, q = s.officers[o];
  if (q.loyalty >= 100) return no(t('{o} is already fully loyal.', { o: officerName(o) }));
  if (q.rewarded) return no(t('{o} was already rewarded this season.', { o: officerName(o) }));
  if (s.lords[q.lord].gold < SET.rewardCost) return no(t('Not enough gold: a reward costs {n}.', { n: SET.rewardCost }));
  s.lords[q.lord].gold -= SET.rewardCost; const was = q.loyalty; q.loyalty = Math.min(100, q.loyalty + 8 + Math.round(rnd() * 5)); q.rewarded = true;
  return { ok: true, text: t('{o} is grateful: loyalty {a} → {b}.', { o: officerName(o), a: was, b: q.loyalty }) };
}
export function moveOfficer(o, to) {
  const s = G.s, q = s.officers[o];
  if (s.cities[to].owner !== q.lord) return no(t('Officers can only move to your own cities.'));
  if (q.city === to) return no(t('{o} is already in {c}.', { o: officerName(o), c: cityName(to) }));
  if (q.done) return no(t('{o} has already acted this season.', { o: officerName(o) }));
  q.city = to; q.done = true;
  return { ok: true, text: t('{o} moved to {c}.', { o: officerName(o), c: cityName(to) }) };
}
// what stops this march, or ''
export function marchProblem(from, to, officers, soldiers) {
  const s = G.s, c = s.cities[from], idle = idleIn(from);
  if (!NEAR[from].includes(to)) return t('Choose a city joined by a road.');
  if (c.used >= SET.maxOrders) return t('{c} has given all its orders this season.', { c: cityName(from) });
  if (!officers.length) return t('Choose at least one officer.');
  if (officers.length > 5) return t('At most 5 officers can march.');
  if (officers.some((o) => !idle.includes(o))) return t('An officer you chose is not free.');
  if (soldiers < 100) return t('Send at least 100 soldiers.');
  if (soldiers > c.soldiers) return t('{c} has only {n} soldiers.', { c: cityName(from), n: fmt(c.soldiers) });
  if (soldiers > officers.length * SET.officerLeads) return t('Each officer leads up to {n} soldiers. Send more officers.', { n: fmt(SET.officerLeads) });
  if (s.cities[to].owner !== c.owner && s.lords[c.owner].food < soldiers * SET.marchFood) return t('The army needs {n} food.', { n: fmt(soldiers * SET.marchFood) });
  return '';
}
export function transfer(from, to, officers, soldiers) {
  const s = G.s; s.cities[from].soldiers -= soldiers; s.cities[to].soldiers += soldiers; s.cities[from].used++;
  for (const o of officers) { s.officers[o].city = to; s.officers[o].done = true; }
  return { ok: true, text: t('{n} soldiers moved from {a} to {b}.', { n: fmt(soldiers), a: cityName(from), b: cityName(to) }) };
}
// the army leaves its city; the caller then fights it out
export function setOut(from, to, officers, soldiers) {
  const s = G.s, c = s.cities[from]; c.soldiers -= soldiers; c.used++;
  s.lords[c.owner].food -= Math.round(soldiers * SET.marchFood);
  for (const o of officers) s.officers[o].done = true;
}
