/* The battle on screen: the field, the units, what the mouse does, and the rival general's turn played step by step. */
import { CITIES, LORDS, OFFICERS, TYPES } from './data.js';
import { SET } from './settings.js';
import { G, fmt, save, lordName } from './game.js';
import * as B from './battle.js';
import { flamesHTML, windHTML, skyHTML, burning, burnt } from './fire.js';
import { soldier, face, portrait } from './art.js';
import { flag } from './screens.js';
import { sfx } from './sound.js';
import { strawBoats } from './boats.js';
import { eastWind, southEastWind } from './wind.js';
import { summonedFog } from './mist.js';
import { chapterOfBattle } from './tale.js';
import { hanNum } from './era.js';
import { t, n1, full, cv, zh, join } from './i18n.js';

export const V = { unit: null, mode: 'move', busy: false, over: null, redraw() {}, ended() {}, dialog: null };
const b = () => G.s.battle;
const un = B.un, kind = (u) => t(TYPES[u.type].name), kindLow = (u) => (zh() ? kind(u) : kind(u).toLowerCase());
export const unit = () => { const u = b()?.units.find((q) => q.id === V.unit); return u && !u.out && B.sees(b(), u, b().player) ? u : null; };
export const yours = () => b() && b().turn === b().player && !V.busy && !b().winner;
const wait = (ms) => new Promise((r) => setTimeout(r, ms / [1, 0.6, 1, 2.2][SET.battleSpeed]));

const ICON = {
  f: '<ellipse cx="18" cy="46" rx="12" ry="3.5" fill="#1b2a12" opacity=".35"/><ellipse cx="42" cy="50" rx="13" ry="3.5" fill="#1b2a12" opacity=".35"/><ellipse cx="30" cy="30" rx="9" ry="2.5" fill="#1b2a12" opacity=".3"/><path d="M18 40v7M42 44v7M30 26v6" stroke="#4a3018" stroke-width="3"/><path d="M6 42l12-28 12 28zM30 46l12-30 12 30zM20 30l10-22 10 22z" fill="#2c5a31"/><path d="M18 14l-6 13 6-3zM42 16l-6 14 6-3zM30 8l-5 12 5-3z" fill="#4d8c4f"/><path d="M12 38l6-3 6 3M36 42l6-3 6 3" stroke="#1c3d20" fill="none" stroke-width="1.2"/>',
  h: '<ellipse cx="30" cy="50" rx="28" ry="5" fill="#4a3c1a" opacity=".3"/><path d="M0 48q10-26 24-12q6-16 20-4q8-6 16 16z" fill="#a08a4c"/><path d="M0 48q10-26 24-12q4 6 0 12z" fill="#7a6531" opacity=".6"/><path d="M44 32q8-6 16 16H46z" fill="#7a6531" opacity=".5"/><path d="M8 40q6-10 12-5M28 34q6-6 11 0M14 46q9-3 18 0M42 42q5-3 10 1" stroke="#5e4c22" fill="none" stroke-width="1.6"/><path d="M12 30q4-4 8 0M34 24q4-3 7 1" stroke="#d8c57f" fill="none" stroke-width="1.4"/>',
  m: '<ellipse cx="30" cy="52" rx="29" ry="4" fill="#2a2620" opacity=".35"/><path d="M0 52L20 10l10 18 8-10 22 34z" fill="#7b7468"/><path d="M20 10L8 40l12-6 6 8 4-14z" fill="#4f4a42" opacity=".75"/><path d="M38 18l-8 12 8-3 8 10 14 15z" fill="#4f4a42" opacity=".55"/><path d="M20 10l-6 11 6-3 4 4 3-6zM38 18l-4 6 5-2 3 4z" fill="#f4f0e4"/><path d="M12 42l6-8M24 44l5-9M44 44l6-8M36 34l4-4" stroke="#322e27" fill="none" stroke-width="1.4"/><path d="M8 48v-4M10 48v-6M50 50v-5" stroke="#2c5a31" stroke-width="3"/>',
  r: '<path d="M0 0h60v60H0z" fill="#2f6f8c" opacity=".35"/><path d="M0 12q7-5 15 0t15 0 15 0 15 0M0 30q7-5 15 0t15 0 15 0 15 0M0 48q7-5 15 0t15 0 15 0 15 0" stroke="#d3ecf4" stroke-width="2.2" fill="none"/><path d="M6 21q5-3 10 0t10 0M34 39q5-3 10 0t10 0M16 56q5-3 10 0" stroke="#1d526b" stroke-width="1.6" fill="none"/>',
  b: '<path d="M0 0h60v60H0z" fill="#2f6f8c" opacity=".35"/><path d="M0 14h60v32H0z" fill="#a8783f"/><path d="M0 14h60v6H0z" fill="#c79656"/><path d="M0 46h60v-5H0z" fill="#6e4a22"/><path d="M8 14v32M18 14v32M28 14v32M38 14v32M48 14v32" stroke="#5e3d1c" stroke-width="1.8"/><path d="M0 14h60M0 46h60" stroke="#3b250f" stroke-width="3"/><path d="M0 50h60" stroke="#1a2c36" opacity=".3" stroke-width="5"/>',
  w: '<path d="M0 8h60v52H0z" fill="#9a917f"/><path d="M0 8V0h10v8h10V0h10v8h10V0h10v8h10v52M0 24h60M0 42h60M16 8v16M42 8v16M30 24v18M12 42v18M46 42v18" stroke="#5d5547" stroke-width="2" fill="none"/><path d="M0 8h60v5H0z" fill="#c4bba6"/><path d="M0 54h60v6H0z" fill="#4a4338" opacity=".4"/><path d="M0 0h10v8H0zM20 0h10v8H20zM40 0h10v8H40z" fill="#b2a994"/>',
  g: '<path d="M0 8h60v52H0z" fill="#8f8676"/><path d="M12 60V30a18 18 0 0 1 36 0v30z" fill="#4b2d18"/><path d="M30 13v47" stroke="#2c190c" stroke-width="2"/><path d="M4 4h52l-6-7H10z" fill="#a83227"/>',
  k: '<path d="M10 54V32h40v22z" fill="#a83227"/><path d="M2 34q10-3 12-12h32q2 9 12 12q-28-7-56 0z" fill="#d6a437" stroke="#7a5312"/><path d="M25 54V41h10v13z" fill="#3a1a12"/>',
};
const tile = (k) => (ICON[k] ? `<svg viewBox="0 0 60 60" ${/[wgbr]/.test(k) ? 'preserveAspectRatio="none"' : ''} aria-hidden="true">${ICON[k]}</svg>` : '');

function shade() {                              // which squares the chosen unit can use now
  const q = b(), u = unit(), go = new Set(), hit = new Set(); if (!u || !yours() || u.side !== q.player) return { go, hit };
  if (V.mode === 'move') { if (!u.moved && !u.done) for (const k of B.reach(q, u).keys()) go.add(k); if (!u.done) for (const e of foes()) if (reachToHit(u, e)) hit.add(e.id); }
  if (V.mode === 'fire' || V.mode === 'confuse') for (const e of foes()) if (!B.cannot(q, u, V.mode, e)) hit.add(e.id);
  if (V.mode === 'duel') for (const e of foes()) if (B.canDuel(u, e)) hit.add(e.id);
  return { go, hit };
}
const foes = () => B.live(b(), B.other(b().player)).filter((e) => B.sees(b(), e, b().player));
function reachToHit(u, e) {                     // the best square to attack e from (or null)
  if (u.done) return null; const from = [];
  for (const k of B.reach(b(), u).keys()) { const p = { x: k % B.W, y: Math.floor(k / B.W) }; if (B.inRange(u, e, p)) from.push({ ...p, v: B.LAND[B.at(b(), p.x, p.y)].def * 3 + (u.type === 'archer' && B.dist(p, e) === 2 ? 2 : 0) - B.dist(u, p) * 0.05 }); }
  return from.sort((p, q) => q.v - p.v)[0] || null;
}

export function battleScreen() {
  const q = b(), u = unit(), s = shade(), me = q.player, act = yours() && u && !u.done && u.side === me, foe = B.other(me), owner = { a: q.lord, d: q.foe };
  const cells = [...q.land].map((k1, k) => { const x = k % B.W, y = Math.floor(k / B.W), on = B.unitAt(q, x, y), seen = on && B.sees(q, on, me), burn = burning(q, x, y), ash = !burn && burnt(q, x, y), murk = q.weather === 'fog' && !burn && !B.near(q, x, y, me), land = t(B.LAND[k1].name);
    const hv = ((x * 7349 + y * 9151 + x * y * 31) % 97) / 97, wet = (xx, yy) => { const kk = q.land[yy * B.W + xx]; return xx >= 0 && yy >= 0 && xx < B.W && yy < B.H && (kk === 'r' || kk === 'b'); },
      shore = k1 === 'r' || k1 === 'b' ? '' : (wet(x, y - 1) ? ' sn' : '') + (wet(x, y + 1) ? ' ss' : '') + (wet(x - 1, y) ? ' sw' : '') + (wet(x + 1, y) ? ' se' : '');
    return `<button class="cell t-${k1}${shore}${hv > 0.5 ? ' alt' : ''}${burn ? ' burning' : ash ? ' burnt' : ''}${murk ? ' murk' : ''}${s.go.has(k) ? ' go' : ''}${seen && s.hit.has(on.id) ? ' hit' : ''}${u && u.x === x && u.y === y ? ' sel' : ''}" data-act="cell" data-x="${x}" data-y="${y}" tabindex="-1" style="--b:${(0.93 + hv * 0.14).toFixed(3)};--r:${Math.round(hv * 40)}%;--s:${hv > 0.5 ? -1 : 1}" title="${seen ? t('{u}: {n} {k}, on ', { u: un(on), n: fmt(on.n), k: kindLow(on) }) : ''}${land}${B.LAND[k1].def > 0 ? t(' (protects)') : B.LAND[k1].def < 0 ? t(' (exposed)') : ''}${burn ? t(' (burning)') : ash ? t(' (burnt)') : ''}${murk ? t(' (lost in fog)') : ''}" aria-label="${seen ? un(on) : land} ${x + 1},${y + 1}">${tile(k1)}</button>`; }).join('');
  const units = q.units.filter((v) => !v.out && B.sees(q, v, me)).map((v) => { const lord = owner[v.side];
    return `<div class="unit ${v.done && v.side === q.turn ? 'done' : ''} ${v.hidden ? 'hid' : ''}" data-u="${v.id}" style="left:${(v.x / B.W) * 100}%;top:${(v.y / B.H) * 100}%;--c:${LORDS[lord].color}"><i class="banner${v.side === 'd' ? ' flip' : ''}"><span>${cv(LORDS[lord].flag)}</span></i><img class="${v.type}${v.side === 'd' ? ' flip' : ''}" src="${soldier(v.type)}" alt=""><b>${cv(TYPES[v.type].zh)} ${fmt(v.n)}</b>${v.confused ? `<i class="daze" title="${t('Confused')}">💫</i>` : ''}</div>`; }).join('');
  const row = (v) => `<tr class="${v.id === V.unit ? 'on' : ''} ${v.out ? 'out' : ''}" ${v.out ? '' : `data-act="unit" data-id="${v.id}" tabindex="0"`}><td>${v.o ? face(v.o, 26, owner[v.side]) : ''}</td><td>${un(v)}<small>${kind(v)}</small></td><td class="n">${v.out ? t('Routed') : fmt(v.n)}</td><td>${v.out ? '' : v.confused ? t('Confused') : v.hidden ? t('Hidden') : v.side === q.turn ? (v.done ? t('Done') : v.moved ? t('Moved') : t('Ready')) : ''}</td></tr>`;
  const lost = (v) => !v.out && !B.sees(q, v, me), veiled = q.units.some((v) => v.side === foe && lost(v));
  const unknown = (v) => `<tr class="lost"><td>${v.o ? face(v.o, 26, owner[v.side]) : ''}</td><td>${un(v)}<small>${kind(v)}</small></td><td class="n">?</td><td>${t('In the fog')}</td></tr>`;
  const why = (k) => (act ? B.cannot(q, u, k) : t('Choose one of your units that is ready.'));
  const btn = (mode, label, key, off, tip) => `<button data-act="mode" data-mode="${mode}" class="${V.mode === mode ? 'on' : ''}" ${off ? 'disabled' : ''} title="${tip || label} (${key})">${label}<kbd>${key}</kbd></button>`;
  const days = SET.battleDays - q.day + 1, hint = q.winner ? '' : !yours() ? t('{l} is moving…', { l: lordName(owner[q.turn]) }) : !u ? t('Choose one of your units.') : u.side !== me ? t('{u}: {n} {k}, war {w}, intellect {i}, leadership {d}.', { u: un(u), n: fmt(u.n), k: kindLow(u), w: u.war, i: u.int, d: u.lead }) : u.done ? t('{u} has acted. Choose another unit, or end the turn.', { u: un(u) }) : V.mode === 'move' ? t('{u}: click a blue square to move, or a red enemy to attack.', { u: un(u) }) : V.mode === 'duel' ? t('Click an enemy general beside you to challenge him.') : join(t('Click a red enemy within 3 squares.'), n1(u.sp, '{n} stratagem left.', '{n} stratagems left.'));
  return `<section class="split battle"><div class="pane fieldbox"><div class="field-grid" id="field">${cells}${units}${flamesHTML(q)}${skyHTML(q)}</div></div><aside class="pane side">
    <h1>${zh() ? t('The battle of {c}', { c: cv(CITIES[q.to].zh) }) : `${CITIES[q.to].zh} The battle of ${CITIES[q.to].name}`}</h1><p>${join(t('Day {d} of {n}.', { d: q.day, n: SET.battleDays }), me === 'a' ? join(t('Rout every defender or enter the palace.'), n1(days, '{n} day left.', '{n} days left.')) : n1(days, 'Hold out {n} more day, or rout them all.', 'Hold out {n} more days, or rout them all.'))}</p>
    ${windHTML(q)}${q.windCalled ? `<button data-act="replaywind" ${yours() ? '' : 'disabled'} title="${t('Watch Zhuge Liang call the east wind again')}">▶ ${t('Replay the east wind')}</button>` : ''}
    ${(() => { const ch = chapterOfBattle(q); return ch ? `<button data-act="novelof" data-ch="${ch}" title="${t('Open the novel at the chapter this battle recalls')}">📖 ${t('Read chapter {n} of the novel', { n: zh() ? hanNum(ch) : ch })}</button>` : ''; })()}
    <p class="hint" aria-live="polite">${hint}</p>
    <div class="cmds">${btn('move', t('Move and attack'), '1', !act)}${btn('fire', t('Fire'), '2', !!why('fire'), why('fire') || t('Stratagem: burn an enemy within 3 squares'))}${btn('confuse', t('Confusion'), '3', !!why('confuse'), why('confuse') || t('Stratagem: the enemy unit loses a turn'))}<button data-act="ambush" ${why('ambush') ? 'disabled' : ''} title="${why('ambush') || t('Stratagem: hide in the forest')} (4)">${t('Ambush')}<kbd>4</kbd></button>${u && u.o === 'zhugeliang' ? `<button data-act="wind" ${why('wind') ? 'disabled' : ''} title="${why('wind') || t('Stratagem: call the east wind, once per battle')} (6)">${t('Call east wind')}<kbd>6</kbd></button><button data-act="mist" ${why('mist') ? 'disabled' : ''} title="${why('mist') || t('Stratagem: summon fog, once per battle')} (7)">${t('Summon fog')}<kbd>7</kbd></button><button data-act="arrows" ${why('arrows') ? 'disabled' : ''} title="${why('arrows') || t('Stratagem: borrow arrows with straw boats, in fog, once per battle')} (8)">${t('Borrow arrows')}<kbd>8</kbd></button>` : ''}${btn('duel', t('Duel'), '5', !act || !foes().some((e) => B.canDuel(u, e)), t('Challenge an enemy general beside you'))}<button data-act="undomove" ${act && u.was ? '' : 'disabled'} title="${t('Take the move back')} (Ctrl+Z)">${t('Undo move')}</button></div>
    <div class="row"><button class="main" data-act="endturn" ${yours() ? '' : 'disabled'} title="${t('End turn')} (E)">${t('End turn')}</button><button data-act="auto" ${yours() ? '' : 'disabled'} title="${t('The battle is played to its end for you')}">${t('Let the officers fight')}</button><button data-act="retreat" ${yours() ? '' : 'disabled'}>${me === 'a' ? t('Retreat') : t('Abandon the city')}</button></div>
    <h2>${flag(owner[me])} ${t('Your units')} <small>${fmt(B.strength(q, me))}</small></h2><table class="list units"><tbody>${q.units.filter((v) => v.side === me).map(row).join('')}</tbody></table>
    <h2>${flag(owner[foe])} ${lordName(owner[foe])} <small>${veiled ? '?' : fmt(B.strength(q, foe))}</small></h2><table class="list units"><tbody>${q.units.filter((v) => v.side === foe && (!v.hidden || B.inFog(q, v, me))).map((v) => (lost(v) ? unknown(v) : row(v))).join('')}</tbody></table>
    <h2>${t('What happened')}</h2><ol class="log">${q.log.slice(-7).reverse().map((l) => `<li>${l}</li>`).join('')}</ol></aside></section>`;
}

// ---- showing an act
function draw() { const was = {}; document.querySelectorAll('.unit').forEach((n) => { was[n.dataset.u] = [n.style.left, n.style.top]; }); V.redraw();
  document.querySelectorAll('.unit').forEach((n) => { const p = was[n.dataset.u]; if (!p || (p[0] === n.style.left && p[1] === n.style.top)) return; const to = [n.style.left, n.style.top]; n.style.transition = 'none'; [n.style.left, n.style.top] = p; n.getBoundingClientRect(); n.style.transition = ''; [n.style.left, n.style.top] = to; }); }
function float(hits) {
  const f = document.getElementById('field'); if (!f) return;
  hits.forEach((h, i) => { const u = b()?.units.find((q) => q.id === h.id); if (!u || (!u.out && !B.sees(b(), u, b().player))) return; const n = document.createElement('div'); n.className = 'pop'; n.textContent = [h.word && t(h.word), h.n ? `−${fmt(h.n)}` : ''].filter(Boolean).join(' '); n.style.left = `${((u.x + 0.5) / B.W) * 100}%`; n.style.top = `${(u.y / B.H) * 100}%`; n.style.animationDelay = `${i * 0.12}s`; f.append(n); setTimeout(() => n.remove(), 1700); });
}
async function show(r) {
  save(); draw(); if (!r) return;
  if (r.hits?.spread) { sfx('fire'); await wait(900); }   // watch it catch before the losses are called
  if (r.hits?.length) { sfx(r.hits.some((h) => h.word === 'Fire') ? 'fire' : r.hits.some((h) => h.n) ? 'clash' : 'tap'); float(r.hits); }
  if (r.duel && V.dialog) await V.dialog(r.duel);
}
export function duelHTML(d) {
  const q = b() || V.over, a = q.units.find((u) => u.id === d.a), e = q.units.find((u) => u.id === d.b), own = { a: q.lord, d: q.foe }, last = d.rounds[d.rounds.length - 1] || [100, 100], col = (u, hp) => `<div><img data-o="${u.o}" src="${portrait(u.o, own[u.side])}" alt=""><b>${full(OFFICERS[u.o])}</b><small>${t('War {n}', { n: u.war })}</small><span class="meter"><i style="width:${hp}%"></i></span></div>`;
  return `<h2>${zh() ? cv('单挑') : '单挑 Duel'}</h2><div class="duel">${col(a, last[0])}<span>VS</span>${col(e, last[1])}</div><p>${d.refused ? t('{e} refuses to fight. His soldiers lose heart.', { e: un(e) }) : t("They fight {n} rounds, and <b>{w}</b> wins. The loser's soldiers scatter in confusion.", { n: d.rounds.length, w: un(q.units.find((u) => u.id === d.winner)) })}</p>`;
}

// ---- the person's acts. Each gives '' or why it could not be done
const ready = () => t('Choose one of your units that is ready.');
export function choose(id) { V.unit = id; V.mode = 'move'; sfx('tap'); V.redraw(); }
async function done(r) { V.busy = true; try { await show(r); } finally { V.busy = false; } if (!b() || b().winner) return finish(); V.mode = 'move'; const u = unit(); if (!u || u.done) { const n = B.live(b(), b().player).find((q) => !q.done); if (n) V.unit = n.id; } V.redraw(); }
export async function moveTo(x, y) { const u = unit(); if (!yours() || !u || u.side !== b().player || u.done) return ready(); if (u.moved) return t('{u} has already moved.', { u: un(u) }); if (!B.canReach(b(), u, x, y)) return t('That square is too far.'); const met = B.move(b(), u, x, y); sfx('step'); await done(null); return met; }
export async function hit(id, mode = V.mode) {
  const q = b(), u = unit(), e = q.units.find((v) => v.id === id && !v.out && B.sees(q, v, q.player)); if (!yours() || !u || u.side !== q.player || u.done) return ready(); if (!e || e.side === u.side) return t('That is not an enemy you can see.');
  if (mode === 'duel') { if (!B.canDuel(u, e)) return t('A duel needs an enemy general on the next square, once per battle.'); await done(B.duel(q, u, e)); return ''; }
  if (mode === 'fire' || mode === 'confuse') { const why = B.cannot(q, u, mode, e); if (why) return why; await done(B.stratagem(q, u, mode, e)); return ''; }
  const from = reachToHit(u, e); if (!from) return t('{e} is out of reach.', { e: un(e) });
  if (from.x !== u.x || from.y !== u.y) { const met = B.move(q, u, from.x, from.y); V.busy = true; draw(); await wait(260); V.busy = false; if (q.winner || !B.inRange(u, e)) { await done(null); return met; } }
  await done(B.strike(q, u, e)); return '';
}
export async function callWind() { const u = unit(), why = !yours() || !u || u.side !== b().player ? ready() : B.cannot(b(), u, 'wind'); if (why) return why; const r = B.stratagem(b(), u, 'wind'); save(); await playWind(); await done(r); return ''; }
async function playWind() { V.busy = true; try { sfx('wind'); await eastWind(); } finally { V.busy = false; } }
export async function replayWind() { if (!b()?.windCalled) return t('The east wind has not been called in this battle.'); if (!yours()) return t('It is not your turn.'); await playWind(); V.redraw(); return ''; }
export async function summonFog() { const u = unit(), why = !yours() || !u || u.side !== b().player ? ready() : B.cannot(b(), u, 'mist'); if (why) return why; const r = B.stratagem(b(), u, 'mist'); save(); V.busy = true; try { sfx('mist'); await summonedFog(); } finally { V.busy = false; } await done(r); return ''; }
export async function borrowArrows() { const u = unit(), why = !yours() || !u || u.side !== b().player ? ready() : B.cannot(b(), u, 'arrows'); if (why) return why; const r = B.stratagem(b(), u, 'arrows'); save(); V.busy = true; try { sfx('drum'); await strawBoats(); } finally { V.busy = false; } await done(r); return ''; }
export async function ambush() { const u = unit(), why = !yours() || !u || u.side !== b().player ? ready() : B.cannot(b(), u, 'ambush'); if (why) return why; await done(B.stratagem(b(), u, 'ambush')); return ''; }
export function undo() { const u = unit(); if (!yours() || !u || !B.undoMove(b(), u)) return t('There is no move to take back.'); save(); draw(); return ''; }
export async function endTurn() { if (!yours()) return t('It is not your turn.'); const h = B.endTurn(b()); await show({ hits: h }); await rivalTurn(); return ''; }
export async function rivalTurn() {              // also goes on with a turn a reload interrupted
  if (V.busy || !b()) return; V.busy = true;
  while (b() && !b().winner && b().turn !== b().player) {
    const r = B.step(b()); if (!r) { const h = B.endTurn(b()); await show({ hits: h }); break; }
    if (r.southeast) { save(); sfx('wind'); await southEastWind(); }   // watch Zhou Yu call it before the field changes
    await show(r); await wait(r.hits.length ? 650 : 260);
  }
  V.busy = false; if (!b()) return; if (b().winner) return finish();
  V.unit = B.live(b(), b().player).find((q) => !q.done)?.id || null; V.mode = 'move'; V.redraw();
}
export async function auto() { if (!yours()) return t('It is not your turn.'); B.fightOut(b()); save(); V.redraw(); finish(); return ''; }
export function retreat() { if (!yours()) return t('It is not your turn.'); const q = b(); q.winner = B.other(q.player); if (q.player === 'a') B.note(q, t('You ordered a retreat.')); finish(); return ''; }
let ending = false;
function finish() { if (ending || !b()) return; ending = true; V.over = b(); V.unit = null; V.redraw(); try { V.ended(b()); } finally { ending = false; } }
