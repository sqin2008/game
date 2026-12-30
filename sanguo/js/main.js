/* The program: which screen is open, what each click and key does, the season going round, and what the person's AI can do. */
import { CITIES, LORDS, OFFICERS } from './data.js';
import { SET, saveSettings } from './settings.js';
import * as g from './game.js';
import { rival, turnSeason, settle, judge } from './season.js';
import { makeBattle, outcome, strength, live, sees } from './battle.js';
import * as bv from './battleview.js';
import { wind, weather } from './fire.js';
import { chooseScreen, mapScreen, cityScreen, officersScreen, reportScreen, marchForm, marchNumbers, when, dateOf } from './screens.js';
import { chaptersScreen, chaptersOf, keepChapter, openChapter } from './chapters.js';
import { face } from './art.js';
import { cardHTML, bioText } from './card.js';
import { chapterTitle } from './title.js';
import { exportStorybook } from './storybook.js';
import { paintingHTML } from './cityscene.js';
import { thrones } from './wei.js';
import { captives, askCaptives, persuade, release, execute } from './captives.js';
import { sfx } from './sound.js';
import { musicOn, setMusic, setScene } from './music.js';
import { chapterOfBattle } from './tale.js';
import { textLang, setTextLang, openNovel, closeNovel, novelChapter, novelTitles, novelState, bookmarkList, bookmarkHere, bookmarkGo, bookmarkRemove } from './novel.js';
import { t, n1, nm, full, zh, LANG, LANGS, setLang } from './i18n.js';
import { hanNum } from './era.js';

const { G, fmt } = g, V = bv.V, $ = (q) => document.querySelector(q);
const ui = { lord: 'liubei', picked: null, march: null, officer: null, sort: null, screen: 'choose', line: '' };
const look = new URLSearchParams(location.search).get('look');

// ---------------------------------------------------------------- theme
function theme() { const th = localStorage.getItem('desk:theme') || document.documentElement.dataset.palmtopTheme || 'system'; document.documentElement.dataset.theme = th === 'light' || th === 'dark' ? th : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; }
theme(); addEventListener('storage', theme); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme); forge.onTheme?.(theme);

// ---------------------------------------------------------------- drawing
function frame() {                               // the toolbar's own words, in the chosen language
  document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = t(n.dataset.t); });
  document.querySelectorAll('[data-tip]').forEach((n) => { n.title = t(n.dataset.tip) + (n.dataset.key ? ` (${n.dataset.key})` : ''); });
  $('#lang').innerHTML = LANGS.map(([c, l]) => `<option value="${c}" ${c === LANG ? 'selected' : ''}>${l}</option>`).join('');
}
function render() {
  const s = G.s, scr = ui.screen, act = document.activeElement, keep = act && act !== document.body ? [act.dataset?.act, act.dataset?.id, act.dataset?.kind, act.dataset?.in, act.value] : null;
  const tops = [...document.querySelectorAll('.scroll, .side, .city')].map((n) => n.scrollTop);
  $('#view').innerHTML = scr === 'choose' || !s ? chooseScreen(ui) : scr === 'battle' && s.battle ? bv.battleScreen() : scr === 'city' ? cityScreen(ui) : scr === 'officers' ? officersScreen(ui) : scr === 'chapters' ? chaptersScreen(ui) : scr === 'report' ? reportScreen() : mapScreen(ui);
  if (ui.last === scr) document.querySelectorAll('.scroll, .side, .city').forEach((n, i) => { n.scrollTop = tops[i] || 0; }); ui.last = scr;
  if (keep && (keep[0] || keep[3])) [...document.querySelectorAll('#view [data-act], #view [data-in]')].find((n) => n.dataset.act === keep[0] && n.dataset.id === keep[1] && n.dataset.kind === keep[2] && n.dataset.in === keep[3] && (!keep[3] || n.type !== 'checkbox' || n.value === keep[4]))?.focus({ preventScroll: true });
  const play = s && scr !== 'choose', L = play && s.lords[s.lord], free = play && !s.battle && !s.over && scr !== 'report';
  $('#res').innerHTML = play ? `<span title="${LANG === 'en' ? t('The date') : t('AD {y}', { y: g.year() })}"><b>${when()}</b></span><span title="${t('Gold')}">💰 <i>${t('Gold')}</i> <b>${fmt(L.gold)}</b></span><span title="${t('Food')}">🌾 <i>${t('Food')}</i> <b>${fmt(L.food)}</b></span><span title="${t('Soldiers')}">🛡 <i>${t('Soldiers')}</i> <b>${fmt(g.soldiersOf(s.lord))}</b></span>` : '';
  for (const [id, v] of [['#tomap', 'map'], ['#toofficers', 'officers'], ['#tochapters', 'chapters']]) { $(id).hidden = !free; $(id).classList.toggle('on', scr === v); }
  if (play && s.over && !s.battle) $('#tochapters').hidden = false;   // after the end: read the whole story again
  $('#end').hidden = !free; $('#newgame').hidden = !play;
  $('#sound').textContent = SET.sound ? '🔊' : '🔇'; setScene(scr === 'battle' && s?.battle ? 'battle' : 'theme');
  $('#line').textContent = ui.line; $('#counts').textContent = play ? `${g.lordName(s.lord)}  ·  ${t('{a} of {b} cities', { a: g.citiesOf(s.lord).length, b: Object.keys(CITIES).length })}  ·  ${n1(g.officersOf(s.lord).length, '{n} officer', '{n} officers')}` : '';
  document.title = play ? `${g.lordName(s.lord)}, ${when()}: ${t('Sanguo')}` : t('三国 Sanguo: Three Kingdoms');
}
const tell = (text, tone) => { ui.line = text; $('#line').className = tone === false ? 'bad' : ''; };
function open(screen) {
  const fresh = screen === 'chapters' && ui.screen !== 'chapters'; if (fresh) ui.chapter = null;   // the list opens on the newest chapter
  ui.screen = screen; if (G.s) { G.s.view = screen; g.save(); } render();
  if (screen === 'chapters') document.querySelector('.chapters tr.on')?.scrollIntoView({ block: 'nearest' });
}
function did(r, sound = 'order') { tell(r.text, r.ok); sfx(r.ok ? sound : 'no'); if (r.ok) g.save(); render(); if (r.joined) { const o = OFFICERS[r.joined]; dialog(`<div class="bio">${face(r.joined, 120, G.s.lord)}<h2>${full(o)}</h2></div><p>${r.text}</p><p>${t('War {w}, intellect {i}, leadership {d}.', { w: o.war, i: o.int, d: o.lead })}</p>`, [[t('Welcome'), true]]); } return r; }
function language(code) { if (!LANGS.some(([c]) => c === code)) return false; setLang(code); ui.line = ''; frame(); render(); return true; }

// a small window; resolves to the value of the button pressed (Esc: null)
function dialog(html, buttons) {
  if (look) return Promise.resolve(null);
  return new Promise((yes) => { const d = document.createElement('dialog'); d.innerHTML = `${html}<div class="row end">${buttons.map(([label, , main], i) => `<button data-i="${i}" class="${main === false ? '' : 'main'}">${label}</button>`).join('')}</div>`;
    let v = null; d.addEventListener('click', (e) => { const n = e.target.closest('[data-i]'); if (n) { v = buttons[n.dataset.i][1]; if (typeof v === 'function') v = v(d); d.close(); } }); d.addEventListener('close', () => { d.remove(); yes(v); }); document.body.append(d); d.showModal(); (d.querySelector('input, select') || d.querySelector('.main'))?.focus(); });
}

// ---------------------------------------------------------------- the game going round
async function begin(lord = ui.lord, ask = true) {
  const kept = g.load(); if (ask && kept && !kept.over && !(await dialog(`<h2>${t('Start a new game?')}</h2><p>${t('Your saved game will be replaced. This can’t be undone.')}</p>`, [[t('Keep my game'), false, false], [t('Start new'), true]]))) return false;
  g.newGame(lord); ui.picked = null; ui.march = null; ui.officer = null; tell(t('{l} raises his banner. Give your cities their orders.', { l: g.lordName(lord) })); sfx('drum'); open('map'); return true;
}
function resume() {
  const s = g.load(); if (!s) return false; G.s = s; thrones(s); chaptersOf(s); ui.march = null; tell(t('Welcome back.'));
  if (s.battle) { open('battle'); bv.rivalTurn(); } else { open(s.view === 'battle' ? 'map' : s.view || 'map'); if (s.attack) defend(); else if (s.queue) rivals(); else if (s.view !== 'report') prisoners(); }
  return true;
}
async function endSeason(ask = true) {
  const s = G.s; if (!s || s.battle || s.queue || s.over || ui.screen === 'report') return false;
  const left = g.citiesOf(s.lord).reduce((n, c) => n + g.ordersLeft(c), 0);
  if (ask && left && !(await dialog(`<h2>${t('End the season?')}</h2><p>${n1(left, 'Your cities can still give {n} order.', 'Your cities can still give {n} orders.')}</p>`, [[t('Go back'), false, false], [t('End season'), true]]))) return false;
  sfx('drum'); s.queue = Object.keys(s.lords).filter((l) => l !== s.lord); rivals(); return true;
}
const fellOf = () => [...new Set((G.s.deeds || []).filter((d) => d.k === 'fall').map((d) => d.l))];   // lords who lost everything this season
function rivals() {                              // each rival in turn; an attack on the player stops here until it is fought
  const s = G.s;
  while (s.queue?.length && !s.over) { const war = rival(s.queue.shift()); if (war) { s.attack = war; g.save(); render(); defend(); return; } }
  s.queue = null; const event = s.over ? null : turnSeason(); if (!s.over) judge();
  s.report = { event, lines: s.news, title: chapterTitle(event), fell: fellOf() }; keepChapter(s, s.report); s.news = []; s.deeds = []; ui.march = null; tell(''); open('report'); if (s.over) sfx(s.over);
}
async function defend() {
  const s = G.s, w = s.attack, c = s.cities[w.to]; sfx('drum');
  const r = await dialog(`<h2>${t('{l} attacks {c}!', { l: g.lordName(w.lord), c: g.cityName(w.to) })}</h2><div class="faces">${w.officers.map((o) => `<span>${face(o, 44, w.lord)}<small>${nm(OFFICERS[o])}</small></span>`).join('')}</div><p>${t('{n} soldiers march from {f}. You have {m} soldiers there, and walls of {w}.', { n: fmt(w.soldiers), f: g.cityName(w.from), m: fmt(c.soldiers), w: c.walls })}</p>`, [[t('Let the officers fight'), 'auto', false], [t('Take command'), 'fight']]);
  startBattle(w, w.soldiers); if (r === 'auto') bv.auto();
}
function startBattle(war, soldiers) {
  const s = G.s; const { soldiers: _, ...w } = war; s.attack = null; const b = makeBattle(w, soldiers); V.unit = null; V.mode = 'move'; V.busy = false; tell(b.log[0]); open('battle');
  if (b.turn === b.player) { V.unit = live(b, b.player)[0].id; render(); } else if (s.queue) setTimeout(() => bv.rivalTurn(), 400);
}
function march(f) {
  const s = G.s, why = g.marchProblem(f.from, f.to, f.officers, f.soldiers); if (why) return did({ ok: false, text: why });
  ui.march = null; const list = [...f.officers];
  if (g.mine(f.to)) return did(g.transfer(f.from, f.to, list, f.soldiers), 'step');
  g.setOut(f.from, f.to, list, f.soldiers); sfx('drum'); startBattle({ from: f.from, to: f.to, lord: s.lord, foe: s.cities[f.to].owner, officers: list }, f.soldiers);
  return { ok: true, text: t('The battle of {c} begins.', { c: g.cityName(f.to) }) };
}
// captured officers wait for the player's word (js/captives.js); all: ask again about those already asked this season
const prisoners = (all = false) => (look ? Promise.resolve([]) : askCaptives(dialog, face, (r) => { tell(r.text, r.ok); sfx(r.ok ? 'order' : 'no'); g.save(); render(); }, all));
V.redraw = render;
V.dialog = (d) => { sfx('clash'); return dialog(bv.duelHTML(d), [[t('Go on'), true]]); };
V.ended = async (b) => {                        // the battle is over: settle it, show it, go on
  const s = G.s, r = outcome(b), left = strength(b, b.player), war = { from: b.from, to: b.to, lord: b.lord, foe: b.foe, officers: b.officers };
  const lines = settle(war, r.won, r.left, r.beaten), won = (b.winner === b.player); s.battle = null; s.view = 'map'; g.save(); sfx(won ? 'won' : 'lost');
  const to = g.cityName(b.to), ch = chapterOfBattle(b);
  const closed = await dialog(`<h2>${won ? t('大捷 Victory!') : t('败北 Defeat')}</h2><p>${b.player === 'a' ? (won ? t('{c} is yours.', { c: to }) : t('Your army goes back to {c}.', { c: g.cityName(b.from) })) : won ? t('{c} is safe.', { c: to }) : t('{c} is lost to {l}.', { c: to, l: g.lordName(b.lord) })}</p><dl class="facts"><dt>${t('Your soldiers still standing')}</dt><dd>${t('{a} of {b}', { a: fmt(left), b: fmt(b.start[b.player]) })}</dd><dt>${t('Stragglers who came back')}</dt><dd>${fmt(r.left[b.player] - left)}</dd></dl>${lines.map((l) => `<p>${l}</p>`).join('')}`, [...(ch ? [[`📖 ${t('Read chapter {n} of the novel', { n: zh() ? hanNum(ch) : ch })}`, 'novel', false]] : []), [t('Go on'), true]]);
  if (closed === 'novel') { await openNovel(ch); await new Promise((r) => { const d = document.querySelector('dialog.novel'); if (!d) return r(); d.addEventListener('close', () => r()); }); }
  if (captives().length && !s.over) { ui.screen = 'map'; render(); }
  await prisoners();
  tell(won ? t('The battle of {c} is won.', { c: to }) : t('The battle of {c} is lost.', { c: to })); ui.picked = null;
  if (s.queue) rivals(); else if (s.over) { s.report = { event: null, lines: s.news, title: chapterTitle(null), fell: fellOf() }; keepChapter(s, s.report); s.news = []; s.deeds = []; open('report'); } else open('map');
};
async function settings() {
  const opts = (name, words, now) => words.map((w, i) => `<option value="${i + 1}" ${now === i + 1 ? 'selected' : ''}>${t(w)}</option>`).join('');
  const r = await dialog(`<h2>${t('Settings')}</h2><label class="field">${t('Rival lords')} <select name="aggression">${opts('aggression', ['Calm', 'Normal', 'Fierce'], SET.aggression)}</select></label><label class="field">${t('Battle speed')} <select name="battleSpeed">${opts('battleSpeed', ['Slow', 'Normal', 'Fast'], SET.battleSpeed)}</select></label>
    <label class="field">${t('Peaceful seasons at the start')} <input type="number" name="peaceSeasons" min="0" max="20" value="${SET.peaceSeasons}"></label><label class="field">${t('Days an attack may last')} <input type="number" name="battleDays" min="5" max="60" value="${SET.battleDays}"></label>`, [[t('Cancel'), null, false], [t('Save'), (d) => Object.fromEntries([...d.querySelectorAll('[name]')].map((n) => [n.name, g.clamp(+n.value || 0, +(n.min || 1), +(n.max || 3))]))]]);
  if (r) { saveSettings(r); tell(t('Settings saved.')); render(); }
}
const help = () => dialog(`<h2>${t('How to play')}</h2><ul><li>${t('Each season, every city can give up to {n} orders, one for each free officer.', { n: SET.maxOrders })}</li><li>${t('Trade brings gold. Farms bring food, but only in autumn. Soldiers eat all year.')}</li><li>${t('Attack a city joined by a road to one of yours. Gather soldiers and officers from several cities first, and leave some at home.')}</li><li>${t('In battle, cavalry beat archers, archers beat spearmen, and spearmen beat cavalry. Forests, hills and gates protect a unit.')}</li><li>${t('Fire works best on enemies in a forest. Clever officers have more stratagems and resist them better.')}</li><li>${t('Rain makes a fire attack harder, slows fire and puts it out sooner. In fog there is no wind, fire creeps evenly, and distant enemies are hidden. Cavalry scouts see twice as far.')}</li><li>${t('Take all {n} cities to win. The game saves itself.', { n: Object.keys(CITIES).length })}</li></ul>`, [[t('Close'), true]]);

// ---------------------------------------------------------------- clicks, keys, fields
const why = (p) => Promise.resolve(p).then((m) => { if (m) { tell(m, false); sfx('no'); $('#line').textContent = m; } return m; });
function cell(x, y) {
  const b = G.s.battle, on = b.units.find((u) => !u.out && u.x === x && u.y === y && sees(b, u, b.player)), u = bv.unit();
  if (!bv.yours()) return; if (on && on.side === b.player && on !== u) return bv.choose(on.id);
  if (on && on.side !== b.player) return u && u.side === b.player && !u.done ? why(bv.hit(on.id)) : bv.choose(on.id);
  if (u && u.side === b.player && !on) return why(bv.moveTo(x, y));
}
// the officers beside the one clicked, in the order the screen shows them: the large portrait steps through them with the arrows
function officersNear(n) {
  if (ui.screen === 'officers' && n?.closest('.officers')) return [...document.querySelectorAll('.officers tr[data-act="officer"]')].map((r) => r.dataset.id);
  const scope = n?.closest('tbody, table, .picks, .pane, section') || document.querySelector('#view');
  return [...new Set([...scope.querySelectorAll('[data-o], [data-act="card"]')].map((x) => x.dataset.o || x.dataset.id))].filter((o) => OFFICERS[o]);
}
const cardNav = (o, list) => { const i = list.indexOf(o); return list.length > 1 && i >= 0 ? `<div class="cardnav"><button data-step="-1" title="${t('Previous officer')} (←)" aria-label="${t('Previous officer')}">‹</button><span class="muted">${i + 1} / ${list.length}</span><button data-step="1" title="${t('Next officer')} (→)" aria-label="${t('Next officer')}">›</button></div>` : ''; };
function showOfficer(o, from) {
  if (!OFFICERS[o] || !G.s) return false;
  let list = officersNear(from); if (!list.includes(o)) list = [o];
  sfx('tap'); dialog(`<div class="cardbox">${cardHTML(o)}${cardNav(o, list)}</div>`, [[t('Close'), true]]);
  const d = [...document.querySelectorAll('dialog')].pop(); if (!d) return true;
  if (list.length > 1) stepKeys(d, (k) => { const to = stepped(list, o, k); if (to === o) return;
    o = to; d.querySelector('.cardbox').innerHTML = cardHTML(o) + cardNav(o, list); sfx('tap');
    if (ui.screen === 'officers') { ui.officer = o; render(); } });
  return true;
}
// ‹ › buttons, the arrow keys, Home and End in a large window: step(k) is given -1, 1, 'home' or 'end'
function stepKeys(d, step) {
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (!b) return; step(+b.dataset.step); d.querySelector(`[data-step="${b.dataset.step}"]`)?.focus({ preventScroll: true }); });   // the button was redrawn: keep the keys in the window
  d.addEventListener('keydown', (e) => { const k = { arrowleft: -1, arrowup: -1, arrowright: 1, arrowdown: 1, home: 'home', end: 'end' }[e.key.toLowerCase()]; if (k == null) return; e.preventDefault(); const at = d.contains(document.activeElement) && document.activeElement.dataset.step; step(k); if (at) d.querySelector(`[data-step="${at}"]`)?.focus({ preventScroll: true }); });
}
const stepped = (list, now, k) => list[k === 'home' ? 0 : k === 'end' ? list.length - 1 : (list.indexOf(now) + k + list.length) % list.length];
// a city's painting, whole, and on through all the others; a click on the picture, or outside the window, closes it
function showPainting(city) {
  if (!CITIES[city]) return false;
  let season = G.s.turn % 4;                     // opens in the game's season; its buttons (or 1–4) show the others
  sfx('tap'); dialog(`<div class="gallery">${paintingHTML(city, season)}</div>`, [[t('Close'), true]]);
  const d = [...document.querySelectorAll('dialog')].pop(); if (!d) return true;
  d.addEventListener('click', (e) => { if (e.target === d || e.target.matches('.painting img')) d.close(); });
  const draw = () => { d.querySelector('.gallery').innerHTML = paintingHTML(city, season); sfx('tap'); };
  const turnTo = (k) => { if (k === season) return; season = k; draw(); d.querySelector(`[data-season="${k}"]`)?.focus({ preventScroll: true }); };
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-season]'); if (b) turnTo(+b.dataset.season); });
  d.addEventListener('keydown', (e) => { if (/^[1-4]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); turnTo(e.key - 1); } });
  stepKeys(d, (k) => { const to = stepped(Object.keys(CITIES), city, k); if (to === city) return; city = to; draw(); });
  return true;
}
// any officer's portrait opens it large, before whatever it sits in (a row, a tick box) takes the click
document.addEventListener('click', (e) => { const o = e.target.matches?.('img[data-o]') && e.target.dataset.o; if (o && !e.target.closest('.card') && showOfficer(o, e.target)) { e.preventDefault(); e.stopPropagation(); } }, true);
// the Officers and Chapters screens: the arrows move the selection without clicking into the table first
function stepRows(kind, key) {
  const sel = `tr[data-act="${kind}"]`, rows = [...document.querySelectorAll(sel)]; if (!rows.length) return false;
  const i = rows.findIndex((r) => r.classList.contains('on')), j = key === 'home' ? 0 : key === 'end' ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, i + (key === 'arrowdown' ? 1 : -1)));
  if (j !== i) DO[kind](rows[j].dataset);
  const r = document.querySelector(`[data-id="${rows[j].dataset.id}"]`); r?.focus({ preventScroll: true }); r?.scrollIntoView({ block: 'nearest' });
  return true;
}
const DO = {
  novel: () => { sfx('tap'); openNovel(); }, novelof: (d) => { sfx('tap'); openNovel(+d.ch); }, card: (d, n) => showOfficer(d.id, n), painting: (d) => showPainting(d.id), chapter: (d) => { ui.chapter = +d.id; render(); },
  storybook: async () => { sfx('tap'); try { const r = await exportStorybook(); tell(r.text, r.ok); forge.toast(r.text); render(); return r; } catch (e) { forge.log('storybook', e); tell(String(e.message || e), false); render(); return { ok: false, text: String(e.message || e) }; } },
  lord: (d) => { ui.lord = d.id; sfx('tap'); render(); }, begin: () => begin(), continue: () => resume(), again: () => { ui.lord = G.s.lord; ui.screen = 'choose'; render(); }, newgame: () => { ui.screen = 'choose'; render(); },
  view: (d) => { if (G.s.battle || G.s.queue || (ui.screen === 'report' && !(G.s.over && d.view === 'chapters'))) return; sfx('tap'); open(d.view); }, pick: (d) => { if (g.mine(d.id)) DO.city(d); else { ui.picked = ui.picked === d.id ? null : d.id; sfx('tap'); render(); } }, city: (d) => { G.s.city = d.id; sfx('tap'); open('city'); },
  plan: (d) => { ui.march = null; G.s.city = d.from; marchForm(ui, d.from).to = d.to; open('city'); }, develop: (d) => did(g.develop(G.s.city, d.kind)), recruit: () => did(g.recruit(G.s.city)), search: () => did(g.search(G.s.city)), march: () => march(ui.march),
  sort: (d) => { ui.sort = { key: d.key, down: ui.sort?.key === d.key ? !ui.sort.down : !['name', 'city', 'unit'].includes(d.key) }; render(); }, officer: (d) => { ui.officer = d.id; render(); }, reward: () => did(g.reward(ui.officer)), moveofficer: () => did(g.moveOfficer(ui.officer, $('#moveto').value), 'step'),
  endseason: () => endSeason(), next: () => { sfx('order'); tell(t('A new season. Give your cities their orders.')); open('map'); prisoners(); }, captive: (d) => { const c = captives().find((x) => x.o === d.id); if (c) { c.asked = -1; prisoners(); } }, settings, help, sound: () => { saveSettings({ sound: !SET.sound }); render(); sfx('order'); },
  cell: (d) => cell(+d.x, +d.y), unit: (d) => bv.choose(d.id), mode: (d) => { V.mode = d.mode; render(); }, ambush: () => why(bv.ambush()), wind: () => why(bv.callWind()), replaywind: () => why(bv.replayWind()), mist: () => why(bv.summonFog()), arrows: () => why(bv.borrowArrows()), undomove: () => why(bv.undo()), endturn: () => why(bv.endTurn()), auto: () => why(bv.auto()),
  retreat: async () => { const a = G.s.battle.player === 'a'; if (await dialog(`<h2>${a ? t('Retreat?') : t('Abandon the city?')}</h2><p>${a ? t('Your army goes home. The attack is over.') : t('The enemy takes the city.')}</p>`, [[t('Fight on'), false, false], [a ? t('Retreat') : t('Abandon'), true]])) bv.retreat(); },
};
document.addEventListener('click', (e) => { const n = e.target.closest('[data-act]'); if (n && !n.disabled) DO[n.dataset.act]?.(n.dataset, n); });
document.addEventListener('input', (e) => {
  const n = e.target, k = n.dataset.in, f = ui.march; if (!k) return;
  if (k === 'lang') { language(n.value); return; }
  if (k === 'soldiers') { f.soldiers = +n.value; n.nextElementSibling.textContent = fmt(f.soldiers); $('#numbers').innerHTML = marchNumbers(f); return; }
  if (k === 'to') f.to = n.value; if (k === 'goto') { G.s.city = n.value; g.save(); }
  if (k === 'officer') { const full_ = f.soldiers >= f.max; f.officers = n.checked ? [...f.officers, n.value] : f.officers.filter((o) => o !== n.value); if (full_) f.soldiers = Infinity; }
  render();
});
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog') || !G.s || ui.screen === 'choose') return; const tg = e.target, typing = /INPUT|SELECT|TEXTAREA/.test(tg.tagName), key = e.key.toLowerCase();
  if (key === 's' && (e.ctrlKey || e.metaKey) && ui.screen === 'chapters') { e.preventDefault(); return DO.storybook(); }
  if (key === 'enter' && ui.screen === 'officers' && tg.dataset?.act === 'officer') { e.preventDefault(); return showOfficer(tg.dataset.id, tg); }
  if ((key === 'enter' || key === ' ') && tg.dataset?.act && tg.tagName !== 'BUTTON') { e.preventDefault(); return DO[tg.dataset.act](tg.dataset, tg); }
  if (['officers', 'chapters'].includes(ui.screen) && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && ['arrowdown', 'arrowup', 'home', 'end'].includes(key)) { e.preventDefault(); stepRows(ui.screen === 'officers' ? 'officer' : 'chapter', key); return; }
  if (key === 'enter' && ui.screen === 'officers' && !typing && tg.tagName !== 'BUTTON' && ui.officer) { e.preventDefault(); return showOfficer(ui.officer, document.querySelector('.officers tr.on')); }
  if ((key === 'arrowdown' || key === 'arrowup') && tg.tagName === 'TR') { e.preventDefault(); const n = key === 'arrowdown' ? tg.nextElementSibling : tg.previousElementSibling; if (n?.dataset.act) { n.focus(); if (n.dataset.act === 'officer') DO.officer(n.dataset); } return; }
  if (key === 'escape' && !G.s.battle && !['map', 'report'].includes(ui.screen)) return DO.view({ view: ui.screen === 'chapters' && G.s.over ? 'report' : 'map' });
  if (G.s.battle && e.ctrlKey && key === 'z') { e.preventDefault(); return DO.undomove(); }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (G.s.battle) {
    const b = G.s.battle; if (!bv.yours()) return; if (key === 'e') return DO.endturn(); if (key === '4') return DO.ambush(); if (key === '6') return DO.wind(); if (key === '7') return DO.mist(); if (key === '8') return DO.arrows(); if (key === 'escape') { V.mode = 'move'; return render(); }
    const m = { 1: 'move', 2: 'fire', 3: 'confuse', 5: 'duel' }[key]; if (m) { const n = document.querySelector(`[data-mode="${m}"]`); if (n && !n.disabled) DO.mode({ mode: m }); return; }
    if (key === 'tab' || key === 'n') { e.preventDefault(); const l = live(b, b.player).filter((u) => !u.done), i = l.findIndex((u) => u.id === V.unit); if (l.length) bv.choose(l[(i + 1) % l.length].id); }
    return;
  }
  if (ui.screen === 'report') { if (key === 'e' && !G.s.over) DO.next(); return; }
  if (key === 'e') DO.endseason(); if (key === 'o') DO.view({ view: 'officers' }); if (key === 'c') DO.view({ view: 'chapters' }); if (key === 'm') DO.view({ view: 'map' }); if (key === 'b') DO.novel();
});

// ---------------------------------------------------------------- the person's AI
const need = (m) => { if (m) throw new Error(m); }, fighting = () => need(G.s?.battle ? '' : 'There is no battle now.'), playing = () => need(!G.s || ui.screen === 'choose' ? 'Start or continue a game first.' : G.s.battle ? 'A battle is going on.' : G.s.queue ? 'The rivals are moving.' : G.s.over ? 'The game is over.' : ''), own = (c) => { playing(); need(CITIES[c] && g.mine(c) ? '' : `${c} is not one of the player's cities.`); G.s.city = c; ui.screen = 'city'; }, res = (r) => { need(r.ok ? '' : r.text); return { text: r.text }; };
const withUnit = (id) => { fighting(); need(bv.yours() ? '' : 'Not the player\'s turn.'); V.unit = id; V.mode = 'move'; };
forge.operable?.register({
  state: () => { const s = G.s; if (!s || ui.screen === 'choose') return { screen: 'choose', novel: novelState.open ? { chapter: novelState.chapter, text: textLang() } : undefined, lord: ui.lord, saved: !!g.load(), language: LANG }; const b = s.battle;
    return { screen: ui.screen, novel: novelState.open ? { chapter: novelState.chapter, text: textLang() } : undefined, language: LANG, themeSong: musicOn(), date: when(), lord: s.lord, over: s.over, ...s.lords[s.lord], cities: g.citiesOf(s.lord).map((c) => ({ id: c, ...s.cities[c], orders: g.ordersLeft(c), officers: g.officersIn(c), roads: g.idleIn(c).length ? undefined : 'no free officer' })), message: ui.line, underAttack: s.attack || undefined, prisoners: captives().length ? captives().map((c) => ({ officer: c.o, from: c.from, city: c.city, refusedThisSeason: c.tried === s.turn })) : undefined,
      battle: b ? { city: b.to, novelChapter: chapterOfBattle(b), day: b.day, you: b.player, turn: b.turn, chosen: V.unit, weather: weather(b).name, wind: weather(b).still ? 'No wind' : wind(b).name, burning: b.fires.map((f) => [f.x, f.y]), units: live(b).filter((u) => sees(b, u, b.player)).map((u) => ({ id: u.id, name: u.name, side: u.side, type: u.type, soldiers: u.n, x: u.x, y: u.y, done: u.done, stratagems: u.sp })), palace: { x: 13, y: 4 } } : undefined }; },
  actions: {
    set_language: { does: 'Show the game in English, simplified Chinese or traditional Chinese', args: { language: 'en, zh (简体中文) or zht (繁體中文)' }, run: ({ language: code }) => { need(language(code) ? '' : 'language is en, zh or zht.'); return { language: LANG }; } },
    start_game: { does: 'Start a new game (asks the person first when a saved game would be replaced)', args: { lord: 'liubei, caocao or sunquan' }, run: async ({ lord }) => { need(LORDS[lord]?.play ? '' : 'Choose liubei, caocao or sunquan.'); return { started: await begin(lord) }; } },
    continue_game: { does: 'Continue the saved game', args: {}, run: () => ({ ok: resume() }) },
    open_screen: { does: 'Open the map, the officers, the list of chapters so far, or a city', args: { screen: 'map, officers, chapters or city', city: 'city id, for city' }, run: ({ screen, city }) => { if (screen === 'chapters' && G.s?.over && ui.screen !== 'choose') { open('chapters'); return { screen: ui.screen }; } playing(); if (screen === 'city') { own(city); open('city'); } else open(['officers', 'chapters'].includes(screen) ? screen : 'map'); return { screen: ui.screen }; } },
    show_officer: { does: 'Show an officer\'s large portrait, abilities and short biography', args: { officer: 'officer id' }, run: ({ officer }) => { need(G.s && ui.screen !== 'choose' ? '' : 'Start or continue a game first.'); need(OFFICERS[officer] ? '' : 'Unknown officer.'); document.querySelector('dialog .card')?.closest('dialog').close(); showOfficer(officer); return { officer, biography: bioText(officer) }; } },
    show_painting: { does: 'Show the whole painting of a city in a large window, in the game\'s season or another one', args: { city: 'city id', season: 'optional: spring, summer, autumn or winter' }, run: ({ city, season }) => { need(G.s && ui.screen !== 'choose' ? '' : 'Start or continue a game first.'); need(CITIES[city] ? '' : 'Unknown city.'); const k = ['spring', 'summer', 'autumn', 'winter'].indexOf(season); need(!season || k >= 0 ? '' : 'season is spring, summer, autumn or winter.'); document.querySelector('dialog .painting')?.closest('dialog').close(); showPainting(city); if (k >= 0) document.querySelector(`dialog [data-season="${k}"]`)?.click(); return { city }; } },
    step_painting: { does: 'Step to the next or previous city painting in the open painting window, as the arrow keys do', args: { direction: 'next or previous' }, run: ({ direction }) => { const d = document.querySelector('dialog .painting')?.closest('dialog'); need(d ? '' : 'Show a painting first.'); d.dispatchEvent(new KeyboardEvent('keydown', { key: direction === 'previous' ? 'ArrowLeft' : 'ArrowRight', bubbles: true })); return { painting: d.querySelector('.painting b').textContent }; } },
    step_officer: { does: 'Step to the next or previous officer, as the arrow keys do: in the large portrait when it is open, else in the Officers list', args: { direction: 'next or previous' }, run: ({ direction }) => { need(G.s && ui.screen !== 'choose' ? '' : 'Start or continue a game first.'); const k = direction === 'previous' ? 'ArrowUp' : 'ArrowDown', d = [...document.querySelectorAll('dialog')].pop(); if (d?.querySelector('.cardbox')) { d.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); return { officer: d.querySelector('.card h2')?.textContent || '' }; } need(ui.screen === 'officers' ? '' : 'Open the Officers screen or a large portrait first.'); stepOfficers(k.toLowerCase()); return { officer: ui.officer }; } },
    read_chapter: { does: 'Open one chapter in the list of chapters and read its full report again', args: { chapter: 'chapter number' }, run: ({ chapter }) => { need(G.s && ui.screen !== 'choose' ? '' : 'No game is open.'); need(G.s.battle || G.s.queue || (ui.screen === 'report' && !G.s.over) ? 'Finish the season first.' : ''); const list = chaptersOf(G.s), i = list.findLastIndex((c) => c.turn === +chapter); need(i >= 0 ? '' : 'No such chapter.'); open('chapters'); ui.chapter = i; render(); document.querySelector('.chapters tr.on')?.scrollIntoView({ block: 'nearest' }); const c = list[i]; return { title: c.title.join(' / '), event: c.event, lines: c.lines?.map((l) => l.text) ?? 'not saved' }; } },
    export_storybook: { does: 'Save every chapter so far as one storybook (an HTML file with a cover, contents and each chapter, to open in a browser or print)', args: {}, run: async () => { need(G.s && ui.screen !== 'choose' ? '' : 'No game is open.'); const r = await DO.storybook(); need(r.ok ? '' : r.text); return r; } },
    read_novel: { does: 'Open the novel Romance of the Three Kingdoms (三国演义) at a chapter, and return its text', args: { chapter: 'chapter number, 1 to 120', language: 'optional: en (the English translation by Brewitt-Taylor) or zh (the Chinese original); it stays chosen' }, run: async ({ chapter, language }) => { need(+chapter >= 1 && +chapter <= 120 ? '' : 'chapter is 1 to 120.'); if (language) { need(['en', 'zh'].includes(language) ? '' : 'language is en or zh.'); setTextLang(language); } closeNovel(); await new Promise((r) => setTimeout(r, 30)); await openNovel(+chapter); return { language: textLang(), ...(await novelChapter(chapter)) }; } },
    list_novel_chapters: { does: 'The title of every chapter of the novel Romance of the Three Kingdoms, in the language the book is read in now', args: {}, run: async () => ({ language: textLang(), chapters: await novelTitles() }) },
    bookmark_novel: { does: 'Bookmark the place at the top of the open novel page (a place already bookmarked is un-marked). With a chapter, opens the novel there first', args: { chapter: 'optional chapter number, 1 to 120' }, run: async ({ chapter } = {}) => { if (chapter != null) { need(+chapter >= 1 && +chapter <= 120 ? '' : 'chapter is 1 to 120.'); closeNovel(); await openNovel(+chapter); } else if (!novelState.open) await openNovel(); const r = bookmarkHere(); need(r ? '' : 'The novel has not loaded a chapter yet.'); return { ...(r.added ? { added: true } : { removed: true }), chapter: r.mark.n, begins: r.mark.text }; } },
    list_novel_bookmarks: { does: 'The places bookmarked in the novel, in book order', args: {}, run: async () => ({ bookmarks: await bookmarkList() }) },
    go_novel_bookmark: { does: 'Open the novel at a bookmarked place', args: { id: 'a bookmark id from list_novel_bookmarks' }, run: async ({ id }) => { const m = await bookmarkGo(id); need(m ? '' : 'No such bookmark.'); return { chapter: m.n, begins: m.text }; } },
    remove_novel_bookmark: { does: 'Remove a bookmark from the novel', args: { id: 'a bookmark id from list_novel_bookmarks' }, run: async ({ id }) => { const m = bookmarkRemove(id); need(m ? '' : 'No such bookmark.'); return { removed: true, chapter: m.n }; } },
    set_theme_song: { does: 'Turn the theme song on or off', args: { on: 'true or false' }, run: ({ on } = {}) => ({ music: setMusic(on !== false && on !== 'false') }) },
    close_novel: { does: 'Close the novel reader', args: {}, run: () => { closeNovel(); return { ok: true }; } },
    list_chapters: { does: 'The two-line title, date and main event of every chapter (season) so far', args: {}, run: () => { need(G.s ? '' : 'No game.'); return { chapters: chaptersOf(G.s).map((c) => ({ chapter: c.turn, title: c.title.join(' / '), date: dateOf(SET.startYear + Math.floor(c.turn / 4), c.turn, G.s.lord), event: c.event?.zh, fell: c.fell, cities: c.held })) }; } },
    develop_city: { does: 'Build farms, trade or walls in a city', args: { city: 'string', what: 'farms, trade or walls' }, run: ({ city, what }) => { own(city); need(['farms', 'trade', 'walls'].includes(what) ? '' : 'what is farms, trade or walls.'); return res(did(g.develop(city, what))); } },
    recruit_soldiers: { does: 'Recruit soldiers in a city', args: { city: 'string' }, run: ({ city }) => { own(city); return res(did(g.recruit(city))); } },
    search_officers: { does: 'Search a city for officers', args: { city: 'string' }, run: ({ city }) => { own(city); return res(did(g.search(city))); } },
    march_army: { does: 'Send officers and soldiers to the next city: moves there if it is yours, attacks it if not', args: { from: 'string', to: 'string', officers: '[officer id]', soldiers: 'number' }, run: ({ from, to, officers, soldiers }) => { own(from); return res(march({ from, to, officers, soldiers: Math.round(+soldiers) })); } },
    reward_officer: { does: 'Reward an officer with gold', args: { officer: 'string' }, run: ({ officer }) => { playing(); need(G.s.officers[officer]?.lord === G.s.lord ? '' : 'Not one of your officers.'); return res(did(g.reward(officer))); } },
    decide_prisoner: { does: 'Decide what to do with a captured officer: persuade him to serve (once a season), release him, or execute him (asks the person first)', args: { officer: 'officer id', choice: 'persuade, release or execute' }, run: async ({ officer, choice }) => {
      need(G.s && captives().some((c) => c.o === officer) ? '' : 'That officer is not a prisoner.'); need(['persuade', 'release', 'execute'].includes(choice) ? '' : 'choice is persuade, release or execute.');
      if (choice === 'execute' && !(await dialog(`<h2>${t('Execute {o}?', { o: g.officerName(officer) })}</h2><p>${t('This can’t be undone.')}</p>`, [[t('Cancel'), false, false], [t('Execute'), true]]))) return { done: false };
      document.querySelector('dialog')?.close();
      const r = (choice === 'persuade' ? persuade : choice === 'release' ? release : execute)(officer); need(r.ok ? '' : r.text); tell(r.text); g.save(); render(); return { text: r.text, joined: !!r.joined }; } },
    move_officer: { does: 'Move an officer to another of your cities', args: { officer: 'string', city: 'string' }, run: ({ officer, city }) => { playing(); need(G.s.officers[officer]?.lord === G.s.lord && CITIES[city] ? '' : 'Unknown officer or city.'); return res(did(g.moveOfficer(officer, city), 'step')); } },
    end_season: { does: 'End the season (asks the person first when orders are left)', args: {}, run: async () => { playing(); return { ended: await endSeason() }; } },
    next_season: { does: 'Close the season report and go to the map', args: {}, run: () => { need(ui.screen === 'report' && !G.s.over ? '' : 'No report is open.'); DO.next(); return { ok: true }; } },
    battle_move: { does: 'Move a unit to a square', args: { unit: 'unit id', x: 'number', y: 'number' }, run: async ({ unit, x, y }) => { withUnit(unit); need(await bv.moveTo(+x, +y)); return { ok: true }; } },
    battle_attack: { does: 'Attack an enemy (walks up to it when it can), or use fire, confuse or duel on it', args: { unit: 'unit id', enemy: 'unit id', how: 'attack, fire, confuse or duel' }, run: async ({ unit, enemy, how }) => { withUnit(unit); need(await bv.hit(enemy, !how || how === 'attack' ? 'move' : how)); return { log: V.over && !G.s.battle ? V.over.log.slice(-2) : G.s.battle.log.slice(-2) }; } },
    battle_call_wind: { does: 'Zhuge Liang calls the east wind (once per battle): the wind blows toward the west and fog clears', args: { unit: 'unit id' }, run: async ({ unit }) => { withUnit(unit); need(await bv.callWind()); return { ok: true }; } },
  battle_summon_fog: { does: 'Zhuge Liang summons fog (once per battle): it comes at once and holds through tomorrow', args: { unit: 'unit id' }, run: async ({ unit }) => { withUnit(unit); need(await bv.summonFog()); return { ok: true }; } },
  battle_replay_wind: { does: 'Play the east wind animation again, after it has been called in this battle', args: {}, run: async () => { need(await bv.replayWind()); return { ok: true }; } },
  battle_borrow_arrows: { does: 'Zhuge Liang borrows arrows in fog (once per battle): his archers strike harder, enemy archers weaker', args: { unit: 'unit id' }, run: async ({ unit }) => { withUnit(unit); need(await bv.borrowArrows()); return { ok: true }; } },
  battle_ambush: { does: 'Hide a unit in the forest it stands in', args: { unit: 'unit id' }, run: async ({ unit }) => { withUnit(unit); need(await bv.ambush()); return { ok: true }; } },
    battle_undo_move: { does: 'Take back the chosen unit\'s move', args: {}, run: () => { fighting(); need(bv.undo()); return { ok: true }; } },
    battle_end_turn: { does: 'End the turn; the other side then moves', args: {}, run: () => { fighting(); need(bv.yours() ? '' : 'Not your turn.'); bv.endTurn(); return { ok: true }; } },
    battle_auto: { does: 'Let the officers fight the battle to its end', args: {}, run: () => { fighting(); need(bv.yours() ? '' : 'Not your turn.'); bv.auto(); return { ok: true }; } },
    battle_retreat: { does: 'Retreat, or give the city up (asks the person first)', args: {}, run: () => { fighting(); DO.retreat(); return { asked: true }; } },
    change_settings: { does: 'Change settings', args: { aggression: '1 calm, 2 normal, 3 fierce', battleSpeed: '1 to 3', peaceSeasons: 'number', battleDays: 'number', sound: 'true or false' }, run: (a) => { const c = {}; for (const [k, lo, hi] of [['aggression', 1, 3], ['battleSpeed', 1, 3], ['peaceSeasons', 0, 20], ['battleDays', 5, 60]]) if (a[k] != null) c[k] = g.clamp(Math.round(+a[k]) || lo, lo, hi); if (a.sound != null) c.sound = !!a.sound; saveSettings(c); render(); return c; } },
    look: { does: 'A picture of the screen that is open, or of the storybook (what: storybook)', args: { what: 'optional: storybook' }, run: ({ what } = {}) => ({ look: { page: `?look=${what === 'storybook' ? 'storybook' : ui.screen}&w=1400&h=820`, width: 1400, height: 820 } }) },
  },
});

// ---------------------------------------------------------------- start
if (look) { G.readOnly = true; G.s = g.load(); thrones(G.s); document.body.classList.add('look'); ui.screen = G.s ? look : 'choose';
  const fell = new URLSearchParams(location.search).get('fell');   // ?look=report&fell=liubiao: the report with that lord's closing poem
  if (G.s && fell) G.s.report = { ...(G.s.report || { lines: [], event: null }), event: null, fell: fell.split(',').filter((l) => LORDS[l]) };
} else {
  const kept = g.load(); if (kept && !kept.over) { ui.lord = kept.lord; }
}
frame(); render();
// ?look=storybook: the exported storybook itself, as it opens in a browser
if (look === 'storybook' && G.s) import('./storybook.js').then(async (m) => { const h = await m.storybookHTML(); document.open(); document.write(h); document.close(); });
