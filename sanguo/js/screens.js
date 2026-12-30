/* The screens other than the battle, each a function that gives its HTML from G.s. */
import { CITIES, LORDS, NEAR, OFFICERS, SEASONS, TYPES } from './data.js';
import { SET } from './settings.js';
import { G, fmt, clamp, citiesOf, officersOf, officersIn, idleIn, ordersLeft, soldiersOf, capacity, income, mine, power, defence, marchProblem, cityName, lordName, isLord, load, year } from './game.js';
import { face, portrait } from './art.js';
import { mapSVG } from './map.js';
import { t, n1, nm, full, cv, zh, join } from './i18n.js';
import { eraYear, courtAt, hanNum } from './era.js';
import { thrones } from './wei.js';
import { POEMS } from './poems.js';
import { captives } from './captives.js';
import { bioHTML } from './card.js';
import { sceneStyle, epithet } from './cityscene.js';

export const flag = (lord) => `<i class="flag" style="background:${lord ? LORDS[lord].color : '#777'}">${lord ? cv(LORDS[lord].flag) : '?'}</i>`;
const bar = (n, max = 100) => `<span class="meter"><i style="width:${clamp((n / max) * 100, 0, 100)}%"></i></span>`;
const season = (turn) => t(SEASONS[turn % 4]);
// the date: "AD 200, Spring 春" in English; in Chinese by the era name of the player's court, 建安五年 春
export const dateOf = (y, turn, lord, s = G.s) => t('AD {y}, {s}', { y, s: season(turn), e: eraYear(y, lord, courtAt(s, y, turn, lord)) });
export const when = () => dateOf(year(), G.s.turn, G.s.lord);
const typeName = (o) => t(TYPES[OFFICERS[o].unit].name);
const low = (s) => (zh() ? s : s.toLowerCase());

// ---------------------------------------------------------------- choose your lord
export function chooseScreen(ui) {
  thrones(null);                                  // the lords as they stand in AD 200
  const kept = load(), L = LORDS[ui.lord];
  const row = (id) => { const cs = Object.keys(CITIES).filter((c) => CITIES[c].owner === id), os = Object.values(OFFICERS).filter((o) => o.lord === id);
    return `<button class="lord${ui.lord === id ? ' on' : ''}" data-act="lord" data-id="${id}" aria-pressed="${ui.lord === id}" style="--c:${LORDS[id].color}"><img src="${portrait(id)}" alt=""><b>${zh() ? cv(LORDS[id].zh) : `${LORDS[id].name} ${LORDS[id].zh}`}</b><em>${t(LORDS[id].play)}</em>
      <span>${t(LORDS[id].about)}</span><dl><dt>${t('Cities')}</dt><dd>${cs.map((c) => nm(CITIES[c])).join(t(', '))}</dd><dt>${t('Officers')}</dt><dd>${os.length}${t(': ')}${os.filter((o) => o.id !== id).slice(0, 4).map(nm).join(t(', '))}…</dd><dt>${t('Soldiers')}</dt><dd>${fmt(cs.reduce((n, c) => n + CITIES[c].soldiers, 0))}</dd></dl></button>`; };
  return `<section class="choose"><h1>${t('Who will unite China?')}</h1><p>${t('The year is {y}. The Han dynasty is falling, and seven lords divide the realm. Take all {n} cities to win.', { y: SET.startYear, e: eraYear(SET.startYear), n: Object.keys(CITIES).length })}</p>
    <div class="lords">${['liubei', 'caocao', 'sunquan'].map(row).join('')}</div>
    <div class="row mid"><button class="main" data-act="begin">${t('Begin as {l}', { l: nm(L) })}</button>${kept && !kept.over ? `<button data-act="continue">${t('Continue saved game')}</button><small>${kept.ev.wei && kept.lord === 'caocao' ? nm({ name: 'Cao Pi', zh: '曹丕' }) : lordName(kept.lord)}${zh() ? '，' : ', '}${dateOf(SET.startYear + Math.floor(kept.turn / 4), kept.turn, kept.lord, kept)}</small>` : ''}</div></section>`;
}

// ---------------------------------------------------------------- the map
export function mapScreen(ui) {
  const s = G.s, own = citiesOf(s.lord), p = ui.picked && s.cities[ui.picked] ? ui.picked : null, c = p && s.cities[p];
  return `<section class="split map-screen"><div class="pane mapbox">${mapSVG(p)}</div><aside class="pane side">
    <h2>${t('Your cities')} <small>${t('{a} of {b}', { a: own.length, b: Object.keys(CITIES).length })}</small></h2>
    <table class="list"><thead><tr><th>${t('City')}</th><th class="n">${t('Soldiers')}</th><th class="n">${t('Orders left')}</th></tr></thead><tbody>${own.map((id) => `<tr data-act="city" data-id="${id}" tabindex="0" title="${t('Give orders in {c}', { c: cityName(id) })}"><td>${full(CITIES[id])}</td><td class="n">${fmt(s.cities[id].soldiers)}</td><td class="n">${ordersLeft(id) ? `<b class="pip">${ordersLeft(id)}</b>` : '–'}</td></tr>`).join('')}</tbody></table>
    ${c && !mine(p) ? `<h2>${full(CITIES[p])} <small>${flag(c.owner)} ${lordName(c.owner)}</small></h2><dl class="facts"><dt>${t('Soldiers')}</dt><dd>${fmt(c.soldiers)}</dd><dt>${t('Walls')}</dt><dd>${c.walls}</dd><dt>${t('Farms, trade')}</dt><dd>${c.farms}, ${c.trade}</dd></dl>
      <div class="faces">${officersIn(p).map((o) => `<span title="${t('{o}: war {w}, intellect {i}, leadership {d}', { o: nm(OFFICERS[o]), w: OFFICERS[o].war, i: OFFICERS[o].int, d: OFFICERS[o].lead })}">${face(o, 34, c.owner)}<small>${nm(OFFICERS[o])}</small></span>`).join('') || `<small>${t('No officers')}</small>`}</div>
      <div class="row">${NEAR[p].filter(mine).map((f) => `<button data-act="plan" data-from="${f}" data-to="${p}">${t('Attack from {c}', { c: cityName(f) })}</button>`).join('') || `<small class="muted">${t('None of your cities has a road to it.')}</small>`}</div>`
    : `<p class="tip">${t('Click one of your cities to give its orders for this season, or another lord’s city to look at it. When you are done, end the season.')}</p>`}
    <h2>${t('Lords of the realm')}</h2><table class="list still"><tbody>${Object.keys(LORDS).filter((l) => s.lords[l].alive).sort((a, b) => citiesOf(b).length - citiesOf(a).length).map((l) => `<tr><td>${flag(l)} ${lordName(l)}${l === s.lord ? ` <small>${t('(you)')}</small>` : ''}</td><td class="n">${n1(citiesOf(l).length, '{n} city', '{n} cities')}</td><td class="n">${fmt(soldiersOf(l))}</td></tr>`).join('')}</tbody></table></aside></section>`;
}

// ---------------------------------------------------------------- a city
export function marchForm(ui, id) {             // what the march form holds, put right when the city or its officers changed
  const s = G.s, idle = idleIn(id), m = ui.march;
  if (!m || m.from !== id) ui.march = { from: id, to: NEAR[id].filter((c) => !mine(c)).sort((a, b) => defence(a) - defence(b))[0] || NEAR[id][0], officers: idle.slice().sort((a, b) => OFFICERS[b].lead - OFFICERS[a].lead).slice(0, 3), soldiers: null };
  const f = ui.march; f.officers = f.officers.filter((o) => idle.includes(o));
  f.max = Math.min(s.cities[id].soldiers, Math.max(1, f.officers.length) * SET.officerLeads); if (f.soldiers == null) f.soldiers = Math.round((f.max * 0.8) / 100) * 100;
  f.soldiers = clamp(f.soldiers, 0, f.max);
  return f;
}
export function marchNumbers(f) {
  const s = G.s, foe = !mine(f.to), us = power(f.officers, f.soldiers), them = defence(f.to), r = us / Math.max(1, them), why = marchProblem(f.from, f.to, f.officers, f.soldiers);
  return `${foe ? `<div class="versus"><div><b>${fmt(us)}</b><small>${t('your strength')}</small></div><span class="scale"><i style="width:${(us / (us + them)) * 100}%"></i></span><div><b>${fmt(them)}</b><small>${t('theirs, behind walls')}</small></div></div><p class="verdict">${join(t(r > 1.5 ? 'You should win.' : r > 1.05 ? 'You have the edge.' : r > 0.75 ? 'An even fight. Good tactics will decide it.' : 'They are much stronger.'), t('The march needs {n} food.', { n: fmt(f.soldiers * SET.marchFood) }))}</p>` : `<p class="verdict">${t('{c} is yours: the army will be stationed there.', { c: cityName(f.to) })}</p>`}
    <div class="row"><button class="main" data-act="march" ${why ? 'disabled' : ''}>${foe ? `⚔ ${t('Attack')}` : t('Move army')}</button><small class="${why ? 'bad' : 'muted'}">${why || (foe ? t('Leaves {n} soldiers in {c}', { n: fmt(s.cities[f.from].soldiers - f.soldiers), c: cityName(f.from) }) : '')}</small></div>`;
}
export function cityScreen(ui) {
  const s = G.s, id = s.city, c = s.cities[id], left = ordersLeft(id), gold = s.lords[s.lord].gold, f = marchForm(ui, id), idle = idleIn(id);
  const order = (act, kind, label, note, cost, off) => `<button class="order" data-act="${act}" data-kind="${kind}" ${!left || gold < cost || off ? 'disabled' : ''}><b>${t(label)}</b><small>${t(note)}</small><em>${cost ? t('{n} gold', { n: cost }) : t('free')}</em></button>`;
  const stat = (label, v, note, max) => `<div class="stat"><small>${label}</small><b>${fmt(v)}</b>${bar(v, max)}<small>${note}</small></div>`;
  const lab = (en, ch) => (zh() ? cv(ch) : `${en} ${ch}`);
  return `<section class="city"><header class="pane cityhead" style="--c:${LORDS[s.lord].color}"><i class="scene" data-scene="${id}:${s.turn % 4}" style="${sceneStyle(id, s.turn % 4)}" data-act="painting" data-id="${id}" title="${t('See the whole painting')}" aria-hidden="true"></i>
      <div class="ctop"><button data-act="view" data-view="map" title="${t('Back to the map')} (Esc)">← ${t('Back to the map')}</button><span class="grow"></span>
      ${citiesOf(s.lord).length > 1 ? `<label class="goto">${t('City')} <select data-in="goto">${citiesOf(s.lord).map((q) => `<option value="${q}" ${q === id ? 'selected' : ''}>${cityName(q)}</option>`).join('')}</select></label>` : ''}</div>
      <div class="plaque"><span class="cbanner">${cv(LORDS[s.lord].flag)}</span><div><h1>${zh() ? cv(CITIES[id].zh) : `${CITIES[id].name} <span>${CITIES[id].zh}</span>`}</h1><p class="epithet">${epithet(id)}</p>
      <p class="orders">${lordName(s.lord)}${zh() ? '　' : ' · '}${left ? `<b class="pip">${left}</b> ${n1(left, 'order left this season', 'orders left this season')}` : t('No orders left this season')}</p></div></div>
      <button class="seeall" data-act="painting" data-id="${id}">⤢ ${t('See the whole painting')}</button></header>
    <div class="stats">${stat(lab('Farms', '农田'), c.farms, t('{n} food every autumn', { n: fmt(c.farms * SET.foodPerFarm) }))}${stat(lab('Trade', '商业'), c.trade, t('{n} gold a season', { n: fmt(c.trade * SET.goldPerTrade) }))}${stat(lab('Walls', '城防'), c.walls, t('protects the defenders'))}${stat(lab('Soldiers', '兵力'), c.soldiers, t('room for {n}', { n: fmt(capacity(id)) }), capacity(id))}</div>
    <div class="citygrid"><div class="pane"><h2>${t('Orders')}</h2><div class="ordersgrid">
      ${order('develop', 'farms', 'Build farms', 'More food each autumn', SET.developCost, c.farms >= 100)}${order('develop', 'trade', 'Build trade', 'More gold each season', SET.developCost, c.trade >= 100)}${order('develop', 'walls', 'Build walls', 'Stronger gates in battle', SET.developCost, c.walls >= 100)}
      ${order('recruit', '', 'Recruit soldiers', 'About 1,500 new soldiers', SET.recruitCost, capacity(id) - c.soldiers < 50)}${order('search', '', 'Search for officers', 'Someone gifted may live here', 0)}</div>
      <p class="tip">${t('Each order is carried out by your best free officer, who then rests until next season.')}</p>
      <h2>${t('Officers here')}</h2><table class="list still"><thead><tr><th></th><th>${t('Name')}</th><th class="n">${t('War')}</th><th class="n">${t('Int')}</th><th class="n">${t('Lead')}</th><th>${t('Unit')}</th><th></th></tr></thead><tbody>${officersIn(id).map((o) => { const q = OFFICERS[o]; return `<tr data-act="card" data-id="${o}" tabindex="0"><td>${face(o, 26)}</td><td>${zh() ? cv(q.zh) : `${q.name} ${q.zh}`}</td><td class="n">${q.war}</td><td class="n">${q.int}</td><td class="n">${q.lead}</td><td>${typeName(o)}</td><td>${idle.includes(o) ? t('Free') : `<span class="muted">${t('Resting')}</span>`}</td></tr>`; }).join('') || `<tr><td colspan="7">${t('No officers. Move one here from the Officers screen.')}</td></tr>`}</tbody></table></div>
    <div class="pane march"><h2>${t('March')}</h2><label class="field">${t('Target city')} <select data-in="to">${NEAR[id].map((q) => `<option value="${q}" ${q === f.to ? 'selected' : ''}>${cityName(q)}${t(': ')}${mine(q) ? t('yours') : lordName(s.cities[q].owner)}${zh() ? '，' : ', '}${t('{n} soldiers', { n: fmt(s.cities[q].soldiers) })}</option>`).join('')}</select></label>
      <div class="field">${t('Officers')} <small class="muted">${t('up to 5')}</small></div><div class="chips">${idle.map((o) => `<label class="chip"><input type="checkbox" data-in="officer" value="${o}" ${f.officers.includes(o) ? 'checked' : ''}>${face(o, 30)}<span>${nm(OFFICERS[o])}<small>${typeName(o)}${t(', lead {n}', { n: OFFICERS[o].lead })}</small></span></label>`).join('') || `<small class="muted">${t('Every officer here is resting until next season.')}</small>`}</div>
      <label class="field">${t('Soldiers')} <input type="range" data-in="soldiers" min="0" max="${f.max}" step="${f.max > 1000 ? 100 : 1}" value="${f.soldiers}"><output>${fmt(f.soldiers)}</output></label><div id="numbers">${marchNumbers(f)}</div></div></div></section>`;
}

// ---------------------------------------------------------------- officers
const prisonList = () => { const l = captives(); return l.length ? `<h3 class="prison">${t('Prisoners')}</h3><table class="list"><tbody>${l.map((c) => { const p = OFFICERS[c.o]; return `<tr><td>${face(c.o, 26, c.from)}</td><td>${zh() ? cv(p.zh) : `${p.name} ${p.zh}`}</td><td>${t('of {l}', { l: lordName(c.from) })}</td><td>${t('held in {c}', { c: cityName(c.city) })}</td><td class="n">${t('Loyalty')} ${G.s.officers[c.o].loyalty}</td><td><button data-act="captive" data-id="${c.o}">${t('Decide his fate')}</button></td></tr>`; }).join('')}</tbody></table>` : ''; };
const COLS = [['name', 'Name'], ['war', 'War'], ['int', 'Intellect'], ['lead', 'Leadership'], ['loyalty', 'Loyalty'], ['unit', 'Unit'], ['city', 'City']];
export function officersScreen(ui) {
  const s = G.s, by = ui.sort || { key: 'lead', down: true }, val = (o) => (by.key === 'loyalty' ? s.officers[o].loyalty : by.key === 'city' ? cityName(s.officers[o].city) : by.key === 'name' ? nm(OFFICERS[o]) : by.key === 'unit' ? typeName(o) : OFFICERS[o][by.key]);
  const list = officersOf(s.lord).sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'string' ? x.localeCompare(y, zh() ? 'zh' : 'en') : x < y ? -1 : x > y ? 1 : 0) * (by.down ? -1 : 1); });
  if (!list.includes(ui.officer)) ui.officer = list[0];
  const o = ui.officer, q = s.officers[o], d = OFFICERS[o], cities = citiesOf(s.lord).filter((c) => c !== q?.city);
  return `<section class="split officers"><div class="pane scroll"><table class="list"><thead><tr><th></th>${COLS.map(([k, l]) => `<th class="${typeof OFFICERS.liubei[k] === 'number' ? 'n' : ''}"><button data-act="sort" data-key="${k}">${t(l)}${by.key === k ? (by.down ? ' ▾' : ' ▴') : ''}</button></th>`).join('')}<th></th></tr></thead>
    <tbody>${list.map((i) => { const p = OFFICERS[i], z = s.officers[i]; return `<tr data-act="officer" data-id="${i}" tabindex="0" class="${i === o ? 'on' : ''}"><td>${face(i, 26)}</td><td>${zh() ? cv(p.zh) : `${p.name} ${p.zh}`}</td><td class="n">${p.war}</td><td class="n">${p.int}</td><td class="n">${p.lead}</td><td class="n ${z.loyalty < 60 ? 'bad' : ''}">${z.loyalty}</td><td>${typeName(i)}</td><td>${cityName(z.city)}</td><td>${z.done ? `<span class="muted">${t('Resting')}</span>` : t('Free')}</td></tr>`; }).join('')}</tbody></table><p class="muted keyhint">${t('↑ ↓ to choose an officer, Enter for his large portrait. In the large portrait, ← → step through the list.')}</p>${prisonList()}</div>
    <aside class="pane side">${o ? `<div class="bio"><img data-o="${o}" src="${portrait(o)}" alt=""><h1>${full(d)}</h1><p>${isLord(o) ? t('Your lord, in {c}', { c: cityName(q.city) }) : t('Serves {l} in {c}', { l: lordName(s.lord), c: cityName(q.city) })}</p>${bioHTML(o)}</div>
      ${[['War', d.war, 'duels and attack'], ['Intellect', d.int, 'stratagems, farms, trade, searching'], ['Leadership', d.lead, 'attack, defence, recruiting'], ['Loyalty', q.loyalty, isLord(o) ? 'always loyal' : 'below 45, officers may leave']].map(([l, v, n]) => `<div class="stat"><small>${t(l)}${t(': ')}${t(n)}</small><b>${v}</b>${bar(v)}</div>`).join('')}
      <p>${t('Leads <b>{a}</b>, strong against {b}.', { a: low(typeName(o)), b: low(t(TYPES[TYPES[d.unit].beats].name)) })}</p>
      <div class="row"><button class="main" data-act="reward" ${isLord(o) || q.loyalty >= 100 || q.rewarded || s.lords[s.lord].gold < SET.rewardCost ? 'disabled' : ''}>${t('Reward with {n} gold', { n: SET.rewardCost })}</button></div>
      <div class="row"><label>${t('Move to another city')} <select id="moveto" ${cities.length && !q.done ? '' : 'disabled'}>${cities.map((c) => `<option value="${c}">${cityName(c)}</option>`).join('')}</select></label><button data-act="moveofficer" ${cities.length && !q.done ? '' : 'disabled'}>${t('Move')}</button></div>${q.done ? `<small class="muted">${t('Resting until next season.')}</small>` : ''}` : `<p>${t('You have no officers.')}</p>`}
      <div class="row"><button data-act="view" data-view="map">← ${t('Back to the map')}</button></div></aside></section>`;
}

// the closing poem of each lord who fell
export function elegies(fell) {
  const poem = (l) => POEMS[l === 'caocao' && G.s.ev.wei ? 'wei' : l];
  return (fell || []).filter(poem).map((l) => `<figure class="elegy"><figcaption>${t('{l} has fallen. A later poet wrote:', { l: lordName(l) })}</figcaption>${zh() ? [0, 2].map((k) => `<p>${cv(poem(l).zh[k])}，${cv(poem(l).zh[k + 1])}。</p>`).join('') : poem(l).en.map((x) => `<p>${x}</p>`).join('')}</figure>`).join('');
}

// ---------------------------------------------------------------- the season report
export function reportScreen() {
  const s = G.s, r = s.report || { lines: [], event: null }, i = income(s.lord), n = citiesOf(s.lord).length, all = Object.keys(CITIES).length;
  const head = s.over === 'won' ? ['天下一统', t('The realm is united!'), t('Every city flies the banner of {l}. After {n} seasons of war there is peace under heaven.', { l: lordName(s.lord), n: s.turn })] : s.over === 'lost' ? ['国破', t('Your house has fallen'), t('Your last city is lost. The story of the Three Kingdoms goes on without you.')] : null;
  const elegy = elegies(r.fell);
  return `<section class="report"><div class="pane story">${head ? `<span class="seal">${cv(head[0])}</span><h1>${head[1]}</h1><p>${head[2]}</p>${elegy}<dl class="facts"><dt>${t('Battles won')}</dt><dd>${s.stats.won}</dd><dt>${t('Battles lost')}</dt><dd>${s.stats.lost}</dd><dt>${t('Cities taken')}</dt><dd>${s.stats.taken}</dd></dl><button class="main" data-act="again">${t('Play again')}</button>`
    : `${r.event ? `<span class="seal">${cv(r.event.zh)}</span><h1>${r.event.title}</h1><p>${r.event.text}</p>` : elegy ? '' : `<h1>${when()}</h1>`}${elegy}<p class="tip">${t('You hold {n} of {a} cities. Hold all {a} to win. If you hold none, you have lost.', { n, a: all })}</p><button class="main" data-act="next">${t('Next season')} →</button>`}</div>
    <div class="pane">${zh() && r.title ? `<div class="huimu"><span class="hui">${t('Chapter {n}', { n: hanNum(s.turn) })}</span><div class="couplet"><p>${cv(r.title[0])}</p><p>${cv(r.title[1])}</p></div><small>${when()}</small></div>` : `<h2>${zh() ? t('Chapter {n}', { n: hanNum(s.turn) }) : t('Season report')} <small>${when()}</small></h2>`}<ul class="news">${r.lines.map((l) => `<li class="${l.tone}">${l.text}</li>`).join('') || `<li>${t('A quiet season.')}</li>`}</ul>${head ? '' : `<p class="tip">${t('Expected each season: {g} gold, and {e} food eaten. The next harvest: about {h} food.', { g: `${i.gold >= 0 ? '+' : ''}${fmt(i.gold)}`, e: fmt(i.eats), h: fmt(i.harvest) })}</p>`}</div></section>`;
}
