/* Era names (年号), as the novel counts the years: 建安五年 is AD 200. Until the Han falls every lord counts by the Han emperor's era;
 * once Cao Pi takes the throne (winter 220) each kingdom counts by its own emperor's. Each list is [first year AD, name]; the first year of an era is 元年. */
const HAN = [[189, '中平'], [190, '初平'], [194, '兴平'], [196, '建安']];
const ERAS = {
  caocao: [...HAN, [220, '黄初'], [227, '太和'], [233, '青龙'], [237, '景初'], [240, '正始'], [249, '嘉平'], [254, '正元'], [256, '甘露'], [260, '景元'], [264, '咸熙']],
  liubei: [...HAN, [221, '章武'], [223, '建兴'], [238, '延熙'], [258, '景耀'], [263, '炎兴']],
  sunquan: [...HAN, [220, '黄初'], [222, '黄武'], [229, '黄龙'], [232, '嘉禾'], [238, '赤乌'], [251, '太元'], [252, '建兴'], [254, '五凤'], [256, '太平'], [258, '永安'], [264, '元兴'], [266, '宝鼎'], [269, '建衡'], [272, '凤凰'], [277, '天纪']],
};

// 1 → 一, 12 → 十二, 120 → 一百二十: Chinese numerals, as the novel writes years and chapters
export function hanNum(n) {
  const d = '〇一二三四五六七八九', f = (x) => (x < 10 ? d[x] : `${x >= 20 ? d[Math.floor(x / 10)] : ''}十${x % 10 ? d[x % 10] : ''}`);
  n = Math.max(1, Math.floor(n)); if (n < 100) return f(n);
  const h = Math.floor(n / 100), r = n % 100; return `${d[h]}百${r ? (r < 10 ? '〇' + d[r] : r < 20 ? '一' + f(r) : f(r)) : ''}`;
}

/* Which count holds in a game at that season: 'wei' once Cao Pi has taken the throne, 'yankang' in 220 before he does
 * (the court renamed the year when Cao Cao died), else 'han'. A game where the house of Cao fell first stays with the Han. */
export function courtAt(s, y, turn, lord) {
  const at = s?.ev.wei;
  if (at && turn >= at) return lord === 'liubei' && !(s.ev.shu && turn >= s.ev.shu) ? 'han' : 'wei';   // 刘备 counts 建安 until his own throne
  return y === 220 && (at || s?.lords.caocao.alive) ? 'yankang' : 'han';
}

// the year AD as the lord's court counts it: 200 → 建安五年, 196 → 建安元年 (another lord, or none: the Han's)
export function eraYear(y, lord, court = 'han') {
  if (court === 'yankang' && lord !== 'liubei') return '延康元年';
  const list = (court === 'wei' && ERAS[lord]) || HAN;
  let e = list[0];
  for (const x of list) if (x[0] <= y) e = x;
  const n = y - e[0] + 1;
  return `${e[1]}${n === 1 ? '元' : hanNum(n)}年`;
}
