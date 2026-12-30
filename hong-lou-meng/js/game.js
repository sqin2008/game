/* The rules: the state G.s, the orders, the season going round, the events' effects, the danger the house is in, the endings.
 * No page here: everything returns {ok, text} or changes G.s. Texts are pairs [English, 中文]. */
import { PEOPLE, PLACES, HEROES, SEASONS, YEARS } from './data.js';
import { EVENTS } from './events.js';
import { SET } from './settings.js';
import { fill } from './i18n.js';

export const G = { s: null, readOnly: false };
export const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x));
export const save = () => { if (!G.readOnly && G.s) forge.kv.setJSON('save', G.s); };
export const load = () => { if (G.fresh) return null; const s = forge.kv.getJSON('save', null); return s && s.v === 1 && HEROES[s.hero] ? s : null; };
export function rnd() { const s = G.s; s.seed = (s.seed + 0x6d2b79f5) >>> 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

export function newGame(hero, seed = (Date.now() ^ 0x5bd1) >>> 0) {
  const h = HEROES[hero];
  G.s = { v: 1, hero, seed, turn: 0, silver: h.silver, face: h.face, harmony: h.harmony, scandal: h.scandal, merit: 0, cuts: 0, plots: 0, loans: 0, orders: SET.orders, done: [],
    people: Object.fromEntries(Object.entries(PEOPLE).map(([id, p]) => [id, { bond: p.bond, health: p.health }])),
    flags: {}, news: [], event: null, report: null, contest: null, chapters: [], poems: [], over: null, view: 'map', place: PEOPLE[hero].at };
  save(); return G.s;
}

// ---------------------------------------------------------------- lookups
export const name = (id) => PEOPLE[id].name;
export const present = (id) => id === G.s.hero || !G.s.people[id].left;
export const at = (place) => Object.keys(PEOPLE).filter((p) => PEOPLE[p].at === place && present(p));
export const dateOf = (turn) => fill('{y}, {q}', '{y}{q}', { y: YEARS[Math.floor(turn / 4)], q: SEASONS[turn % 4] });
const isLast = () => G.s.turn >= SET.seasons - 1;
// how close the house is to ruin, 0–100: what the raid will find
export function danger(s = G.s) { return Math.round(clamp(s.scandal + Math.max(0, 50 - s.face) * 0.5 + Math.max(0, 50 - s.harmony) * 0.3 + s.loans * 4 - s.merit * 2)); }
export const verdictOf = (d) => (d < SET.spared ? 'spared' : d < SET.ruined ? 'fined' : 'ruined');
export function budget(s = G.s) {
  const autumn = s.turn % 4 === 2 ? SET.autumnRent : 0, plots = Math.round(s.plots * SET.plot * (s.hero === 'tanchun' ? 1.5 : 1)), loans = s.loans * SET.loan, upkeep = Math.round(SET.upkeep + s.turn * SET.dearer * HEROES[s.hero].hard) - s.cuts * SET.cut;
  return { rent: SET.income + autumn, plots, loans, upkeep, net: SET.income + autumn + plots + loans - upkeep };
}
export function wishMet(s = G.s) {
  if (s.hero === 'xifeng') return s.silver >= 3000 && s.people.liulaolao.bond >= 40;
  if (s.hero === 'tanchun') return s.plots >= SET.maxPlots && s.harmony >= 60;
  return !!s.flags.woodstone && !s.people.daiyu.left;
}

// ---------------------------------------------------------------- effects
export const NAMES = { silver: ['Silver', '银两'], face: ['Standing', '体面'], harmony: ['Harmony', '和睦'], scandal: ['Scandal', '隐患'], merit: ['Good deeds', '阴德'], danger: ['Danger', '危局'] };
export function apply(fx) {
  const s = G.s;
  if (fx.silver) s.silver += fx.silver;
  for (const k of ['face', 'harmony', 'scandal']) if (fx[k]) s[k] = clamp(s[k] + fx[k]);
  if (fx.merit) s.merit = Math.max(0, s.merit + fx.merit);
  if (fx.danger) s.flags.raid = fx.danger;
  if (fx.flag) s.flags[fx.flag] = true;
  if (fx.allHealth) for (const p of Object.keys(s.people)) if (present(p)) s.people[p].health = clamp(s.people[p].health + fx.allHealth);
  for (const [p, n] of Object.entries(fx.bond || {})) if (present(p) && p !== s.hero) s.people[p].bond = clamp(s.people[p].bond + n);
  for (const [p, n] of Object.entries(fx.health || {})) if (present(p)) s.people[p].health = clamp(s.people[p].health + n);
  for (const [p, how] of Object.entries(fx.left || {})) if (p !== s.hero && !s.people[p].left) s.people[p].left = how;
}
const note = (text, tone = '') => { G.s.news.push({ text, tone }); return text; };

// ---------------------------------------------------------------- orders
// what each place can do; every order may be given once a season. fx may depend on the state.
export const ORDERS = {
  rents: { at: 'zhangfang', name: ['Press for the rents', '催收田租'], about: ['The bailiffs will find it somewhere.', '庄头自有法子凑来。'], fx: (s) => ({ silver: s.hero === 'xifeng' ? 650 : 450, harmony: -4, scandal: 3 }), said: ['The bailiffs bring in {n} taels, and some hard looks.', '庄头送来租银{n}两，脸色都不大好看。'] },
  cut: { at: 'zhangfang', name: ['Cut the household’s costs', '裁减用度'], about: ['Saves 120 taels every season from now on.', '自此每季省银一百二十两。'], fx: (s) => ({ harmony: s.hero === 'tanchun' ? -5 : -8 }), can: (s) => (s.cuts >= SET.maxCuts ? ['There is nothing left to cut.', '已无可再裁。'] : null), then: (s) => { s.cuts++; }, said: ['Fewer dishes, fewer candles, fewer hands. There is grumbling in the kitchens.', '减膳省烛，又放出几房下人。厨下颇有怨言。'] },
  lend: { at: 'zhangfang', name: ['Lend silver at interest', '放债取利'], about: ['Brings 200 taels every season, and more scandal with it.', '每季得利二百两，隐患亦随之日增。'], fx: () => ({ silver: -300, scandal: 6 }), can: (s) => (s.loans >= SET.maxLoans ? ['Nobody else dares borrow from you.', '再无人敢借了。'] : null), then: (s) => { s.loans++; }, said: ['The servants’ wages will be late this month. The interest will not.', '这个月的月钱迟些放；利钱却是一日不迟的。'] },
  amends: { at: 'zhangfang', name: ['Settle an old wrong', '了结旧案'], about: ['Pay back, apologise, and call in a loan if there is one.', '赔银谢罪；若有放债，亦收回一笔。'], fx: () => ({ silver: -400, scandal: -11 }), then: (s) => { if (s.loans) { s.loans--; s.silver += 200; } }, said: ['A widow gets her house back. One paper fewer for anyone to find.', '寡妇的房契还了她。日后可查的把柄，便少了一件。'] },
  feast: { at: 'rongqing', name: ['Give a feast for Grandmother', '设宴承欢'], about: ['Opera, crab and cards. Everyone comes.', '听戏、吃蟹、抹骨牌，阖家同乐。'], fx: () => ({ silver: -320, harmony: 8, face: 2, bond: { jiamu: 7 }, health: { jiamu: 4 } }), said: ['Grandmother wins at cards all evening, and is not told why.', '老太太抹了一夜牌，把把都赢，谁也不说破。'] },
  court: { at: 'rongqing', name: ['Send gifts to the great houses', '打点王府'], about: ['Friends at court must be kept warm.', '朝中的情分，须得时时温着。'], fx: () => ({ silver: -300, face: 9, scandal: 1 }), said: ['Jade, sables and a polite letter. The replies are warm.', '玉器貂裘，并书信一封。各府回帖，都还亲热。'] },
  study: { at: 'rongqing', name: ['Set Baoyu to his books', '督宝玉读书'], about: ['His father will be pleased. He won’t.', '老爷欢喜，他却不欢喜。'], fx: (s) => ({ face: 5, bond: { jiazheng: 8, wangfuren: 5, xiren: 4, baoyu: -6 }, health: { baoyu: s.hero === 'baoyu' ? -4 : -2 } }), can: () => (present('baoyu') ? null : ['Baoyu is not here.', '宝玉不在。']), said: ['Three essays on the Four Books, and one very long sigh.', '四书文章做了三篇，长叹也叹了三声。'] },
  charity: { at: 'daoxiang', name: ['Help poor relations', '周济贫亲'], about: ['Granny Liu’s village has had a hard year.', '刘姥姥村里，今年年成不好。'], fx: () => ({ silver: -180, scandal: -2, merit: 1, harmony: 2, bond: { liulaolao: 10, liwan: 4 } }), said: ['Rice, padded coats and a little silver go out by the side gate.', '米粮冬衣并些散碎银两，从角门送了出去。'] },
  plots: { at: 'qiushuang', name: ['Let a garden plot', '承包园圃'], about: ['The old women keep it, and pay 120 taels every season (180 if Tanchun is in charge).', '交与本分婆子料理，此后每季纳银一百二十两（探春当家，则一百八十两）。'], fx: () => ({ silver: -100, harmony: 2 }), can: (s) => (s.plots >= SET.maxPlots ? ['Every plot is let.', '园圃已尽数承包。'] : s.hero !== 'tanchun' && !present('tanchun') ? ['Without Tanchun, nobody can manage it.', '探春已去，无人主持。'] : s.hero !== 'tanchun' && s.people.tanchun.bond < 45 ? ['Tanchun must trust you first (affection 45).', '须先得探春信重（情谊四十五）。'] : null), then: (s) => { s.plots++; }, said: ['Bamboo shoots, lotus root, rice and roses: this corner of the garden now pays its way.', '竹笋、莲藕、稻米、玫瑰，这一处园子从此自有出息。'] },
  club: { at: 'ouxiang', name: ['Call the poetry club', '起诗社'], about: ['Write a quatrain, line by line, against the best poets of the garden.', '与园中才女同题赋诗，逐句相较。'], contest: true, fx: () => ({ silver: -60 }), can: () => (rivalPoets().length < 2 ? ['There are not enough poets left.', '诗友零落，凑不成社了。'] : null) },
  counsel: { at: 'hengwu', name: ['Ask Baochai’s advice', '问计宝钗'], about: ['She sees how to please everyone.', '小惠全大体，面面俱到。'], fx: () => ({ harmony: 4, bond: { baochai: 3 } }), can: (s) => (!present('baochai') ? ['Baochai is not here.', '宝钗不在。'] : s.people.baochai.bond < 50 ? ['She is polite, and says nothing (affection 50 needed).', '她只含笑不语（须情谊五十）。'] : null), said: ['“Reward the night watch first,” she says, and she is right.', '宝钗道：“先赏了上夜的人才是。”果然妥帖。'] },
  pray: { at: 'longcui', name: ['Burn incense at the nunnery', '拈香祈福'], about: ['Quiet, for once, and good tea.', '难得清净，又有好茶。'], fx: () => ({ silver: -80, allHealth: 3, scandal: -2, bond: { miaoyu: 8 } }), said: ['Miaoyu makes the tea with old snow. You all sleep better.', '妙玉以陈年雪水烹茶。这几夜，大家都睡得安稳。'] },
};
// orders for one person, in the place where they live
export const CARES = {
  visit: { name: ['Visit', '探访'], fx: (p) => ({ bond: { [p]: G.s.hero === 'baoyu' ? 11 : 7 } }), said: ['An afternoon with {p}: tea, gossip, and something almost said.', '与{p}闲话半日，吃茶说笑，有句话到底不曾出口。'] },
  gift: { name: ['Send a gift', '赠礼'], fx: (p) => ({ silver: -130, bond: { [p]: 13 } }), said: ['{p} says you shouldn’t have, and keeps it by the bed.', '{p}口说“何必费心”，却把它收在枕边。'] },
  doctor: { name: ['Call the doctor', '延医调治'], fx: (p) => ({ silver: -160, health: { [p]: 16 }, bond: { [p]: 4 } }), said: ['The doctor feels {p}’s pulse and orders ginseng. There is a little more colour already.', '太医与{p}诊了脉，开了人参养荣丸，面色已好了些。'] },
};
export const keyOf = (kind, p) => (p ? `${kind}:${p}` : kind);
export function problem(kind, p) {
  const s = G.s, o = p ? CARES[kind] : ORDERS[kind]; if (!s || !o || (p && !PEOPLE[p])) return ['There is no such order.', '并无此令。'];
  if (s.over || s.event || s.report || s.contest) return ['Not now.', '此刻不可。'];
  if (s.orders < 1) return ['You have done all you can this season.', '本季诸事已毕，且待下季。'];
  if (s.done.includes(keyOf(kind, p))) return ['Already done this season.', '本季已行。'];
  if (p && !present(p)) return fill('{p} is not here any more.', '{p}已不在此处。', { p: name(p) });
  if (p && !PLACES[PEOPLE[p].at]) return ['They do not live here.', '此人不在园中。'];
  if (p === s.hero && kind !== 'doctor') return ['That is you.', '此即你自己。'];
  const why = !p && o.can?.(s); if (why) return why;
  const cost = -Math.min(0, (p ? o.fx(p) : o.fx(s)).silver || 0); return cost > s.silver ? fill('You need {n} taels.', '须银{n}两。', { n: cost }) : null;
}
export function order(kind, p) {
  const why = problem(kind, p); if (why) return { ok: false, text: why };
  const s = G.s, o = p ? CARES[kind] : ORDERS[kind], fx = p ? o.fx(p) : o.fx(s);
  apply(fx); o.then?.(s); s.orders--; s.done.push(keyOf(kind, p));
  if (o.contest) return { ok: true, contest: true, text: ['The club meets by the water.', '诗社齐集水榭。'] };
  const text = fill(o.said[0], o.said[1], { p: p === s.hero ? ['you', '你'] : p && name(p), n: fx.silver }); note(text, 'good'); save(); return { ok: true, text };
}
export const rivalPoets = () => Object.keys(PEOPLE).filter((p) => PEOPLE[p].poet && p !== G.s.hero && present(p)).sort((a, b) => PEOPLE[b].poet - PEOPLE[a].poet).slice(0, 3);

// ---------------------------------------------------------------- the season
export function endSeason() {
  const s = G.s, b = budget(), winter = s.turn % 4 === 3;
  s.silver += b.net; note(fill('Rents and gardens bring {i} taels; the household spends {u}.', '本季进项共{i}两，阖府用度{u}两。', { i: b.rent + b.plots + b.loans, u: b.upkeep }), b.net < 0 ? 'bad' : '');
  if (s.silver < 0) { s.silver = 0; apply({ face: -5, harmony: -4 }); note(['The chest is empty. Grandmother’s gold is pawned to pay the cooks.', '库中告罄，只得将老太太的金银家伙押了，支应日用。'], 'bad'); }
  const hard = HEROES[s.hero].hard; apply({ scandal: Math.round(SET.scandal * hard) + s.loans * SET.loanScandal, harmony: -Math.round(SET.harmony * hard) });
  for (const [p, d] of Object.entries(PEOPLE)) if (d.wane && present(p)) s.people[p].health = clamp(s.people[p].health - d.wane - (winter ? 3 : 0));
  deaths();
  s.event = s.over ? null : EVENTS.find((e) => e.turn === s.turn && (!e.when || e.when(s)))?.id || null;
  if (!s.event) report(null, null);
  save();
}
const LAST = {
  daiyu: ['Daiyu dies in the bamboo at dawn, her poems burnt beside her. Nobody had come for days.', '五更天，黛玉在竹影里去了，诗稿尽焚。多日来，竟无一人来过。'],
  jiamu: ['Grandmother Jia dies in her sleep. There is no one now whom everyone obeys.', '贾母寿终。从今而后，再没有一个人开口，众人都听的了。'],
  xifeng: ['Xifeng dies, worn out, still counting.', '凤姐心力交瘁而逝，临终犹在算账。'],
  baoyu: ['Baoyu’s mind wanders, and does not come back.', '宝玉神魂一去，再不曾回来。'],
};
function deaths() {
  const s = G.s;
  for (const p of Object.keys(s.people)) {
    if (!present(p) || s.people[p].health > 0) continue;
    if (p === s.hero) { s.over = 'worn'; note(['You fall ill with overwork and cannot rise. The keys pass to other hands.', '你积劳成疾，卧床不起，一府的钥匙交与了旁人。'], 'bad'); continue; }
    s.people[p].left = 'died'; note(LAST[p] || fill('{p} has died.', '{p}病故。', { p: name(p) }), 'bad');
    apply({ harmony: p === 'jiamu' ? -14 : -8, face: p === 'jiamu' ? -8 : 0, bond: p === 'daiyu' ? { baoyu: -25 } : {}, health: p === 'daiyu' ? { baoyu: -20, jiamu: -8 } : {} });
  }
}
export const eventNow = () => EVENTS.find((e) => e.id === G.s.event) || null;
export function choiceProblem(c) {
  const s = G.s, n = c.needs; if (!n) return null;
  if (n.silver && s.silver < n.silver) return fill('Needs {n} taels', '须银{n}两', { n: n.silver });
  if (n.face && s.face < n.face) return fill('Needs standing of {n}', '须体面{n}', { n: n.face });
  if (n.who && (!present(n.who) || s.people[n.who].bond < n.bond)) return fill('Needs {p}’s affection at {n}', '须{p}情谊{n}', { p: name(n.who), n: n.bond });
  return null;
}
export function choose(i) {
  const s = G.s, e = eventNow(), c = e?.choices[i]; if (!c) return { ok: false, text: ['There is no such choice.', '并无此议。'] };
  const why = choiceProblem(c); if (why) return { ok: false, text: why };
  apply(c.fx); s.event = null; note(c.after, 'story'); if (s.silver < 0) { s.silver = 0; apply({ face: -5, scandal: 4 }); note(['It is more than you have. The rest is borrowed, and noticed.', '银子不敷，只得挪借，外头已有风声。'], 'bad'); }
  deaths(); if (e.last && !s.over) raid(); report(e, c); save(); return { ok: true, text: c.after };
}
function raid() {
  const s = G.s, d = clamp(danger() + (s.flags.raid || 0)), v = verdictOf(d); s.flags.danger = d;
  if (v === 'ruined') { s.silver = 0; note(['They seal the gates. The titles are taken, the garden is locked, and the family is counted like the furniture.', '阖府封门，革去世职，园子落锁，人口亦如家具一般，一一造册。'], 'bad'); s.over = 'ruined'; return; }
  if (v === 'fined') { s.silver = Math.round(s.silver / 2); note(['Half of everything goes on the carts. The hereditary title stays, just.', '家私去了一半，所幸世职尚存。'], 'bad'); } else note(['The clerks find debts paid, wrongs righted, and very little to write. The seals come off by evening.', '书吏查来查去，债已还，冤已雪，竟无甚可写。天未黑，封条便揭了。'], 'good');
  s.over = wishMet() ? 'fulfilled' : 'standing';
}
function report(e, c) {
  const s = G.s; if (!s.over && s.harmony <= 0) { s.over = 'scattered'; note(['The servants leave by night, and the family by day. The tree has not fallen yet, but the monkeys are gone.', '下人夜里逃，骨肉白日散。树还未倒，猢狲已尽散了。'], 'bad'); }
  const ch = { turn: s.turn, title: e ? e.title : [['A quiet season in the garden', 'The lamps are lit and trimmed as they have always been'], ['园中无事且安闲', '灯火依然似旧年']], event: e ? e.name : null, id: e ? e.id : null, text: e ? e.text : null, choice: c ? c.label : null, lines: s.news, danger: danger() };
  s.chapters.push(ch); s.report = true; s.news = [];
}
export function next() { const s = G.s; if (!s.report || s.over || isLast()) return false; s.report = null; s.turn++; s.orders = SET.orders; s.done = []; save(); return true; }

export const ENDINGS = {
  fulfilled: { good: true, seal: ['It Endures', '兰桂齐芳'], text: { xifeng: ['The house is smaller and its lamps are fewer, but they are lit. Granny Liu comes in from the country with a sack of beans, and takes your daughter’s hand. You were too clever by half, they say, and for once they say it kindly.', '门庭虽不比从前，灯火却还亮着。刘姥姥又背了一口袋豆子进城，牵着巧姐儿的手。人都说你机关算尽，这一回，倒是笑着说的。'],
    tanchun: ['Rice in the cottage field, shoots in the bamboo, and every steward’s account signed in your hand. You were born when the days were ending, and you held them up a little longer.', '稻香村里有稻，潇湘馆外有笋，一笔一笔，都是你亲手画的押。生于末世，你偏将这末世，又撑住了一程。'],
    baoyu: ['No flute music, no red veil lifted on the wrong face. Only the two of you, quarrelling over a rhyme in the Bamboo Lodge while the rain comes down. The stone has told its story, and this time it ends here.', '没有错揭的盖头，也没有焚稿的火盆。潇湘馆里雨打竹叶，两个人正为一个韵脚拌嘴。石头记到此处，这一回，便停在这里了。'] } },
  standing: { good: true, seal: ['The House Stands', '大厦犹存'], text: ['The gate still bears the name. Some rooms are shut, some people are gone, and what you wished for most did not come about; but in spring the crab-apple flowers, and somebody is there to see it.', '门上匾额仍在。有些屋子锁了，有些人去了，你心里最想的那一件，到底不曾如愿。只是来年春天海棠开时，园中还有人看。'] },
  ruined: { seal: ['White Earth', '白茫茫大地'], text: ['Like birds that have eaten and flown back to the wood, they are gone, each to a different fate. Snow falls on the garden and covers every path. The white earth lies clean and bare.', '好一似食尽鸟投林，落了片白茫茫大地真干净。大雪落在园中，把每一条路都盖住了。'] },
  scattered: { seal: ['The Monkeys Scatter', '树倒猢狲散'], text: ['No warrant was needed. The house came apart from the inside, one quarrel at a time, as Tanchun always said it would.', '何须来抄？正如探春所言，百足之虫，死而不僵；必是先从家里自杀自灭起来，才一败涂地。'] },
  worn: { seal: ['Oil Runs Out', '油尽灯枯'], text: ['You gave the house everything you had, and it took it. The lamps in the hall are lit by someone else tonight.', '你把心血都给了这一府，它便都收了去。今夜堂上的灯，是旁人点的。'] },
};
export const endingText = (s = G.s) => { const e = ENDINGS[s.over]; return s.over === 'fulfilled' ? e.text[s.hero] : e.text; };
