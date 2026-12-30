/* The program: which screen is open, what each click and key does, and what the person's AI can do. */
import { PEOPLE, PLACES, HEROES, SEASONS } from './data.js';
import { SET, saveSettings } from './settings.js';
import * as g from './game.js';
import * as contest from './contest.js';
import { chooseScreen, mapScreen, placeScreen, peopleScreen, eventScreen, reportScreen, chaptersScreen, personHTML, fmt } from './screens.js';
import { EVENTS } from './events.js';
import { clubScreen } from './club.js';
import { bookScreen, fillBook, reachedMap, variant, COUNT as BOOKLEN, SIZES, indexReady } from './book.js';
import * as say from './speak.js';
import * as song from './theme.js';
song.setOnChange(() => render());
indexReady.then(() => render());
import { seasonURL } from './weather.js';
import { sfx } from './sound.js';
import { t, T, LANG, LANGS, setLang } from './i18n.js';

const { G } = g, $ = (q) => document.querySelector(q);
const ui = { hero: 'xifeng', screen: 'choose', person: null, chapter: null, sort: null, line: '', bad: false, bookChapter: Math.min(BOOKLEN, Math.max(1, +forge.kv.get('book') || 1)), bookFrom: 'map', bookSize: SIZES.includes(+forge.kv.get('bookfont')) ? +forge.kv.get('bookfont') : 18 };
const look = new URLSearchParams(location.search).get('look');

function theme() { const th = localStorage.getItem('desk:theme') || document.documentElement.dataset.palmtopTheme || 'system'; document.documentElement.dataset.theme = th === 'light' || th === 'dark' ? th : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; }
theme(); addEventListener('storage', theme); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme); forge.onTheme?.(theme);

// ---------------------------------------------------------------- drawing
const WORDS = { '#tomap': [['Garden', '园图'], ['The garden', '大观园图'], 'M'], '#topeople': [['People', '人物'], ['Everyone in the house', '阖府人物'], 'P'], '#tochapters': [['Chapters', '回目'], ['Every chapter so far, and your poems', '历来回目与诗稿'], 'C'], '#tobook': [['Book', '原著'], ['Read the novel itself, all 120 chapters (press again to go back)', '阅读原著全文，一百二十回（再按则返回）'], 'B'], '#newgame': [['Choose who', '另择一人'], ['Go to the first screen. Your game stays saved', '回到卷首，此局仍存']], '#help': [['How to play', '玩法'], ['How to play', '玩法']], '#settings': [['Settings', '设置'], ['Settings', '设置']], '#end': [['End season', '结束本季'], ['End the season', '结束本季'], 'E'] };
// where the game itself says we must be: an event, the club or a report come before anything else
const forced = () => { const s = G.s; return !s ? 'choose' : s.contest ? 'club' : s.event ? 'event' : s.report ? 'report' : null; };
function screenNow() { if (ui.screen === 'book') return 'book'; if (ui.screen === 'choose' || !G.s) return 'choose'; const f = forced(); return f === 'report' && G.s.over && ['chapters', 'people'].includes(ui.screen) ? ui.screen : f || (['map', 'place', 'people', 'chapters'].includes(ui.screen) ? ui.screen : 'map'); }
function render() {
  const s = G.s, scr = screenNow(), act = document.activeElement?.dataset, keep = act?.act || act?.in ? { ...act } : null, tops = [...document.querySelectorAll('.scroll, .side, .city')].map((n) => n.scrollTop);
  ui.bookTop = document.querySelector('#bookpage')?.scrollTop || 0;
  say.keep(scr === 'book' ? `b${ui.bookChapter}${variant()}` : scr === 'event' ? `e${g.eventNow().id}${LANG}` : '');   // reading stops when its page is gone
  $('#view').innerHTML = { choose: () => chooseScreen(ui), map: mapScreen, place: placeScreen, people: () => peopleScreen(ui), chapters: () => chaptersScreen(ui), book: () => bookScreen(ui), event: eventScreen, club: clubScreen, report: reportScreen }[scr]();
  if (ui.last === scr) document.querySelectorAll('.scroll, .side, .city').forEach((n, i) => { n.scrollTop = tops[i] || 0; }); ui.last = scr;
  if (keep) [...document.querySelectorAll('#view [data-act], #view [data-in]')].find((n) => ['act', 'id', 'kind', 'in', 'key'].every((k) => n.dataset[k] === keep[k]))?.focus({ preventScroll: true });
  if (scr === 'club' && !document.activeElement?.closest?.('#view .slip, dialog') && !look) $('#view .slip, #view .main')?.focus({ preventScroll: true });   // Enter and Tab write the poem
  if (scr === 'book') ui.filled = fillBook(ui); else say.relight();
  const play = s && !['choose', 'book'].includes(scr) || (s && scr === 'book' && ui.bookFrom !== 'choose'), free = play && !forced();
  for (const [q, [label, tip, key]] of Object.entries(WORDS)) { $(q).textContent = T(label); $(q).title = T(tip) + (key ? ` (${key})` : ''); }
  for (const [q, v] of [['#tomap', 'map'], ['#topeople', 'people'], ['#tochapters', 'chapters']]) { $(q).hidden = !(free || (play && s.over && v !== 'map')); $(q).classList.toggle('on', scr === v); }
  $('#tobook').hidden = false; $('#tobook').classList.toggle('on', scr === 'book');
  $('#end').hidden = !free || scr === 'book'; $('#newgame').hidden = !play; $('#sound').textContent = SET.sound ? '🔊' : '🔇'; $('#sound').title = t('Sound on or off', '开关声音');
  song.hush(say.speaking()); $('#music').hidden = !song.available(); $('#music').textContent = song.isOn() ? '🎵' : '🔕'; $('#music').classList.toggle('muted', !song.isOn()); $('#music').title = `${t('Theme song', '主题曲')}: ${song.isOn() ? t('on', '开') : t('off', '关')}`;
  $('#lang').innerHTML = LANGS.map(([c, l]) => `<option value="${c}" ${c === LANG ? 'selected' : ''}>${l}</option>`).join('');
  const one = (icon, k, n, low) => `<span class="${low ? 'low' : ''}" title="${T(g.NAMES[k])}">${icon} <i>${T(g.NAMES[k])}</i> <b>${fmt(n)}</b></span>`;
  $('#res').innerHTML = play ? `<span><b>${T(g.dateOf(s.turn))}</b></span>${one('💰', 'silver', s.silver, s.silver < 400)}${one('🏮', 'face', s.face, s.face < 30)}${one('🌸', 'harmony', s.harmony, s.harmony < 25)}${one('🕸️', 'scandal', s.scandal, s.scandal > 50)}${one('🪷', 'merit', s.merit)}` : '';
  $('#line').textContent = T(ui.line); $('#line').className = ui.bad ? 'bad' : '';
  $('#counts').textContent = play ? `${T(PEOPLE[s.hero].name)}  ·  ${t(`season ${s.turn + 1} of ${SET.seasons}`, `第${s.turn + 1}季，共${SET.seasons}季`)}${free ? `  ·  ${t(`${s.orders} orders left`, `尚可行${s.orders}事`)}` : ''}` : '';
  document.title = play ? `${T(PEOPLE[s.hero].name)}, ${T(g.dateOf(s.turn))} · ${t('Hong Lou Meng', '红楼梦')}` : '红楼梦 Hong Lou Meng';
}
const tell = (text, ok = true) => { ui.line = text; ui.bad = !ok; };
function openBook() { if (screenNow() === 'book') { ui.screen = ui.bookFrom === 'choose' || !G.s ? 'choose' : ui.bookFrom; return render(); } ui.bookFrom = screenNow(); ui.screen = 'book'; sfx('tap'); render(); }
// the text blocks read aloud on the open book chapter or story event
const textEls = (scr) => [...document.querySelectorAll(scr === 'book' ? '#bookbody h1, #bookbody p:not(.muted)' : '.tale .couplet p, .tale .body')];
// a chapter has been read to its end: with "read on" set, turn to the next one and read that
async function readOn(n) {
  if (!say.autoOn() || screenNow() !== 'book' || ui.bookChapter !== n || n >= BOOKLEN) return;
  bookTo(n + 1); await ui.filled;
  if (screenNow() === 'book' && ui.bookChapter === n + 1 && !say.speaking()) readAloud(true);
}
// read aloud what is open: the chapter in the book, or the story of the event (at: a point to start from, when one was clicked)
function readAloud(on, at) {
  const scr = screenNow(); if (!['book', 'event'].includes(scr)) return { ok: false, why: 'Open the book or a story event first.' };
  if (on === false || (on == null && say.speaking())) { say.stop(); render(); return { ok: true, reading: false }; }
  const els = () => textEls(scr);
  if (!els().length) return { ok: false, why: 'The text has not loaded yet.' };
  const r = say.read(scr === 'book' ? `b${ui.bookChapter}${variant()}` : `e${g.eventNow().id}${LANG}`, els, say.langCode(scr === 'book'), render, at, scr === 'book' ? () => readOn(ui.bookChapter) : null);
  if (!r.ok) { tell(r.why, false); render(); }
  return r;
}
function bookSize(d) { const i = SIZES.indexOf(ui.bookSize); ui.bookSize = d === 0 ? 18 : SIZES[Math.min(SIZES.length - 1, Math.max(0, (i < 0 ? 2 : i) + d))]; forge.kv.set('bookfont', String(ui.bookSize)); render(); return ui.bookSize; }
function bookTo(n) { ui.bookChapter = Math.min(BOOKLEN, Math.max(1, n)); forge.kv.set('book', String(ui.bookChapter)); render(); }
function open(screen) { ui.screen = screen; if (screen === 'chapters') ui.chapter = null; if (G.s && !look && screen !== 'book') { G.s.view = screen; g.save(); } render(); $('.city, .scroll')?.scrollTo(0, 0); }
function did(r, sound = 'order') { tell(r.text, r.ok); sfx(r.ok ? sound : 'no'); render(); return r; }

// a small window; resolves to the value of the button pressed (Esc: null)
function dialog(html, buttons) {
  if (look) return Promise.resolve(null);
  return new Promise((yes) => { const d = document.createElement('dialog'); d.innerHTML = `${html}<div class="row end">${buttons.map(([label, , main], i) => `<button data-i="${i}" class="${main === false ? '' : 'main'}">${label}</button>`).join('')}</div>`; let v = null;
    d.addEventListener('click', (e) => { const n = e.target.closest('.row.end [data-i]'); if (n) { v = buttons[n.dataset.i][1]; if (typeof v === 'function') v = v(d); d.close(); } }); d.addEventListener('close', () => { d.remove(); yes(v); }); document.body.append(d); d.showModal(); (d.querySelector('input, select') || d.querySelector('.main'))?.focus(); });
}

// ---------------------------------------------------------------- the game going round
async function begin(hero = ui.hero) {
  const kept = g.load(); if (kept && !kept.over && !(await dialog(`<h2>${t('Start a new game?', '另开一局？')}</h2><p>${t('Your saved game will be replaced. This can’t be undone.', '已存之局将被替去，不可复原。')}</p>`, [[t('Keep my game', '留着旧局'), false, false], [t('Start new', '另开新局'), true]]))) return false;
  g.newGame(hero); ui.person = null; tell(['The keys are in your hand. Click a place in the garden to begin.', '钥匙已在你手中。点园中一处，便可行事。']); sfx('drum'); open('map'); return true;
}
function resume() { const s = g.load(); if (!s) return false; G.s = s; tell(['Welcome back.', '前缘再续。']); open(s.view || 'map'); return true; }
async function endSeason(ask = true) {
  if (!G.s || forced() || ui.screen === 'choose') return false;
  if (ask && G.s.orders && !(await dialog(`<h2>${t('End the season?', '结束本季？')}</h2><p>${t(`You can still give ${G.s.orders} ${G.s.orders === 1 ? 'order' : 'orders'}.`, `本季尚可行${G.s.orders}事。`)}</p>`, [[t('Go back', '且慢'), false, false], [t('End season', '结束本季'), true]]))) return false;
  sfx('drum'); g.endSeason(); tell(''); open('map'); return true;
}
function give(kind, p) { const r = g.order(kind, p); if (r.contest) { contest.startContest(); } return did(r, r.contest ? 'drum' : 'order'); }
function choose(i) { const r = g.choose(i); did(r, 'step'); if (r.ok && G.s.over) sfx(['fulfilled', 'standing'].includes(G.s.over) ? 'won' : 'lost'); if (r.ok) { tell(''); render(); } return r; }
function pick(k) { const r = contest.pick(k); did(r, 'tap'); if (r.ok && G.s.contest.result) sfx(G.s.contest.result.place === 1 ? 'won' : 'order'); return r; }

const help = () => dialog(`<h2>${t('How to play', '玩法')}</h2><ul><li>${t(`Each season you can give ${SET.orders} orders. Every place in the garden has its own business and its own people.`, `每季可行${SET.orders}事。园中各处，各有其事，各有其人。`)}</li><li>${t('The household costs more than it earns, and more every season. Cut costs, let garden plots or press for rents, but watch harmony: at zero the household falls apart.', '用度逐季见涨，入不敷出。可裁减、可承包、可催租，只是须顾着和睦：和睦一尽，家便散了。')}</li><li>${t('Every season ends with an episode of the story and a choice to make. Some choices open only to those who are trusted.', '每季之末，必有一回故事，由你定夺。有些路，须得人心方走得通。')}</li><li>${t('Daiyu and Grandmother grow weaker, most of all in winter. Send the doctor.', '黛玉、贾母身子日弱，冬日尤甚，须常延医。')}</li><li>${t('At the poetry club, choose four lines that rhyme and hang together. Good poems bring harmony and standing.', '诗社联句，须押韵而气脉贯通。诗好，则家中和睦，外头体面。')}</li><li>${t('In the last winter the Guard searches the house. What it finds is up to you. The game saves itself.', '第四年冬，锦衣军至。查出什么来，全在你平日所为。此局自动存档。')}</li></ul>`, [[t('Close', '知道了'), true]]);
async function settings() {
  const r = await dialog(`<h2>${t('Settings', '设置')}</h2><label class="field">${t('Orders each season', '每季可行之事')} <input type="number" name="orders" min="2" max="8" value="${SET.orders}"></label><p class="tip">${t('Four is the balance the game was made for. More is easier. It applies from the next season.', '以四为宜；多则易，少则难。下季起行。')}</p>`, [[t('Cancel', '罢了'), null, false], [t('Save', '存下'), (d) => ({ orders: g.clamp(Math.round(+d.querySelector('[name=orders]').value) || 4, 2, 8) })]]);
  if (r) { saveSettings(r); tell(['Settings saved.', '已存。']); render(); }
}
function steps(d, step) {                         // ‹ › buttons and the arrow keys in a large window
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (b) step(+b.dataset.step); });
  d.addEventListener('keydown', (e) => { const k = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (k) { e.preventDefault(); step(k); } });
}
const nav = (i, n) => `<div class="cardnav"><button data-step="-1" aria-label="${t('Previous', '上一')}" title="←">‹</button><span class="muted">${i + 1} / ${n}</span><button data-step="1" aria-label="${t('Next', '下一')}" title="→">›</button></div>`;
function showPerson(p) {
  const ids = Object.keys(PEOPLE); if (!ids.includes(p)) return false; const html = () => personHTML(p, true) + nav(ids.indexOf(p), ids.length);
  sfx('tap'); dialog(`<div class="cardbox">${html()}</div>`, [[t('Close', '关闭'), true]]); const d = [...document.querySelectorAll('dialog')].pop();
  if (d) steps(d, (k) => { p = ids[(ids.indexOf(p) + k + ids.length) % ids.length]; d.querySelector('.cardbox').innerHTML = html(); }); return true;
}
function showPainting(id, season = G.s ? G.s.turn % 4 : 0) {
  const ids = Object.keys(PLACES); if (!ids.includes(id)) return false;
  const html = () => { const url = seasonURL(id, season); return `<figure class="painting"><img data-scene="${id}:${season}" ${url ? `src="${url}"` : ''} alt=""><figcaption><b>${T(PLACES[id].name)}</b><span>${T(PLACES[id].line)}</span><span class="seasons">${SEASONS.map((x, k) => `<button data-season="${k}" class="${k === season ? 'on' : ''}">${T(x)}</button>`).join('')}</span>${nav(ids.indexOf(id), ids.length)}</figcaption></figure>`; };
  sfx('tap'); dialog(`<div class="gallery">${html()}</div>`, [[t('Close', '关闭'), true]]); const d = [...document.querySelectorAll('dialog')].pop(); if (!d) return true; const draw = () => { d.querySelector('.gallery').innerHTML = html(); };
  steps(d, (k) => { id = ids[(ids.indexOf(id) + k + ids.length) % ids.length]; draw(); });
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-season]'); if (b) { season = +b.dataset.season; draw(); } else if (e.target === d || e.target.matches('.painting img')) d.close(); }); return true;
}

// an event's painting, whole; a click on it, or outside the window, closes it
function showEventArt(id) {
  const e = EVENTS.find((x) => x.id === id); if (!e) return false;
  sfx('tap'); dialog(`<figure class="painting"><img src="art/e/${id}.jpg" alt=""><figcaption><b>${T(e.name)}</b></figcaption></figure>`, [[t('Close', '\u5173\u95ed'), true]]);
  const d = [...document.querySelectorAll('dialog')].pop(); d?.addEventListener('click', (ev) => { if (ev.target === d || ev.target.matches('.painting img')) d.close(); }); return true;
}

// ---------------------------------------------------------------- clicks, keys, fields
const DO = {
  hero: (d) => { ui.hero = d.id; sfx('tap'); render(); }, begin: () => begin(), continue: resume, newgame: () => { if (G.s) ui.hero = G.s.hero; ui.screen = 'choose'; ui.line = ''; render(); },
  view: (d) => { if (forced() && !(G.s.over && d.view !== 'map')) return; sfx('tap'); open(d.view); }, place: (d) => { if (forced()) return; G.s.place = d.id; sfx('tap'); open('place'); },
  order: (d) => give(d.kind, d.id), choose: (d) => choose(+d.i), next: () => { if (g.next()) { sfx('order'); tell(['A new season.', '又是一季。']); open('map'); } }, endseason: () => endSeason(),
  line: (d) => pick(+d.id), redraw: () => did(contest.redraw(), 'tap'), leaveclub: () => { if (contest.leave()) { sfx('tap'); tell(''); render(); } },
  speak: () => readAloud(), speakrate: () => { say.cycleRate(); render(); }, speakauto: () => { say.toggleAuto(); render(); }, music: () => { song.toggle(); render(); },
  book: openBook, booksize: (d) => bookSize(+d.d), bookch: (d) => bookTo(+d.id), bookat: (d) => { if (screenNow() !== 'book') openBook(); bookTo(+d.id); }, bookgo: (d) => bookTo(ui.bookChapter + +d.step),
  person: (d) => { ui.person = d.id; render(); }, chapter: (d) => { ui.chapter = +d.id; render(); }, sort: (d) => { ui.sort = { key: d.key, down: ui.sort?.key === d.key ? !ui.sort.down : !['name', 'place'].includes(d.key) }; render(); },
  painting: (d) => showPainting(d.id), eventart: (d) => showEventArt(d.id), help, settings, sound: () => { saveSettings({ sound: !SET.sound }); render(); sfx('order'); },
};
document.addEventListener('click', (e) => { const o = e.target.matches?.('img[data-o]') && e.target.dataset.o; if (o) { e.preventDefault(); e.stopPropagation(); showPerson(o); } }, true);
document.addEventListener('click', (e) => { const n = e.target.closest('[data-act]'); if (n && !n.disabled) DO[n.dataset.act]?.(n.dataset); });
// a click on a sentence (or a heading or poem line) of the book or a story event reads aloud from there
document.addEventListener('click', (e) => {
  const p = e.target.closest?.('#bookbody h1, #bookbody p:not(.muted), .tale .couplet p, .tale .body');
  if (!p || !say.supported || window.getSelection()?.toString()) return;
  const pt = say.pointAt(e.clientX, e.clientY);
  readAloud(true, pt && p.contains(pt.node) ? pt : { node: p, off: 0 });
});
document.addEventListener('input', (e) => { const k = e.target.dataset.in; if (k === 'lang') { setLang(e.target.value); render(); } if (k === 'goto') { G.s.place = e.target.value; open('place'); } });
document.addEventListener('keydown', (e) => {
  if (!$('dialog') && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) {
    const k = e.key.toLowerCase();
    if (screenNow() === 'book') { const d = { arrowleft: -1, arrowright: 1, pageup: -1, pagedown: 1 }[k]; if (d && !(e.target.closest?.('#booklist') && k.startsWith('page'))) { e.preventDefault(); return bookTo(ui.bookChapter + d); } if (k === 'b' || k === 'escape') return openBook(); if (k === '+' || k === '=') return bookSize(1); if (k === '-') return bookSize(-1); if (k === 'r') return readAloud(); }
    else if (k === 'b') return openBook();
    else if (k === 'r' && screenNow() === 'event') return readAloud();
  }
  if ($('dialog') || !G.s || ui.screen === 'choose' || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const key = e.key.toLowerCase(), scr = screenNow(), n = +key;
  if ((key === 'enter' || key === ' ') && e.target.dataset?.act && e.target.tagName !== 'BUTTON') { e.preventDefault(); return DO[e.target.dataset.act](e.target.dataset); }
  if (scr === 'event') { if (n >= 1 && g.eventNow().choices[n - 1]) choose(n - 1); return; }
  if (scr === 'club') { const c = G.s.contest; if (c.result) { if (key === 'e') DO.leaveclub(); } else if (key === 'r') DO.redraw(); else if (c.hand[n - 1] != null) pick(c.hand[n - 1]); return; }
  if (scr === 'report') { if (key === 'e' && !G.s.over) DO.next(); return; }
  if (['people', 'chapters'].includes(scr) && ['arrowdown', 'arrowup'].includes(key)) { e.preventDefault(); const rows = [...document.querySelectorAll('.list tr[data-act]')], i = rows.findIndex((r) => r.classList.contains('on')), r = rows[g.clamp(i + (key === 'arrowdown' ? 1 : -1), 0, rows.length - 1)]; if (r) { DO[r.dataset.act](r.dataset); $('.list tr.on')?.scrollIntoView({ block: 'nearest' }); } return; }
  const go = { m: 'map', p: 'people', c: 'chapters', escape: G.s.over ? 'report' : 'map' }[key]; if (go === 'report') { ui.screen = 'report'; return render(); } if (go) return DO.view({ view: go }); if (key === 'e' && !forced() && scr !== 'book') endSeason();
});

// ---------------------------------------------------------------- the person's AI
const need = (m) => { if (m) throw new Error(m); }, playing = () => need(!G.s || ui.screen === 'choose' ? 'Start or continue a game first.' : ''), free = () => { playing(); const f = forced(); need(f ? { club: 'The poetry club is meeting.', event: 'An event waits for a choice.', report: 'Close the report first.' }[f] : ''); }, res = (r) => { need(r.ok ? '' : r.text[0]); return { text: r.text[0] }; };
forge.operable?.register({
  state: () => { const s = G.s; if (screenNow() === 'book') return { screen: 'book', bookChapter: ui.bookChapter, textSize: ui.bookSize, readingAloud: say.speaking(), readOn: say.autoOn(), themeSong: song.available() ? (song.isOn() ? 'on' : 'off') : 'not made yet', reachedInGame: [...reachedMap().keys()], of: BOOKLEN, language: LANG }; if (!s || ui.screen === 'choose') return { screen: 'choose', hero: ui.hero, saved: !!g.load(), language: LANG }; const e = g.eventNow(), c = s.contest;
    return { screen: screenNow(), language: LANG, readingAloud: say.speaking(), date: g.dateOf(s.turn)[0], season: s.turn + 1, of: SET.seasons, hero: s.hero, wish: HEROES[s.hero].wish[0], wishMet: g.wishMet(), silver: s.silver, standing: s.face, harmony: s.harmony, scandal: s.scandal, goodDeeds: s.merit, danger: g.danger(), ordersLeft: s.orders, seasonBudget: g.budget(), place: s.place, over: s.over, people: Object.fromEntries(Object.entries(s.people).map(([p, x]) => [p, x.left || { affection: x.bond, health: x.health }])),
      event: e ? { name: e.name[0], choices: e.choices.map((x, i) => ({ number: i + 1, what: x.label[0], closed: g.choiceProblem(x)?.[0] })) } : undefined, club: c ? { theme: contest.themeOf().name[0], lineNumber: c.n + 1, lines: c.result ? undefined : c.hand.map((k, i) => ({ number: i + 1, ...contest.line(c.theme, c.n, k), text: contest.line(c.theme, c.n, k).text[0] })), result: c.result || undefined } : undefined }; },
  actions: {
    set_language: { does: 'Show the game in English, simplified or traditional Chinese', args: { language: 'en, zh or zht' }, run: ({ language }) => { need(LANGS.some(([c]) => c === language) ? '' : 'language is en, zh or zht.'); setLang(language); render(); return { language }; } },
    start_game: { does: 'Start a new game (asks the person first when a saved game would be replaced)', args: { hero: 'xifeng, tanchun or baoyu' }, run: async ({ hero }) => { need(HEROES[hero] ? '' : 'hero is xifeng, tanchun or baoyu.'); return { started: await begin(hero) }; } },
    continue_game: { does: 'Continue the saved game', args: {}, run: () => ({ ok: resume() }) },
    open_screen: { does: 'Open the garden map, the people, the chapters, or one place', args: { screen: 'map, people, chapters or place', place: Object.keys(PLACES).join(', ') }, run: ({ screen, place }) => { if (!(G.s?.over && ['people', 'chapters'].includes(screen))) free(); need(['map', 'people', 'chapters', 'place'].includes(screen) ? '' : 'Unknown screen.'); if (screen === 'place') { need(PLACES[place] ? '' : 'Unknown place.'); G.s.place = place; } open(screen); return { screen: screenNow() }; } },
    show_person: { does: 'Show someone’s large portrait and story', args: { person: 'person id' }, run: ({ person }) => { playing(); need(PEOPLE[person] ? '' : 'Unknown person.'); $('dialog')?.close(); showPerson(person); return { person, story: PEOPLE[person].bio[0] }; } },
    show_painting: { does: 'Show a place’s whole painting in a season', args: { place: 'place id', season: 'spring, summer, autumn or winter (optional)' }, run: ({ place, season }) => { playing(); need(PLACES[place] ? '' : 'Unknown place.'); const k = SEASONS.findIndex((x) => x[0].toLowerCase() === season); $('dialog')?.close(); showPainting(place, k >= 0 ? k : undefined); return { place }; } },
    show_event_painting: { does: 'Show the painting of the story event that is open, or of one already told', args: { event: EVENTS.map((e) => e.id).join(', ') }, run: ({ event }) => { playing(); const e = EVENTS.find((x) => x.id === event); need(e && (G.s.event === event || G.s.chapters.some((c) => c.id === event || c.event?.[0] === e.name[0])) ? '' : 'That event has not been told yet.'); $('dialog')?.close(); showEventArt(event); return { event }; } },
    give_order: { does: 'Give a household order', args: { order: Object.entries(g.ORDERS).map(([k, o]) => `${k} (${o.name[0]})`).join(', ') }, run: ({ order }) => { free(); need(g.ORDERS[order] ? '' : 'Unknown order.'); return res(give(order)); } },
    care_for: { does: 'Visit someone, send a gift, or call the doctor', args: { person: 'person id', how: 'visit, gift or doctor' }, run: ({ person, how }) => { free(); need(g.CARES[how] && PEOPLE[person] ? '' : 'Unknown person or care.'); return res(give(how, person)); } },
    end_season: { does: 'End the season (asks the person first when orders are left)', args: {}, run: async () => { free(); return { ended: await endSeason() }; } },
    choose: { does: 'Decide the event that is open', args: { number: 'the choice, from 1' }, run: ({ number }) => { playing(); need(G.s.event ? '' : 'No event is open.'); return res(choose(number - 1)); } },
    write_line: { does: 'Write one of the three lines offered at the poetry club', args: { number: '1 to 3' }, run: ({ number }) => { playing(); const c = G.s.contest; need(c && !c.result ? '' : 'No poem is being written.'); return res(pick(c.hand[number - 1])); } },
    think_again: { does: 'Get three other lines at the club, once a poem', args: {}, run: () => { playing(); return res(did(contest.redraw(), 'tap')); } },
    leave_club: { does: 'Leave the club after the judgement', args: {}, run: () => { playing(); need(G.s.contest?.result ? '' : 'The poem is not finished.'); DO.leaveclub(); return { ok: true }; } },
    next_season: { does: 'Close the report and begin the next season', args: {}, run: () => { playing(); need(G.s.report && !G.s.over ? '' : 'No report is open, or the game is over.'); DO.next(); return { ok: true }; } },
    read_chapter: { does: 'Open one chapter in the list', args: { chapter: 'number, from 1' }, run: ({ chapter }) => { playing(); const c = G.s.chapters[chapter - 1]; need(c ? '' : 'No such chapter.'); if (!G.s.over) free(); open('chapters'); ui.chapter = chapter - 1; render(); return { title: c.title[0].join(' / '), lines: c.lines.map((l) => l.text[0]) }; } },
    read_book: { does: 'Open the novel itself (Cao Xueqin’s 120 chapters) at one chapter; works with or without a game. Without a chapter it just opens the book', args: { chapter: '1 to 120 (optional)' }, run: async ({ chapter } = {}) => { if (chapter != null) { need(chapter >= 1 && chapter <= BOOKLEN ? '' : 'Chapter is 1 to 120.'); ui.bookChapter = Math.round(chapter); forge.kv.set('book', String(ui.bookChapter)); } if (screenNow() !== 'book') openBook(); else render(); const { loadChapter } = await import('./book.js'); const text = await loadChapter(ui.bookChapter); return { chapter: ui.bookChapter, title: text.split('\n')[0], characters: text.length }; } },
    set_book_text_size: { does: 'Make the book’s text larger or smaller', args: { size: 'a size in pixels from 14 to 36, or larger / smaller / normal' }, run: ({ size }) => { if (size === 'larger') return { size: bookSize(1) }; if (size === 'smaller') return { size: bookSize(-1) }; if (size === 'normal') return { size: bookSize(0) }; const n = +size; need(n >= 14 && n <= 36 ? '' : 'Size is 14 to 36.'); ui.bookSize = SIZES.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a); forge.kv.set('bookfont', String(ui.bookSize)); render(); return { size: ui.bookSize }; } },
    read_aloud: { does: 'Read aloud, in Studio\'s voice, the open book chapter or the open story event; on false stops. Without on it starts or stops. With paragraph it starts from that text block (1 is the first heading or paragraph)', args: { on: 'true or false (optional)', paragraph: 'number of the block to start from (optional)' }, run: ({ on, paragraph } = {}) => { let at; if (paragraph != null) { const el = textEls(screenNow())[paragraph - 1]; need(el ? '' : 'No such paragraph on this screen.'); at = { node: el, off: 0 }; } const r = readAloud(paragraph != null ? true : on, at); need(r.ok ? '' : r.why); return { reading: say.speaking() }; } },
    set_theme_song: { does: 'Turn the theme song on or off (it is only there once it has been made)', args: { on: 'true or false (optional: without it, switches)' }, run: ({ on } = {}) => { need(song.available() ? '' : 'The theme song is not there yet.'); const v = song.toggle(on === undefined ? undefined : on === true || on === 'true'); render(); return { themeSong: v }; } },
    set_read_on: { does: 'Turn on or off reading on into the next book chapter when one is finished', args: { on: 'true or false' }, run: ({ on }) => { const v = say.toggleAuto(on === undefined ? undefined : on === true || on === 'true'); render(); return { readOn: v }; } },
  close_book: { does: 'Leave the book and go back to the game', args: {}, run: () => { if (screenNow() === 'book') openBook(); return { screen: screenNow() }; } },
    change_settings: { does: 'Change settings', args: { orders: 'orders each season, 2 to 8', sound: 'true or false' }, run: ({ orders, sound }) => { const c = {}; if (orders != null) c.orders = g.clamp(Math.round(+orders) || 4, 2, 8); if (sound != null) c.sound = !!sound; saveSettings(c); render(); return c; } },
    look: { does: 'A picture of the screen that is open', args: {}, run: () => ({ look: { page: `?look=${screenNow()}&w=1400&h=820`, width: 1400, height: 820 } }) },
  },
});

// ---------------------------------------------------------------- start
setLang(LANG);
if (new URLSearchParams(location.search).has('fresh')) G.fresh = G.readOnly = true;   // ?fresh: as if no game were saved, and saving none (the kept checks)
const kept = g.load(); if (kept) ui.hero = kept.hero;
if (look) {   // ?look=<screen> draws the saved game (or, with none, a fresh one) without saving
  G.readOnly = true; document.body.classList.add('look'); if (look !== 'choose') { if (kept) G.s = kept; else g.newGame('baoyu', 7); ui.screen = look;
    // for checking by eye: &event=<id> shows that event, &over=<ending> that ending, on a fresh game as &hero=
    const q = new URLSearchParams(location.search), e = EVENTS.find((x) => x.id === q.get('event')), over = q.get('over');
    if (e || over) { g.newGame(q.get('hero') || 'baoyu', 7); G.s.turn = e ? e.turn : 15; G.s.event = e ? e.id : 'raid'; if (over) { g.choose(0); G.s.over = over; } }
  }
}
render();
