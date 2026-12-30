/* The city screen's painted header: every city has its own scene (art/m/scene-<city id>.jpg, hand-tinted woodblock
 * panoramas in the portraits' style) and a four-character epithet, in each language. */
import { CITIES, SEASONS } from './data.js';
import { LANG, t, zh, cv } from './i18n.js';
import { seasonURL, paint } from './weather.js';

// [how far down the picture the header looks (%), so that gate and foreground both show; zh; zht; en]
const S = {
  beiping:   [58, '幽燕边塞', '幽燕邊塞', 'A frontier fortress of the far north, facing the steppe'],
  ye:        [38, '河北雄都', '河北雄都', 'The great city north of the Yellow River'],
  changan:   [54, '西京故都', '西京故都', 'The old western capital of the Han, behind the passes'],
  luoyang:   [62, '东京旧都', '東京舊都', 'The eastern capital, burnt and rebuilding, on the Luo'],
  xuchang:   [60, '天子所在', '天子所在', 'Where the Han emperor now holds court'],
  xiapi:     [56, '徐州重镇', '徐州重鎮', 'The stronghold of Xu province, ringed by rivers'],
  xinye:     [74, '荆北小县', '荊北小縣', 'A small town on Jing province’s northern edge'],
  runan:     [74, '豫州沃野', '豫州沃野', 'The rich farmland of Yu province'],
  hanzhong:  [54, '蜀道咽喉', '蜀道咽喉', 'The gate of the roads into Shu, ringed by mountains'],
  xiangyang: [52, '荆州首府', '荊州首府', 'The seat of Jing province, on the Han river'],
  jiangling: [58, '大江重镇', '大江重鎮', 'A river stronghold full of ships and stores'],
  chengdu:   [72, '天府之国', '天府之國', 'The heart of Shu, the land of abundance'],
  chaisang:  [64, '江东门户', '江東門戶', 'The western gate of Jiangdong, where Wu trains its fleet'],
  jianye:    [60, '虎踞龙盘', '虎踞龍盤', 'Where the tiger crouches and the dragon coils: Wu’s city on the Yangtze'],
};
// the header's picture in that season (0 spring … 3 winter); data-scene lets weather.js fill it in when it is painted
export const sceneStyle = (id, season) => { const url = seasonURL(id, season); return `${url ? `background-image:url(${url});` : ''}background-position:right ${(S[id] || [50])[0]}%`; };
export const epithet = (id) => { const e = S[id]; return e ? (LANG === 'en' ? e[3] : LANG === 'zht' ? e[2] : e[1]) : ''; };
// the whole painting, uncropped, for the large window that a click on the header opens
export function paintingHTML(id, season) {
  const c = CITIES[id], name = zh() ? cv(c.zh) : `${c.name} ${c.zh}`, all = Object.keys(CITIES), i = all.indexOf(id);
  const nav = (k, sign, label, key) => `<button data-step="${k}" title="${t(label)} (${key})" aria-label="${t(label)}">${sign}</button>`;
  for (const k of [1, -1]) paint(all[(i + k + all.length) % all.length], season);   // the neighbours, ready to show
  const url = seasonURL(id, season), year = SEASONS.map((s, k) => `<button data-season="${k}" class="${k === season ? 'on' : ''}" aria-pressed="${k === season}" title="${t(s)} (${k + 1})">${t(s)}</button>`).join('');
  return `<figure class="painting"><img data-scene="${id}:${season}" ${url ? `src="${url}"` : ''} alt="${t('Painting of {c}', { c: name })}"><figcaption><b>${name}</b><span>${epithet(id)}</span><span class="seasons">${year}</span>
    <span class="cardnav">${nav(-1, '‹', 'Previous painting', '←')}<span class="muted">${i + 1} / ${all.length}</span>${nav(1, '›', 'Next painting', '→')}</span></figcaption></figure>`;
}
