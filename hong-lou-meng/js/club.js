/* The poetry club on screen: the poem so far, three lines to choose from, the rules, and the result. */
import { PEOPLE } from './data.js';
import { MOODS, THEMES } from './verses.js';
import * as c from './contest.js';
import { G, dateOf } from './game.js';
import { t, T, cv, LANG } from './i18n.js';
import { seasonURL } from './weather.js';

const face = (p, size) => `<img class="face" src="art/p/${p}.jpg" width="${size}" height="${size}" data-o="${p}" alt="${T(PEOPLE[p].name)}" title="${T(PEOPLE[p].name)}">`;
const show = (l) => (LANG === 'en' ? l.text[0] : cv(l.text[1]));
export function poemHTML(p) {
  return `<div class="pane"><b class="serif">${t('On ', '咏')}${T(THEMES[p.theme].name)}</b> <small class="muted">${T(dateOf(p.turn))} · ${p.points} ${t('points', '分')} · ${p.place === 1 ? t('first place', '魁首') : t(`number ${p.place}`, `第${p.place}`)}</small>${p.picks.map((k, n) => `<p class="serif">${show(c.line(p.theme, n, k))}</p>`).join('')}</div>`;
}
const PLACE = [['Opening', '起'], ['Carrying on', '承'], ['Turn', '转'], ['Close', '合']];
const WANT = [
  ['Must rhyme. It sets the mood of the whole poem.', '须押韵。全诗气脉，由此而定。'],
  ['Must rhyme, and keep the mood of the first line.', '须押韵，且承首句之情。'],
  ['Must not rhyme, and should turn to another mood.', '不押韵，且须转出别样情致。'],
  ['Must rhyme, and come back to the mood of the first line.', '须押韵，且收归首句之情。'],
];
export function clubScreen() {
  const s = G.s, k = s.contest, theme = THEMES[k.theme], parts = c.score(k.theme, k.picks), lines = k.picks.map((x, n) => c.line(k.theme, n, x));
  const marks = (p) => `<div class="fx"><span class="${p.rhyme ? 'up' : 'down'}">${t('rhyme', '韵')} ${p.rhyme}</span><span class="${p.mood ? 'up' : ''}">${t('mood', '气')} ${p.mood}</span><span>${'✿'.repeat(p.beauty)}</span>${p.named ? `<span class="down">${t('names it', '犯题')} −2</span>` : ''}</div>`;
  const poem = `<div class="verse4">${[0, 1, 2, 3].map((n) => (lines[n] ? `<div class="poem"><p>${show(lines[n])}</p>${marks(parts[n])}</div>` : `<p class="${n === k.n ? 'now' : ''}"><small class="muted">${T(PLACE[n])}</small></p>`)).join('')}</div>`;
  const left = `<h2>${t('The theme: ', '诗题：')}${T(theme.name)} <small>${t('rhyming with', '限韵')} ${cv(theme.rhyme)}</small></h2>${poem}`;
  const q = s.turn % 4, url = seasonURL('ouxiang', q), picture = `<img class="clubart" data-scene="ouxiang:${q}" ${url ? `src="${url}"` : ''} alt="">`;
  if (k.result) return `<section class="club"><div class="pane">${left}<p class="tip">${t(`Your poem has ${k.result.mine} points.`, `此诗得${k.result.mine}分。`)}</p></div><div class="pane"><h2>${t('Li Wan’s judgement', '李纨评定')}</h2><table class="list">${k.result.table.map((r, i) => `<tr class="${r.who === s.hero ? 'on' : ''}"><td>${face(r.who, 44)}</td><td><b class="serif">${T(PEOPLE[r.who].name)}</b></td><td>${i === 0 ? t('First place', '魁首') : ''}</td><td class="n"><b>${r.points}</b></td></tr>`).join('')}</table><p class="tip">${k.result.place === 1 ? t('“This one,” says Li Wan, and nobody argues.', '李纨道：“自然以此为首。”众人皆服。') : t('“Fresh, and well meant,” says Li Wan. “Next time, mind the turn in the third line.”', '李纨笑道：“也算清新。下回第三句，再转得陡些才好。”')}</p><button class="main" data-act="leaveclub">${t('Go on', '散了罢')} (E)</button>${picture}</div></section>`;
  return `<section class="club"><div class="pane">${left}<h2>${T(PLACE[k.n])} <small>${T(WANT[k.n])}</small></h2>${k.hand.map((x, i) => { const l = c.line(k.theme, k.n, x); return `<button class="slip" data-act="line" data-id="${x}"><kbd>${i + 1}</kbd><b>${show(l)}</b><div class="fx"><span>${T(MOODS[l.mood])}</span><span>${l.rhymes ? t('rhymes', '押韵') : t('no rhyme', '不押韵')}</span><span title="${t('Beauty', '词藻')}">${'✿'.repeat(l.beauty)}</span>${l.names ? `<span class="down">${t('names the theme', '犯题')}</span>` : ''}</div></button>`; }).join('')}<div class="row"><button data-act="redraw" ${k.redraw ? '' : 'disabled'}>${t('Think again', '重拟')} (R)</button><small class="muted">${k.redraw ? t('once in each poem', '每诗一次') : t('used', '已用')}</small></div></div>
  <div class="pane"><h2>${t('Writing beside you', '同社诗友')}</h2><div class="faces">${k.rivals.map((p) => `<span>${face(p, 56)}<small>${T(PEOPLE[p].name)}</small></span>`).join('')}</div><h2>${t('How Li Wan judges', '李纨评诗')}</h2><ul class="news"><li>${t('Lines 1, 2 and 4 rhyme and line 3 does not: 2 points each.', '一、二、四句押韵，三句不押：各二分。')}</li><li>${t('Line 2 keeps the first line’s mood, line 3 turns away, line 4 comes back: 2 points each.', '次句承，三句转，末句合：各二分。')}</li><li>${t('Beauty ✿: 1 to 3 points a line.', '词藻✿：每句一至三分。')}</li><li>${t('Never name the thing you are writing about: it costs 2 points.', '咏物最忌说破，犯题者减二分。')}</li></ul><p class="tip">${t('The loveliest line is often not the right one.', '最美之句，未必合用。')}</p>${picture}</div></section>`;
}
