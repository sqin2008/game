/* What happens between two seasons: rival lords, who wins and loses cities, harvest, loyalty, the story. */
import { CITIES, NEAR, OFFICERS } from './data.js';
import { SET } from './settings.js';
import { G, rnd, pick, clamp, fmt, citiesOf, officersOf, officersIn, idleIn, freeIn, soldiersOf, capacity, power, defence, develop, recruit, join, setOut, transfer, marchProblem, isLord, income, lordName, cityName, officerName } from './game.js';
import { t, and, join as both } from './i18n.js';
import { deed } from './title.js';
import { wei, crown } from './wei.js';
import { capture, seasonPassed } from './captives.js';

const WEI_TURN = (220 - SET.startYear) * 4 + 3, SHU_TURN = (221 - SET.startYear) * 4 + 1, WU_TURN = (229 - SET.startYear) * 4 + 1;
// a lord's seat: his city with the most soldiers
const seat = (lord) => citiesOf(lord).sort((a, b) => G.s.cities[b].soldiers - G.s.cities[a].soldiers)[0];
// a new emperor: his officers gain loyalty, his treasury 500 gold
function enthrone(lord) {
  G.s.lords[lord].gold += 500;
  for (const o of officersOf(lord)) if (!isLord(o)) G.s.officers[o].loyalty = Math.min(100, G.s.officers[o].loyalty + 5);
}

const say = (text, tone = '') => G.s.news.push({ text, tone });

// ---------------------------------------------------------------- after a battle
function home(lord, near) {                    // where a beaten officer flees to
  const own = citiesOf(lord).filter((c) => c !== near); if (!own.length) return null;
  return NEAR[near].find((c) => own.includes(c)) || own[0];
}
function fate(o, at, captor, chance, lines) {  // a beaten officer: captured, or flees
  const q = G.s.officers[o], lord = q.lord, to = home(lord, at);
  if (!isLord(o) && rnd() < chance) {
    if (captor === G.s.lord) { capture(o, lord, at); lines.push(t('{o} was captured. Decide his fate.', { o: officerName(o) })); return; }   // the player decides (js/captives.js)
    if (rnd() < clamp((112 - q.loyalty) / 100, 0.08, 0.9)) { join(o, captor, at, 62 + rnd() * 20); deed({ k: 'yield', o, l: captor }); lines.push(t('{o} was captured and now serves {l}.', { o: officerName(o), l: lordName(captor) })); return; }
    lines.push(t('{o} was captured, refused to change sides, and was set free.', { o: officerName(o) }));
  }
  if (to) { q.city = to; q.done = true; } else if (isLord(o)) q.gone = true; else { q.lord = null; q.city = at; }
}
function fallen(lord) {                        // a lord without cities is out of the game
  if (!G.s.lords[lord].alive || citiesOf(lord).length) return;
  G.s.lords[lord].alive = false; G.s.officers[lord].gone = true; deed({ k: 'fall', l: lord });
  for (const o of officersOf(lord)) G.s.officers[o].lord = null;
  if (lord !== G.s.lord) say(t('{l} has lost every city. His house is no more.', { l: lordName(lord) }), 'good');
}
/* war: { from, to, lord, foe, officers }; won: did the attacker win; left: soldiers each side has left;
 * beaten: officers whose unit was routed. Returns lines for the result window. */
export function settle(war, won, left, beaten = []) {
  const s = G.s, lines = [], to = s.cities[war.to], me = s.lord, defenders = officersIn(war.to);
  if (won) {
    const flee = home(war.foe, war.to);
    const joined = Math.round(to.soldiers * SET.surrender);
    to.owner = war.lord; to.taken = s.turn; to.soldiers = Math.max(100, Math.round(left.a) + joined);
    if (war.lord === me) lines.push(t('{n} soldiers of the garrison join you.', { n: fmt(joined) }));
    to.used = SET.maxOrders;
    for (const k of ['farms', 'trade', 'walls']) to[k] = Math.round(to[k] * 0.9);
    for (const o of war.officers) { s.officers[o].city = war.to; s.officers[o].done = true; }
    if (flee) s.cities[flee].soldiers += Math.round(left.d * 0.6);
    for (const o of defenders) fate(o, war.to, war.lord, beaten.includes(o) ? 0.5 : 0.25, lines);
    say(t('{a} took {c} from {b}.', { a: lordName(war.lord), c: cityName(war.to), b: lordName(war.foe) }), war.lord === me ? 'good' : war.foe === me ? 'bad' : '');
    deed({ k: 'take', a: war.lord, b: war.foe, c: war.to });
    if (war.lord === me) s.stats.taken++;
    fallen(war.foe);
  } else {
    to.soldiers = Math.max(100, Math.round(left.d)); deed({ k: 'hold', a: war.lord, b: war.foe, c: war.to });
    const back = s.cities[war.from]; if (back.owner === war.lord) back.soldiers += Math.round(left.a);
    for (const o of war.officers) if (beaten.includes(o)) fate(o, war.to, war.foe, 0.2, lines);
    say(t('{b} held {c} against {a}.', { b: lordName(war.foe), c: cityName(war.to), a: lordName(war.lord) }), war.foe === me ? 'good' : war.lord === me ? 'bad' : '');
  }
  if (war.lord === me || war.foe === me) s.stats[(war.lord === me) === won ? 'won' : 'lost']++;
  for (const l of lines) say(l);
  judge();
  return lines;
}
export function judge() {
  const n = citiesOf(G.s.lord).length;
  if (!n) G.s.over = 'lost'; else if (n === Object.keys(CITIES).length) G.s.over = 'won';
  return G.s.over;
}
// a war nobody watches
export function quickWar(war, soldiers) {
  const c = G.s.cities[war.to], r = (power(war.officers, soldiers) / Math.max(1, defence(war.to))) * (0.82 + rnd() * 0.36);
  const cost = clamp(0.45 / Math.pow(r > 1 ? r : 1 / r, 1.1), 0.08, 0.5);
  if (r > 1) settle(war, true, { a: soldiers * (1 - cost), d: c.soldiers * 0.4 }); else settle(war, false, { a: soldiers * 0.5, d: c.soldiers * (1 - cost) });
}

// ---------------------------------------------------------------- one rival lord's season. Returns an attack on the player, or null
export function rival(lord) {
  const s = G.s, me = s.lords[lord]; if (!me.alive) return null;
  const front = (c) => NEAR[c].some((n) => s.cities[n].owner !== lord);
  // officers and soldiers go where the danger is
  for (const c of citiesOf(lord)) {
    if (!idleIn(c).length && front(c)) { const from = citiesOf(lord).find((q) => idleIn(q).length > 2); if (from) { const o = idleIn(from).find((q) => !isLord(q)); if (o) s.officers[o].city = c; } }
    if (!front(c) && s.cities[c].soldiers > 2500) {
      const to = NEAR[c].filter((n) => s.cities[n].owner === lord).sort((a, b) => front(b) - front(a) || rnd() - 0.5)[0], o = idleIn(c).filter((q) => !isLord(q)).slice(0, 1);
      if (to && o.length) transfer(c, to, o, Math.round(s.cities[c].soldiers * 0.6));
    }
  }
  for (const c of citiesOf(lord)) {
    const q = s.cities[c];
    for (let i = 0; i < 2 && me.gold > SET.recruitCost; i++) {
      const fed = me.food > soldiersOf(lord) * SET.foodPerSoldier * 2;
      if (front(c) && fed && q.soldiers < capacity(c) * 0.92) recruit(c); else if (q.farms < 85 || q.trade < 85 || q.walls < 70) develop(c, q.farms <= q.trade && q.farms < 85 ? 'farms' : q.trade < 85 ? 'trade' : 'walls');
    }
    const free = freeIn(c).filter((o) => o !== 'zhugeliang' || s.turn > 12);
    if (free.length && rnd() < 0.18) { const o = pick(free); join(o, lord, c, OFFICERS[o].loyalty); deed({ k: 'find', o, l: lord }); say(t('{o} entered the service of {l}.', { o: officerName(o), l: lordName(lord) })); }
  }
  for (const o of officersOf(lord)) if (s.officers[o].loyalty < 70 && me.gold > 500) { me.gold -= SET.rewardCost; s.officers[o].loyalty += 10; }
  // the most promising attack
  let best = null;
  for (const c of citiesOf(lord)) {
    const q = s.cities[c], send = Math.round(q.soldiers * 0.82), who = officersIn(c).sort((a, b) => OFFICERS[b].lead - OFFICERS[a].lead).slice(0, 5);
    if (send < 3000 || !who.length) continue;
    for (const o of who) s.officers[o].done = false;
    q.used = 0;
    for (const tt of NEAR[c]) {
      const foe = s.cities[tt].owner; if (foe === lord || (foe === s.lord && (s.turn < SET.peaceSeasons || s.turn - (s.ev.raid ?? -99) < SET.raidEvery + [0, 1, 0, -2][SET.aggression]))) continue;
      if (s.turn - (s.cities[tt].taken ?? -99) < SET.quietSeasons) continue;
      const n = Math.min(send, who.length * SET.officerLeads); if (marchProblem(c, tt, who, n)) continue;
      const r = (power(who, n) / Math.max(1, defence(tt))) * (foe === s.lord ? 0.88 : 0.9 + Math.min(0.25, s.turn * 0.008)); if (s.turn > 0 && r > (best ? best.r : 1.1)) best = { r, from: c, to: tt, lord, foe, officers: who, soldiers: n };
    }
  }
  if (!best || rnd() > [0, 0.25, 0.45, 0.75][SET.aggression] + (best.r > 2 ? 0.2 : 0)) return null;
  const { soldiers, r, ...war } = best;
  setOut(war.from, war.to, war.officers, soldiers);
  if (war.foe === s.lord) { s.ev.raid = s.turn; return { ...war, soldiers }; }
  quickWar(war, soldiers);
  return null;
}

// ---------------------------------------------------------------- the new season
export function turnSeason() {
  const s = G.s; s.turn++;
  const autumn = s.turn % 4 === 2;
  for (const lord of Object.keys(s.lords)) {
    const L = s.lords[lord]; if (!L.alive) continue;
    const i = income(lord), me = lord === s.lord;
    L.gold = Math.max(0, L.gold + i.gold); if (autumn) L.food += i.harvest; L.food -= i.eats;
    if (me) { say(t("Taxes less your officers' pay: {n} gold.", { n: `${i.gold >= 0 ? '+' : ''}${fmt(i.gold)}` }), i.gold >= 0 ? 'good' : 'bad'); if (autumn) say(t('The autumn harvest: +{n} food.', { n: fmt(i.harvest) }), 'good'); say(t('Your soldiers ate {n} food.', { n: fmt(i.eats) })); }
    if (L.food < 0) { L.food = 0; for (const c of citiesOf(lord)) s.cities[c].soldiers = Math.round(s.cities[c].soldiers * 0.85); if (me) say(t('There is not enough food! Soldiers are deserting.'), 'bad'); }
    for (const o of officersOf(lord)) {
      const q = s.officers[o]; q.done = false; q.rewarded = false;
      if (isLord(o) || q.loyalty >= 97) continue;
      q.loyalty = Math.max(0, q.loyalty - (rnd() < 0.5 ? 1 : 0) - (L.gold === 0 ? 3 : 0));
      if (q.loyalty < 45 && rnd() < 0.3) { q.lord = null; if (me) say(t('{o} was unhappy and left you.', { o: officerName(o) }), 'bad'); } else if (me && q.loyalty < 60) say(t('{o} is unhappy (loyalty {n}). A reward would help.', { o: officerName(o), n: q.loyalty }), 'bad');
    }
  }
  for (const c of Object.values(s.cities)) c.used = 0;
  seasonPassed(say);
  return story();
}

const once = (id) => (G.s.ev[id] ? false : (G.s.ev[id] = 1));
const ev = (zh, title, text, c) => ({ zh, title: t(title), text, c });
function story() {
  const s = G.s, tn = s.turn, alive = (l) => s.lords[l].alive, you = (l) => l === s.lord;
  if (tn >= WEI_TURN && alive('caocao') && !s.ev.wei) {       // winter of AD 220, or the next season for a game already past it
    s.ev.wei = tn; wei(true); s.lords.caocao.gold += 500;
    for (const o of officersOf('caocao')) if (!isLord(o)) s.officers[o].loyalty = Math.min(100, s.officers[o].loyalty + 5);
    const yours = you('caocao') ? t('Your officers receive new titles: their loyalty rises, and 500 gold fills your treasury.') : you('liubei') ? t('You are of the house of Han, and will never bow to him.') : t('From beyond the Yangtze you watch and wait.');
    return ev('曹丕代汉', 'Cao Pi takes the throne', both(t('Cao Cao is dead. His son Cao Pi has received the throne from the last Han emperor and named his dynasty Wei. After four hundred years, the Han is no more.'), yours));
  }
  if (tn >= SHU_TURN && s.ev.wei && tn > s.ev.wei && alive('liubei') && !s.ev.shu) {   // summer of AD 221
    s.ev.shu = tn; crown('liubei', true); enthrone('liubei');
    const yours = you('liubei') ? t('Your officers receive new titles: their loyalty rises, and 500 gold fills your treasury.') : you('caocao') ? t('Liu Bei calls himself the true heir of Han and sets his throne against yours.') : t('Liu Bei sends an envoy: will you join him against Wei?');
    return ev('先主称帝', 'Liu Bei takes the throne', both(t('Word came that Cao Pi had put the Han emperor to death. In {c}, Liu Bei, of the imperial blood, took the throne to carry on the house of Han, and named his era Zhangwu.', { c: cityName(seat('liubei')) }), yours), seat('liubei'));
  }
  if (tn >= WU_TURN && s.ev.wei && alive('sunquan') && !s.ev.wu) {                    // summer of AD 229
    s.ev.wu = tn; crown('sunquan', true); enthrone('sunquan');
    const three = s.ev.shu && alive('liubei') && alive('caocao') ? t('Three emperors now divide the realm.') : '';
    const yours = you('sunquan') ? t('Your officers receive new titles: their loyalty rises, and 500 gold fills your treasury.') : you('caocao') ? t('Another rebel has dared to call himself emperor.') : t('Your ministers are angry, but Wei is the greater enemy.');
    return ev('孙权称帝', 'Sun Quan takes the throne', both(t('Yellow dragons were seen on the river. In {c}, Sun Quan took the throne as Emperor of Wu and named his era Yellow Dragon.', { c: cityName(seat('sunquan')) }), three, yours), seat('sunquan'));
  }
  if (tn >= 1 && s.officers.zhugeliang.lord === null && mineXinye() && once('dragon')) return ev('卧龙', 'The Sleeping Dragon', t('Travellers near Xinye speak of a young scholar, Zhuge Liang, in a thatched cottage. "Win the Sleeping Dragon, and the realm is within reach." Search in Xinye: he must be visited three times.'));
  if (s.ev.visited && once('visits')) return ev('三顾茅庐', 'Three Visits to the Cottage', t('Through wind and snow you came three times. Zhuge Liang unrolls a map: "The north has heaven\'s time, the south has the land\'s advantage. You must win the hearts of the people."'));
  if (tn >= 2 && alive('caocao') && alive('yuanshao') && s.cities.ye.owner === 'yuanshao' && once('guandu')) {
    s.cities.ye.soldiers = Math.round(s.cities.ye.soldiers * 0.65); s.lords.yuanshao.food = Math.round(s.lords.yuanshao.food * 0.5);
    return ev('官渡之战', 'The Battle of Guandu', both(t("Raiders burned Yuan Shao's grain at Wuchao. A third of the army at Ye is gone, and half his food."), you('caocao') ? t('The road north lies open to you.') : t('Cao Cao looks north.')));
  }
  if (tn >= 6 && tn % 4 === 3 && alive('caocao') && alive('sunquan') && citiesOf('caocao').length >= 5 && once('redcliffs')) {
    const south = citiesOf('caocao').sort((a, b) => CITIES[b].y - CITIES[a].y).slice(0, 2);
    for (const c of south) s.cities[c].soldiers = Math.round(s.cities[c].soldiers * 0.6);
    return ev('赤壁之战', 'Red Cliffs', t("An east wind rose in midwinter, and Huang Gai's fire ships drifted into Cao Cao's fleet. The river burned all night. Cao Cao lost four soldiers in ten at {c}.", { c: and(south.map(cityName)) }));
  }
  const c = pick(citiesOf(s.lord)); if (!c) return null;
  const roll = rnd(), q = s.cities[c];
  if (roll < 0.1) { q.farms = Math.max(5, q.farms - 8); return ev('洪水', 'Flood', t('Heavy rain flooded the fields of {c}. Its farms fell by 8.', { c: cityName(c) }), c); }
  if (roll < 0.2) { s.lords[s.lord].gold += 200; return ev('商队', 'A caravan from the west', t('Merchants on the silk road stopped in {c}. You gained 200 gold.', { c: cityName(c) }), c); }
  if (roll < 0.3) { q.soldiers += 600; return ev('义勇', 'Volunteers', t('600 volunteers came to {c} to follow your banner.', { c: cityName(c) }), c); }
  return ev('天下大势', 'The realm', t(['"The realm, long divided, must unite; long united, must divide."', 'Smoke rises from the beacon towers, and every road carries soldiers.', 'In the tea houses people ask one question: who will bring peace?'][tn % 3]));
}
const mineXinye = () => G.s.cities.xinye.owner === G.s.lord;
