/* Which chapter of the novel a battle recalls: the first rule that fits wins, so the specific ones come first.
 * A rule fits when the battle is at one of its cities (none listed: anywhere), every officer in `all` is on the field, and one of `any` is. */
const RULES = [
  { ch: 49, cities: ['chaisang', 'jiangling', 'jianye', 'xiangyang'], all: ['zhouyu', 'caocao'] },   // the Red Cliffs: Zhou Yu against Cao Cao
  { ch: 41, cities: ['xiangyang', 'jiangling', 'xinye'], all: ['liubei', 'zhaoyun'], any: ['caocao', 'caoren', 'xuchu', 'xiahoudun', 'zhangliao', 'xiahouyuan'] },   // Changban
  { ch: 74, all: ['guanyu'], any: ['pangde', 'caoren'] },
  { ch: 75, all: ['guanyu', 'lumeng'] },
  { ch: 39, cities: ['xinye'], any: ['xiahoudun', 'xuchu', 'lidian'] },   // Bowang slope
  { ch: 40, cities: ['xinye'] },
  { ch: 30, all: ['yuanshao', 'caocao'] },   // Guandu
  { ch: 30, any: ['yuanshao', 'tianfeng', 'wenchou', 'yanliang', 'jushou'], cities: ['xuchang', 'ye', 'luoyang'] },
  { ch: 59, any: ['machao', 'hansui', 'mateng'], cities: ['changan', 'luoyang', 'xuchang'] },
  { ch: 65, any: ['machao'], cities: ['chengdu'] },
  { ch: 64, any: ['zhangren'], cities: ['chengdu'] },
  { ch: 71, any: ['huangzhong', 'xiahouyuan'], cities: ['hanzhong'] },
  { ch: 72, any: ['zhugeliang'], cities: ['hanzhong'] },
  { ch: 43, any: ['zhugeliang'], cities: ['chaisang'] },
  { ch: 51, cities: ['jiangling'], any: ['caoren', 'zhouyu'] },
  { ch: 34, cities: ['xiangyang'], any: ['caimao', 'liubiao'] },
  { ch: 73, cities: ['xiangyang'], any: ['guanyu'] },
  // where nothing special stands, the city's own chapter
  { ch: 19, cities: ['xiapi'] }, { ch: 31, cities: ['runan'] }, { ch: 6, cities: ['luoyang'] }, { ch: 20, cities: ['xuchang'] }, { ch: 32, cities: ['ye'] },
  { ch: 9, cities: ['changan'] }, { ch: 67, cities: ['hanzhong'] }, { ch: 65, cities: ['chengdu'] }, { ch: 45, cities: ['chaisang'] }, { ch: 29, cities: ['jianye'] },
  { ch: 7, cities: ['beiping'] }, { ch: 34, cities: ['xiangyang'] }, { ch: 51, cities: ['jiangling'] }, { ch: 35, cities: ['xinye'] },
];

// the chapter number for a battle (b.to is the city, b.units carry the officers), or 0
export function chapterOfBattle(b) {
  if (!b) return 0;
  const here = new Set(b.units.map((u) => u.o).filter(Boolean));
  const r = RULES.find((x) => (!x.cities || x.cities.includes(b.to)) && (!x.all || x.all.every((o) => here.has(o))) && (!x.any || x.any.some((o) => here.has(o))));
  return r ? r.ch : 0;
}
