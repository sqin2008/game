/* Every screen but the poetry club (js/club.js), as HTML strings. */
import { PEOPLE, PLACES, HEROES, LEFT } from './data.js';
import { SET } from './settings.js';
import * as g from './game.js';
import { t, T, LANG } from './i18n.js';
import { poemHTML } from './club.js';
import { seasonURL } from './weather.js';
import { EVENTS } from './events.js';
import { chaptersOf, chapterTitle } from './book.js';
import { readBtn } from './speak.js';

const { G } = g;
export const fmt = (n) => Math.round(n).toLocaleString('en-US');
export const face = (p, size = 40, cls = '') => `<img class="face ${cls}" src="art/p/${p}.jpg" width="${size}" height="${size}" data-o="${p}" alt="${T(PEOPLE[p].name)}" title="${T(PEOPLE[p].name)}">`;
const scene = (id) => `data-scene="${id}:${G.s.turn % 4}"`;

// what an order or a choice does, as small labels: + good, − bad
export function chips(fx) {
  const out = [], put = (label, n, good = n > 0) => out.push(`<span class="${good ? 'up' : 'down'}">${label} ${n > 0 ? '+' : '−'}${fmt(Math.abs(n))}</span>`);
  for (const k of ['silver', 'face', 'harmony', 'scandal', 'merit', 'danger']) if (fx[k]) put(T(g.NAMES[k]), fx[k], ['scandal', 'danger'].includes(k) ? fx[k] < 0 : fx[k] > 0);
  if (fx.allHealth) put(t('Everyone’s health', '众人康健'), fx.allHealth);
  for (const [p, n] of Object.entries(fx.bond || {})) if (g.present(p) && p !== G.s.hero) put(`${T(g.name(p))} ♥`, n);
  for (const [p, n] of Object.entries(fx.health || {})) if (g.present(p)) put(t(`${T(g.name(p))}’s health`, `${g.name(p)[1]}康健`), n);
  for (const [p, how] of Object.entries(fx.left || {})) if (g.present(p)) out.push(`<span class="down">${T(g.name(p))}: ${T(LEFT[how])}</span>`);
  return out.length ? `<div class="fx">${out.join('')}</div>` : '';
}
const meter = (n, ok = n >= 40) => `<span class="meter"><i class="${ok ? 'ok' : ''}" style="width:${n}%"></i></span>`;
const bars = (p) => { const x = G.s.people[p]; return `<div class="bars">${p === G.s.hero ? '' : `<span>${t('Affection', '情谊')}</span>${meter(x.bond)}<b>${x.bond}</b>`}<span>${t('Health', '康健')}</span>${meter(x.health, x.health >= 30)}<b>${x.health}</b></div>`; };

export function chooseScreen(ui) {
  const kept = g.load();
  return `<section class="choose"><h1>${t('Who will hold up the falling house?', '大厦将倾，谁来扶持？')}</h1><p>${t('The Jia family has lived in splendour for a hundred years. You have four, one season at a time, before the Embroidered Guard knocks at the gate.', '贾府赫赫扬扬，已将百载，如今外面架子虽未甚倒，内囊却也尽上来了。自今年春起，不过四载寒暑，锦衣军便要叩门。')}</p>
  <div class="lords">${Object.entries(HEROES).map(([id, h]) => `<button class="lord ${ui.hero === id ? 'on' : ''}" style="--c:${h.c}" data-act="hero" data-id="${id}"><img src="art/p/${id}.jpg" alt=""><b>${T(PEOPLE[id].name)}</b><em>${T(h.level)}</em><span>${T(h.intro)}</span><dl><dt>${t('Gift', '所长')}</dt><dd>${T(h.gift)}</dd><dt>${t('Wish', '所愿')}</dt><dd>${T(h.wish)}</dd><dt>${t('Silver', '银两')}</dt><dd>${fmt(h.silver)}</dd></dl></button>`).join('')}</div>
  <div class="row mid"><button class="main" data-act="begin">${t('Begin as ', '开卷：')}${T(PEOPLE[ui.hero].name)}</button>${kept ? `<button data-act="continue">${kept.over ? t('See how it ended', '重看结局') : t('Continue', '续前缘')}</button><small>${T(PEOPLE[kept.hero].name)}, ${T(g.dateOf(kept.turn))}</small>` : ''}</div></section>`;
}

const VERDICT = { spared: ['If the raid came today, the house would be spared.', '倘今日来抄，尚可保全。'], fined: ['If the raid came today, half of everything would go.', '倘今日来抄，家私须去一半。'], ruined: ['If the raid came today, it would be the end.', '倘今日来抄，便是一败涂地。'] };
function dangerHTML(d = g.danger()) { return `<div class="danger" role="img" aria-label="${t('Danger', '危局')} ${d}"><i style="left:${d}%"></i></div><p class="tip">${T(VERDICT[g.verdictOf(d)])}</p>`; }

export function mapScreen() {
  const s = G.s, b = g.budget(), h = HEROES[s.hero], left = SET.seasons - s.turn;
  return `<section class="split"><div class="gmap"><div class="sheet"><img ${scene('garden')} src="${seasonURL('garden', s.turn % 4) || 'art/m/scene-garden.jpg'}" alt="${t('The Grand View Garden', '大观园')}">
    ${Object.entries(PLACES).map(([id, p]) => `<button class="spot ${PEOPLE[s.hero].at === id ? 'mine' : ''}" style="left:${p.x}%;top:${p.y}%" data-act="place" data-id="${id}"><span class="who">${g.at(id).map((w) => `<img class="face ${s.people[w].health < 30 ? 'ill' : ''}" src="art/p/${w}.jpg" width="30" height="30" alt="${T(PEOPLE[w].name)}" title="${T(PEOPLE[w].name)}">`).join('')}</span><b>${T(p.name)}</b></button>`).join('')}</div></div>
  <aside class="pane side"><h2>${t('Your wish', '所愿')}</h2><p class="goal">${T(h.wish)}<small>${g.wishMet() ? t('As things stand, it is within reach.', '照眼下光景，有望如愿。') : t('Not there yet.', '尚未可期。')}</small></p>
    <h2>${t('How close is the fall?', '大厦之危')} <small>${left > 1 ? t(`the raid comes in ${left - 1} ${left === 2 ? 'season' : 'seasons'}`, `再过${left - 1}季，锦衣军至`) : t('the raid comes at the end of this season', '本季之末，锦衣军至')}</small></h2>${dangerHTML()}
    <p class="tip">${t('Scandal feeds it, and so do loans, low standing and quarrels at home. Good deeds hold it back.', '隐患、放债、体面不足、家中失和，皆助其势；阴德可稍解之。')}</p>
    <h2>${t('This season’s silver', '本季收支')}</h2><table class="sum"><tr><td>${t('Rents', '田租')}</td><td>+${fmt(b.rent)}</td></tr>${b.plots ? `<tr><td>${t('Garden plots', '园圃')} (${s.plots})</td><td>+${fmt(b.plots)}</td></tr>` : ''}${b.loans ? `<tr><td>${t('Interest', '利钱')} (${s.loans})</td><td>+${fmt(b.loans)}</td></tr>` : ''}<tr><td>${t('Household', '用度')}</td><td>−${fmt(b.upkeep)}</td></tr><tr><td>${t('At season’s end', '季末结余')}</td><td>${b.net < 0 ? '−' : '+'}${fmt(Math.abs(b.net))}</td></tr></table>
    <p class="tip">${t('Click a place to give your orders there. A red ring marks someone who is ill.', '点园中各处，便可在彼处行事。画像有红圈者，病势已重。')}</p>
    ${s.news.length ? `<h2>${t('This season so far', '本季已行')}</h2>${newsHTML([...s.news].reverse())}` : ''}</aside></section>`;
}
export const newsHTML = (lines) => `<ul class="news">${lines.map((l) => `<li class="${l.tone === 'story' ? '' : l.tone}">${T(l.text)}</li>`).join('')}</ul>`;

export function placeScreen() {
  const s = G.s, id = s.place, p = PLACES[id], folk = g.at(id), orders = Object.entries(g.ORDERS).filter(([, o]) => o.at === id);
  const person = (w) => `<div class="person">${face(w, 92)}<div><h3>${T(PEOPLE[w].name)}${w === s.hero ? `<small>${t('you', '你')}</small>` : ''}</h3>${bars(w)}</div><div class="cares">${Object.entries(g.CARES).filter(([k]) => w !== s.hero || k === 'doctor').map(([k, o]) => { const why = g.problem(k, w), fx = o.fx(w); return `<button data-act="order" data-kind="${k}" data-id="${w}" ${why ? `disabled title="${T(why)}"` : ''}>${T(o.name)}<small>${fx.silver ? `${fmt(-fx.silver)}${t(' taels', '两')}` : t('free', '不费银')} · ${fx.health ? `${t('health', '康健')} +${fx.health[w]}` : `♥ +${fx.bond[w]}`}</small></button>`; }).join('')}</div>${orders.length ? '' : `<div class="about">${PEOPLE[w].verse ? `<p class="verse">${T(PEOPLE[w].verse)}</p>` : ''}<p>${T(PEOPLE[w].bio)}</p></div>`}</div>`;
  return `<section class="city"><div class="cityhead"><div class="scene" ${scene(id)} data-act="painting" data-id="${id}" style="background-image:url(${seasonURL(id, s.turn % 4)})"></div>
    <div class="ctop"><button data-act="view" data-view="map">← ${t('Back to the garden', '返回园图')}</button><span class="grow"></span><label class="goto">${t('Place', '去处')} <select data-in="goto">${Object.entries(PLACES).map(([k, x]) => `<option value="${k}" ${k === id ? 'selected' : ''}>${T(x.name)}</option>`).join('')}</select></label></div>
    <div class="plaque"><div><h1>${T(p.name)}</h1><p class="epithet">${T(p.line)}</p><p class="orders">${s.orders ? t(`${s.orders} ${s.orders === 1 ? 'order' : 'orders'} left this season`, `本季尚可行${s.orders}事`) : t('Nothing more to be done this season', '本季诸事已毕')}</p></div></div>
    <button class="seeall" data-act="painting" data-id="${id}">⤢ ${t('See the whole painting', '观赏全图')}</button></div>
  <div class="placegrid ${orders.length ? '' : 'alone'}">${orders.length ? `<div class="pane"><h2>${t('What can be done here', '可行之事')}</h2><div class="ordersgrid">${orders.map(([k, o]) => { const why = g.problem(k); return `<button class="order" data-act="order" data-kind="${k}" ${why ? 'disabled' : ''}><b>${T(o.name)}</b><small>${T(o.about)}</small>${chips(o.fx(s))}${why ? `<small class="no">${T(why)}</small>` : ''}</button>`; }).join('')}</div></div>` : ''}
  <div class="pane"><h2>${t('Who is here', '此间人物')}</h2>${folk.length ? `<div class="folk">${folk.map(person).join('')}</div>` : `<p class="tip">${t('Nobody lives here now. The door is unlocked, and dust lies on the desk.', '人去楼空，门虽未锁，案上已积了尘。')}</p>`}</div></div></section>`;
}

export function personHTML(p, big = false) {
  const x = G.s?.people[p], d = PEOPLE[p];
  return `<div class="${big ? 'card' : 'bio'}"><img src="art/p/${p}.jpg" ${big ? '' : `data-o="${p}"`} alt=""><h2>${T(d.name)}</h2><p class="muted">${x?.left && p !== G.s.hero ? T(LEFT[x.left]) : PLACES[d.at] ? T(PLACES[d.at].name) : p === 'yuanchun' ? t('At the palace', '宫中') : t('In the country', '乡间')}</p>${d.verse ? `<p class="verse">${T(d.verse)}</p>` : ''}<p class="life">${T(d.bio)}</p></div>`;
}
export function peopleScreen(ui) {
  const s = G.s, key = ui.sort?.key, dir = ui.sort?.down ? -1 : 1, ids = Object.keys(PEOPLE), val = { name: (p) => T(PEOPLE[p].name), place: (p) => T(PLACES[PEOPLE[p].at]?.name), bond: (p) => s.people[p].bond, health: (p) => s.people[p].health, poet: (p) => PEOPLE[p].poet || 0 }[key];
  if (val) ids.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * dir);
  ui.person ||= s.hero; const th = (k, label, n) => `<th class="${n ? 'n' : ''}"><button data-act="sort" data-key="${k}">${label}${key === k ? (dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`;
  return `<section class="split"><div class="pane scroll"><table class="list"><thead><tr><th></th>${th('name', t('Name', '姓名'))}${th('place', t('Lives at', '居处'))}${th('bond', t('Affection', '情谊'), 1)}${th('health', t('Health', '康健'), 1)}${th('poet', t('Poetry', '诗才'), 1)}</tr></thead><tbody>${ids.map((p) => { const x = s.people[p], out = !g.present(p); return `<tr class="${ui.person === p ? 'on' : ''} ${out ? 'gone' : ''}" tabindex="0" data-act="person" data-id="${p}"><td>${face(p, 30)}</td><td>${T(PEOPLE[p].name)}${p === s.hero ? ` <small>${t('you', '你')}</small>` : ''}</td><td>${out ? T(LEFT[x.left]) : T(PLACES[PEOPLE[p].at]?.name) || '–'}</td><td class="n">${p === s.hero ? '–' : x.bond}</td><td class="n ${x.health < 30 && !out ? 'bad' : ''}">${out ? '–' : x.health}</td><td class="n">${PEOPLE[p].poet || '–'}</td></tr>`; }).join('')}</tbody></table></div>
  <aside class="pane side">${personHTML(ui.person)}${PLACES[PEOPLE[ui.person].at] && g.present(ui.person) ? `<div class="row mid"><button data-act="place" data-id="${PEOPLE[ui.person].at}">${t('Go to ', '前往')}${T(PLACES[PEOPLE[ui.person].at].name)}</button></div>` : ''}</aside></section>`;
}

// an event's painting (art/e/<id>.jpg); chapters saved before they kept the id are found by their name
const eventArt = (id, name) => { const e = id || EVENTS.find((x) => x.name[0] === name?.[0])?.id; return e ? `<img class="eventart" src="art/e/${e}.jpg" data-act="eventart" data-id="${e}" alt="" onerror="this.remove()">` : ''; };
// buttons that open the novel at the chapters this event follows (event id, or its name for old saves)
const bookLinks = (id, name) => { const e = id || EVENTS.find((x) => x.name[0] === name?.[0])?.id, list = e ? chaptersOf(e) : []; return list.length ? `<p class="booklinks">${list.map((n) => `<button data-act="bookat" data-id="${n}" title="${t('Open the novel at this chapter', '在原著中打开此回')}">📖 ${t(`Chapter ${n}`, `第 ${n} 回`)} ${chapterTitle(n)}</button>`).join(' ')}</p>` : ''; };
const couplet = (title) => `<div class="couplet"><p>${T([title[0][0], title[1][0]])}</p><p>${T([title[0][1], title[1][1]])}</p></div>`;
const hui = (n) => t(`Chapter ${n}`, `第${['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六'][n]}回`);
export function eventScreen() {
  const e = g.eventNow();
  return `<section class="event"><div class="pane tale"><small class="muted">${hui(G.s.turn + 1)} · ${T(g.dateOf(G.s.turn))} · ${T(e.name)}</small>${couplet(e.title)}${eventArt(e.id)}<div class="cast">${e.who.map((p) => face(p, 150)).join('')}</div><p class="body">${T(e.text)}</p><p class="booklinks">${readBtn()}</p>${bookLinks(e.id)}</div>
  <div class="pane choices2"><h2>${t('What will you do?', '你意如何？')}</h2>${e.choices.map((c, i) => { const why = g.choiceProblem(c); return `<button class="choice" data-act="choose" data-i="${i}" ${why ? 'disabled' : ''}><b>${i + 1}. ${T(c.label)}</b>${chips(c.fx)}${why ? `<span class="no">${T(why)}</span>` : ''}</button>`; }).join('')}</div></section>`;
}

export const chapterHTML = (c, n) => `<div class="huimu"><span class="hui">${hui(n)}</span>${couplet(c.title)}<small>${T(g.dateOf(c.turn))}${c.event ? ` · ${T(c.event)}` : ''}${c.choice ? ` · ${T(c.choice)}` : ''}</small></div>${newsHTML(c.lines)}`;
export function reportScreen() {
  const s = G.s, c = s.chapters.at(-1), end = s.over && g.ENDINGS[s.over], story = c.lines.filter((l) => l.tone === 'story').at(-1);
  return `<section class="report"><div class="pane"><div>${chapterHTML(c, s.chapters.length)}</div></div><div class="pane story">${end ? `<img class="clubart endart" ${scene('garden')} ${seasonURL('garden', s.turn % 4) ? `src="${seasonURL('garden', s.turn % 4)}"` : ''} alt=""><span class="seal">${T(end.seal)}</span><p class="serif">${T(g.endingText())}</p><p class="muted">${t('Danger when the Guard came', '抄家之时，危局')} ${s.flags.danger ?? c.danger} · ${t('silver left', '余银')} ${fmt(s.silver)} · ${t('first places at the club', '诗社夺魁')} ${s.poems.filter((p) => p.place === 1).length}</p><p class="tip">${t('Your wish: ', '所愿：')}${T(HEROES[s.hero].wish)}${t('. ', '。')}${s.over === 'fulfilled' ? t('It came true.', '竟得如愿。') : t('It did not come true.', '未能如愿。')}</p><div class="row mid"><button data-act="view" data-view="chapters">${t('Read the whole story', '重读全书')}</button><button class="main" data-act="newgame">${t('Dream again', '再入红楼')}</button></div>`
    : `${c.event ? eventArt(c.id, c.event) : `<div class="cast">${face(s.hero, 120)}</div>`}<h1>${T(c.event) || t('The season turns', '时序更迭')}</h1><p class="serif">${T(story?.text)}</p>${c.event ? bookLinks(c.id, c.event) : ''}<div style="width:min(420px,100%)">${dangerHTML(c.danger)}</div><button class="main" data-act="next">${t('Next season', '且看下回')} (E)</button>`}</div></section>`;
}
export function chaptersScreen(ui) {
  const list = G.s.chapters, i = ui.chapter ?? list.length - 1, c = list[i];
  if (!c) return `<section class="pane"><h2>${t('Chapters', '回目')}</h2><p class="tip">${t('The first chapter is written when this season ends.', '本季既终，方有第一回。')}</p></section>`;
  return `<section class="split" style="grid-template-columns:minmax(0,1fr) minmax(0,1.1fr)"><div class="pane scroll"><h2>${t('Chapters', '回目')}</h2><table class="list chapters"><tbody>${list.map((x, n) => `<tr class="${n === i ? 'on' : ''}" tabindex="0" data-act="chapter" data-id="${n}"><td>${hui(n + 1)}</td><td>${couplet(x.title)}</td><td class="muted">${T(g.dateOf(x.turn))}</td></tr>`).join('')}</tbody></table>
  ${G.s.poems.length ? `<h2>${t('Your poems', '你的诗稿')}</h2><div class="poemlist">${[...G.s.poems].reverse().map((p) => poemHTML(p)).join('')}</div>` : ''}</div><aside class="pane side">${c.event ? eventArt(c.id, c.event) + bookLinks(c.id, c.event) : ''}${c.text ? `<p class="serif" style="font-size:15px;line-height:1.8;margin-bottom:12px">${T(c.text)}</p>` : ''}${chapterHTML(c, i + 1)}</aside></section>`;
}
