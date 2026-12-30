/* Words in the person's language: English, 简体中文 or 繁體中文.
 * Every text is a pair [English, simplified Chinese]; T(pair) gives it in the chosen language, and Traditional is made
 * from the simplified character by character (js/trad.js). Saved news are pairs too, so they follow the language. */
import { TRAD } from './trad.js';

export const LANGS = [['en', 'English'], ['zh', '简体中文'], ['zht', '繁體中文']];
const guess = () => { const l = (navigator.language || '').toLowerCase(); return !l.startsWith('zh') ? 'en' : /tw|hk|mo|hant/.test(l) ? 'zht' : 'zh'; };
export let LANG = (() => { const k = forge.kv.get('lang'); return LANGS.some(([c]) => c === k) ? k : guess(); })();
// words where one simplified character stands for two traditional ones
const WORDS = [['头发', '頭髮'], ['铰发', '鉸髮'], ['带发', '帶髮'], ['干净', '乾淨']];
export const cv = (s) => (LANG === 'zht' ? WORDS.reduce((x, [a, b]) => x.replaceAll(a, b), String(s)).replace(/[㐀-鿿]/g, (c) => TRAD[c] || c) : String(s));
export const T = (p) => (p == null ? '' : Array.isArray(p) ? (LANG === 'en' ? p[0] : cv(p[1])) : String(p));
export const t = (en, zh) => T([en, zh]);

// a pair with {names} filled in; each value is a pair itself, a number or a word
export function fill(en, zh, v = {}) {
  const put = (s, i) => s.replace(/\{(\w+)\}/g, (m, k) => { const x = v[k]; return x == null ? m : Array.isArray(x) ? x[i] : typeof x === 'number' ? x.toLocaleString('en-US') : x; });
  return [put(en, 0), put(zh, 1)];
}
export function setLang(code) {
  LANG = code; forge.kv.set('lang', code);
  document.documentElement.lang = code === 'en' ? 'en' : code === 'zh' ? 'zh-Hans' : 'zh-Hant';
}
