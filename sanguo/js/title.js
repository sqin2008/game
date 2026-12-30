/* A chapter's two-line title (回目), as the novel heads each chapter: 宴桃园豪杰三结义 / 斩黄巾英雄首立功.
 * During a season the game notes its deeds (G.s.deeds); when the season ends the two weightiest become a couplet.
 * Every line has one shape, 3 + 2 + 2: who (a courtesy name, 关云长), what he did (a verb, 袭取), to whom or where (汝南).
 * The two lines then match like a couplet: the same kind of thing in the last place, no word used twice, and the first
 * line ends on an oblique tone, the second on a level one (上联仄收，下联平收).
 * Always written in simplified Chinese; the page turns it into traditional with cv(). */
import { CITIES, LORDS, OFFICERS } from './data.js';
import { G } from './game.js';

// The novel calls people by their courtesy names (字): 关云长, 张翼德. Officers without one known are "X将军".
const ZI = {
  刘备: '刘玄德', 曹丕: '曹子桓', 关羽: '关云长', 张飞: '张翼德', 赵云: '赵子龙', 糜竺: '糜子仲', 简雍: '简宪和', 曹操: '曹孟德', 张辽: '张文远',
  许褚: '许仲康', 曹仁: '曹子孝', 郭嘉: '郭奉孝', 荀彧: '荀文若', 徐晃: '徐公明', 李典: '李曼成', 孙权: '孙仲谋', 周瑜: '周公瑾',
  黄盖: '黄公覆', 程普: '程德谋', 鲁肃: '鲁子敬', 周泰: '周幼平', 张昭: '张子布', 袁绍: '袁本初', 张郃: '张儁乂', 沮授: '沮监军',
  田丰: '田元皓', 刘表: '刘景升', 黄忠: '黄汉升', 魏延: '魏文长', 文聘: '文仲业', 蔡瑁: '蔡德珪', 刘璋: '刘季玉', 法正: '法孝直',
  李严: '李正方', 马腾: '马寿成', 马超: '马孟起', 庞德: '庞令明', 韩遂: '韩文约', 徐庶: '徐元直', 庞统: '庞士元', 贾诩: '贾文和',
  甘宁: '甘兴霸', 吕蒙: '吕子明', 陆逊: '陆伯言', 陈登: '陈元龙', 田豫: '田国让',
};
// in the last place a name has two characters: three-character names go by their courtesy name alone
const SHORT = { 夏侯惇: '元让', 夏侯渊: '妙才', 太史慈: '子义', 诸葛亮: '孔明', 黄月英: '月英', 司马懿: '仲达' };
const who3 = (zh) => (zh.length === 3 ? zh : ZI[zh] || `${zh[0]}将军`);           // 关云长, 夏侯惇, 颜将军
const who2 = (zh) => SHORT[zh] || zh;                                              // 颜良, 孔明
const L = (l) => who3(LORDS[l]?.zh || ''), L2 = (l) => LORDS[l]?.zh || '';
const S = (o) => who3(OFFICERS[o]?.zh || ''), O = (o) => who2(OFFICERS[o]?.zh || '');
const C = (c) => { const z = CITIES[c]?.zh || ''; return z.length === 1 ? `${z}城` : z; };   // always two characters: 邺城

// last characters with a level tone (平声, by the old reading the novel's verse uses); every other one is oblique
const PING = new Set('平城安阳昌邳南中陵都桑操权璋腾龙庐巢池飞云雍辽仁嘉瑜昭良丰忠延颜任严超仓宁蒙登才明英粮民军雄基尊');
export const LEN = 7;

export function deed(d) { if (G.s) (G.s.deeds ||= []).push(d); }

// the ways one deed can be said: [who, verb, whom or where, what kind the last is]
const P = 'person', W = 'place', T = 'thing';
export function ways(d) {
  const me = G.s?.lord;
  switch (d.k) {
    case 'take': return [[L(d.a), '袭取', C(d.c), W], [L(d.a), '智取', C(d.c), W], [L(d.a), '攻克', C(d.c), W], [L(d.a), '大破', L2(d.b), P]];
    case 'hold': return [[L(d.b), '固守', C(d.c), W], [L(d.b), '坚守', C(d.c), W], [L(d.b), '力拒', L2(d.a), P]];
    case 'duel': return (d.refused ? ['喝退', '威震'] : ['大败', '力挫', '战退']).map((v) => [S(d.w), v, O(d.l), P]);
    case 'yield': return ['归降', '投奔'].map((v) => [S(d.o), v, L2(d.l), P]);
    case 'kill': return ['怒斩', '斩杀'].map((v) => [L(d.l), v, O(d.o), P]);
    case 'free': return ['义释', '放归'].map((v) => [L(d.l), v, O(d.o), P]);
    case 'find': return ['喜得', '礼聘'].map((v) => [L(d.l), v, O(d.o), P]);
    case 'fall': return [[L(d.l), '尽失', '城池', W], [L(d.l), '痛失', '基业', T]];
    case 'idle': return IDLE.map(([v, o]) => [L(d.l), v, o, T]);
    case 'event': return {
      曹丕代汉: [['曹子桓', '受禅', '登基', T], ['曹子桓', '废汉', '称尊', T]],
      先主称帝: [['刘玄德', '继统', '登基', T], ['刘玄德', '绍汉', '称尊', T]], 孙权称帝: [['孙仲谋', '建号', '黄龙', T], ['孙仲谋', '江东', '称尊', T]],
      卧龙: [['司马徽', '荐举', '卧龙', P]], 三顾茅庐: [[L(me), '三顾', '草庐', W]],
      官渡之战: [['曹孟德', '火烧', '乌巢', W], ['曹孟德', '夜袭', '乌巢', W]], 赤壁之战: [['周公瑾', '鏖兵', '赤壁', W], ['周公瑾', '火烧', '赤壁', W]],
      洪水: [['大洪水', '淹没', C(d.c), W]], 商队: [['西域商', '云集', C(d.c), W]], 义勇: [['众义士', '投奔', L2(me), P]],
    }[d.id] || [];
    default: return [];
  }
}
// a season with nothing to tell: the lord bides his time
const IDLE = [['厉兵', '秣马'], ['招贤', '纳士'], ['兴修', '水利'], ['坐观', '成败'], ['整顿', '军马'], ['养精', '蓄锐'], ['广积', '钱粮'], ['安抚', '军民'], ['操练', '三军'], ['修筑', '城池'], ['招揽', '英雄']];

// the throne events, and whose they are
const THRONE = { 曹丕代汉: 'caocao', 先主称帝: 'liubei', 孙权称帝: 'sunquan' };
// how much a deed weighs: the story first, then what touched the player
function weight(d, me) {
  const mine = [d.a, d.b, d.l, d.lord].includes(me) ? 25 : 0;
  return ({ event: ['曹丕代汉', '先主称帝', '孙权称帝', '卧龙', '三顾茅庐', '官渡之战', '赤壁之战'].includes(d.id) ? (THRONE[d.id] ? 130 : 100) : 22, fall: 90, take: 60, duel: 70, yield: 50, kill: 55, free: 40, find: d.o === 'zhugeliang' ? 95 : 35, hold: 28 }[d.k] || 0) + mine;
}
// a lord named twice in one couplet: the second time by his title, as the novel does
const TITLE = { 刘玄德: '刘皇叔', 曹孟德: '曹丞相', 孙仲谋: '孙讨虏', 袁本初: '袁冀州', 刘景升: '刘荆州', 刘季玉: '刘益州', 马寿成: '马征西', 曹子桓: '魏天子' };
const shares = (a, b) => [...a].some((ch) => b.includes(ch));
// how well two lines answer each other, first then second
export function fit(a, b) {
  let v = 0;
  if (!PING.has(a[2].at(-1)) && PING.has(b[2].at(-1))) v += 4; else if (PING.has(b[2].at(-1))) v += 2;
  if (a[3] === b[3]) v += 2;
  if (shares(a[1], b[1])) v -= 5;
  if (a[2] === b[2]) v -= 4; else if (shares(a[2], b[2])) v -= 1;
  if (a[0] === b[0] && !TITLE[b[0]]) v -= 2;
  return v;
}
/* The best couplet from two deeds, the earlier one first when that does as well. -> [line 1, line 2] */
export function couplet(A, B, n = 0) {
  let best = null;
  for (const [x, y, later] of [[A, B, 0], [B, A, 1]]) for (const a of ways(x)) for (const b of ways(y)) {
    const v = fit(a, b) - later * 0.5 + ((a[1].charCodeAt(0) + b[1].charCodeAt(1) + n * 7) % 5) * 0.01;   // the last part: wording varies by chapter
    if (!best || v > best.v) best = { v, a, b };
  }
  if (!best) return null;
  const crowned = { 刘玄德: G.s?.ev?.shu && '汉天子', 孙仲谋: G.s?.ev?.wu && '吴天子' }[best.b[0]];   // an emperor is named by his throne
  const b = best.a[0] === best.b[0] && TITLE[best.b[0]] ? [crowned || TITLE[best.b[0]], ...best.b.slice(1)] : best.b;   // 刘玄德… / 刘皇叔…
  return [best.a, b].map((w) => w.slice(0, 3).join(''));
}

/* The two lines for the season that just ended, or null. event: the story event of the report, if any. */
export function chapterTitle(event) {
  const s = G.s; if (!s) return null;
  const me = s.lord, deeds = [...(s.deeds || [])];
  if (event?.zh) deeds.push({ k: 'event', id: event.zh, c: event.c, l: THRONE[event.zh] });   // the other line is then another lord's
  const ranked = deeds.map((d, i) => ({ d, w: weight(d, me) - i * 0.01, first: ways(d)[0]?.slice(0, 3).join('') })).filter((x) => x.first).sort((a, b) => b.w - a.w);
  const top = [];
  for (const x of ranked) if (top.length < 2 && !top.some((y) => y.first === x.first || (y.d.k === x.d.k && y.d.c && y.d.c === x.d.c))) top.push(x);
  const two = top.map((x) => x.d);
  // fewer than two deeds: the player, then the strongest rival, bide their time
  const held = (l) => Object.values(s.cities).filter((c) => c.owner === l).length;
  const lords = [me, ...Object.keys(s.lords).filter((l) => l !== me && s.lords[l].alive).sort((a, b) => held(b) - held(a))].filter((l) => !two.some((d) => [d.a, d.l].includes(l)));
  for (let i = 0; two.length < 2 && i < lords.length; i++) two.push({ k: 'idle', l: lords[i] });
  const at = (d) => (deeds.includes(d) ? deeds.indexOf(d) : 99);
  two.sort((a, b) => at(a) - at(b));                    // the earlier deed first, unless the other order makes the better couplet
  return two.length === 2 ? couplet(two[0], two[1], s.turn) : null;
}
