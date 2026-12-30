/* After 曹丕 takes the throne (G.s.ev.wei, the season it happened) the house of Cao is led by him: its names, flag and
 * the lord's own abilities change. After 刘备 (G.s.ev.shu) and 孙权 (G.s.ev.wu) take their own thrones their flags become
 * 汉 and 吴. data.js is changed in place, so thrones(s) is called whenever a game starts or is opened. */
import { LORDS, OFFICERS } from './data.js';

const keys = (o, list) => Object.fromEntries(list.map((k) => [k, o[k]]));
const CAO_LORD = keys(LORDS.caocao, ['name', 'zh', 'flag']), CAO = keys(OFFICERS.caocao, ['name', 'zh', 'war', 'int', 'lead']);
const FLAG = { liubei: LORDS.liubei.flag, sunquan: LORDS.sunquan.flag }, CROWN = { liubei: '汉', sunquan: '吴' };

export function wei(on) {
  Object.assign(LORDS.caocao, on ? { name: 'Cao Pi', zh: '曹丕', flag: '魏' } : CAO_LORD);
  Object.assign(OFFICERS.caocao, on ? { name: 'Cao Pi', zh: '曹丕', war: 70, int: 83, lead: 72 } : CAO);
}
// 刘备 or 孙权 on his own throne (on) or not
export function crown(lord, on) { LORDS[lord].flag = on ? CROWN[lord] : FLAG[lord]; }
// the lords as they stand in a game (null: as in AD 200)
export function thrones(s) { const e = s?.ev || {}; wei(!!e.wei); crown('liubei', !!e.shu); crown('sunquan', !!e.wu); }
