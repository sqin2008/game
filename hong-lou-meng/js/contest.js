/* The poetry contest: a quatrain, one line at a time, each chosen from three. Li Wan judges by plain rules:
 *   rhyme   lines 1, 2 and 4 rhyme; line 3 doesn't                          2 points a line
 *   mood    line 2 keeps line 1's mood, line 3 turns away, line 4 returns   2 points each
 *   beauty  1 to 3 points a line;   naming the theme outright costs 2
 * so the loveliest line is often not the right one. */
import { THEMES } from './verses.js';
import { PEOPLE } from './data.js';
import { G, rnd, save, apply, rivalPoets, name } from './game.js';
import { fill } from './i18n.js';

export const themeOf = (c = G.s.contest) => THEMES[c.theme];
const shuffled = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const line = (theme, n, k) => { const [zh, en, mood, beauty, rhymes, names] = THEMES[theme].lines[n][k]; return { text: [en, zh], mood, beauty, rhymes: !!rhymes, names: !!names }; };

export function startContest() {
  const s = G.s; s.contest = { theme: s.turn % 4, rivals: rivalPoets(), n: 0, picks: [], hand: [], redraw: 1, result: null };
  deal(); save();
}
function deal() { const c = G.s.contest; c.hand = shuffled([0, 1, 2, 3, 4]).slice(0, 3); }
export function redraw() {
  const c = G.s.contest; if (!c || c.result || !c.redraw) return { ok: false, text: ['You have already thought again once.', '已重拟过一回了。'] };
  const old = c.hand, rest = [0, 1, 2, 3, 4].filter((k) => !old.includes(k)); c.hand = shuffled([...rest, old[Math.floor(rnd() * 3)]]); c.redraw--; save(); return { ok: true, text: ['You cross it out and think again.', '搁笔重思，另得三句。'] };
}
// the points of the lines written so far, one entry a line
export function score(theme, picks) {
  const L = picks.map((k, n) => line(theme, n, k));
  return L.map((l, n) => ({ rhyme: l.rhymes === (n !== 2) ? 2 : 0, mood: n === 0 ? 0 : n === 1 ? (l.mood === L[0].mood ? 2 : 0) : n === 2 ? (l.mood !== L[1].mood ? 2 : 0) : l.mood === L[0].mood ? 2 : 0, beauty: l.beauty, named: l.names ? -2 : 0 }));
}
export const total = (parts) => parts.reduce((n, p) => n + p.rhyme + p.mood + p.beauty + p.named, 0);
export function pick(k) {
  const s = G.s, c = s.contest; if (!c || c.result || !c.hand.includes(k)) return { ok: false, text: ['That line is not on the table.', '并无此句。'] };
  c.picks.push(k); c.n++; if (c.n < 4) { deal(); save(); return { ok: true, text: ['Written.', '已得一句。'] }; }
  const mine = total(score(c.theme, c.picks)), table = [{ who: s.hero, points: mine }, ...c.rivals.map((p) => ({ who: p, points: PEOPLE[p].poet + 1 + Math.floor(rnd() * 6) }))].sort((a, b) => b.points - a.points || (a.who === s.hero ? -1 : 1));
  const place = table.findIndex((r) => r.who === s.hero) + 1, warm = place === 1 ? 6 : place === 2 ? 4 : 3;
  apply({ harmony: place === 1 ? 7 : place === 2 ? 5 : 3, face: place === 1 ? 5 : place === 2 ? 2 : 0, bond: Object.fromEntries([...c.rivals, 'liwan'].map((p) => [p, warm])) });
  c.result = { mine, table, place }; s.poems.push({ turn: s.turn, theme: c.theme, picks: [...c.picks], points: mine, place });
  s.news.push({ tone: 'good', text: place === 1 ? fill('Your poem on “{t}” takes first place at the club.', '诗社咏“{t}”，你的诗夺了魁首。', { t: themeOf(c).name }) : fill('The club writes on “{t}”. {p} takes first place; you come in at number {n}.', '诗社咏“{t}”，{p}夺魁，你列第{n}。', { t: themeOf(c).name, p: name(table[0].who), n: place }) });
  save(); return { ok: true, text: ['Li Wan reads the poems aloud.', '李纨将诸作一一诵读。'] };
}
export function leave() { if (!G.s.contest?.result) return false; G.s.contest = null; save(); return true; }
