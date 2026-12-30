/* Words in the person's language: English, 简体中文 or 繁體中文. t('English text with {names}', {names}) gives it in the chosen one.
 * Keys are the English words themselves; js/zh.js holds the simplified Chinese, and Traditional is made from it character by character. */
import { ZH } from './zh.js';
import { TRAD } from './trad.js';

export const LANGS = [['en', 'English'], ['zh', '简体中文'], ['zht', '繁體中文']];
const guess = () => { const l = (navigator.language || '').toLowerCase(); return !l.startsWith('zh') ? 'en' : /tw|hk|mo|hant/.test(l) ? 'zht' : 'zh'; };
export let LANG = (() => { const k = forge.kv.get('lang'); return LANGS.some(([c]) => c === k) ? k : guess(); })();
export const zh = () => LANG !== 'en';
const missing = new Set();

// simplified → traditional, one character at a time (only the characters the game uses)
export const cv = (s) => (LANG === 'zht' ? String(s).replace(/[㐀-鿿]/g, (c) => TRAD[c] || c) : String(s));

export function t(en, v) {
  let s = en;
  if (LANG !== 'en') { if (ZH[en] != null) s = ZH[en]; else if (!missing.has(en)) { missing.add(en); forge.log('[i18n] no Chinese for:', en); } }
  if (v) s = s.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m));
  return cv(s);
}
export function setLang(code) {
  LANG = code; forge.kv.set('lang', code);
  document.documentElement.lang = code === 'en' ? 'en' : code === 'zh' ? 'zh-Hans' : 'zh-Hant';
}
setLang(LANG);

// a lord, city or officer from data.js ({name, zh}): its name alone, and with the characters beside it in English
export const nm = (o) => (LANG === 'en' ? o.name : cv(o.zh));
export const full = (o) => (LANG === 'en' ? `${o.zh} ${o.name}` : cv(o.zh));
// "1 city" / "3 cities": English picks the word, Chinese has one
export const n1 = (n, one, many, v = {}) => t(n === 1 ? one : many, { n, ...v });
// sentences one after another: a space in English, none in Chinese
export const join = (...s) => s.filter(Boolean).join(LANG === 'en' ? ' ' : '');
// lists: "Ye and Xiapi" / "邺和下邳"
export const and = (a) => (LANG === 'en' ? a.join(' and ') : a.join(t('and')));
