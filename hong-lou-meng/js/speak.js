/* Read aloud in Studio's own voice (the Kit's speak block, _kit/speak.js), which reads Chinese on a computer that has no Chinese
   voice; in a published copy the browser's voices read. The text is cut into sentences (long ones at a comma). The sentence being read is lit on the page with the browser's text highlight, no markup added. */
import { t, LANG } from './i18n.js';
import { readAloud, canRead } from '../studio/kit/1/speak.js';

export const supported = canRead('zh-CN') || canRead('en-US');
export const RATES = [0.8, 1, 1.2, 1.5];
let rate = RATES.includes(+forge.kv.get('speakrate')) ? +forge.kv.get('speakrate') : 1;
let owner = '', voice = null, waits = false;   // what is being read (a key for the screen and text), the reading itself, and whether its voice is still being made
let view = null, list = [], now = -1, getEls = null;   // the text on the page, its pieces, the piece being read, how to find the text again

export const speaking = () => !!owner;
export const speed = () => rate;
export const langCode = (zh) => (zh ? (LANG === 'zht' ? 'zh-TW' : 'zh-CN') : LANG === 'en' ? 'en-US' : LANG === 'zht' ? 'zh-TW' : 'zh-CN');

// the text of some elements as one string (a line break between elements and at <br>), and where each text node starts in it
function collect(els) {
  let full = ''; const segs = [];
  for (const el of els) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.nodeType === 3) { segs.push({ node: n, start: full.length, len: n.data.length }); full += n.data; } else if (n.tagName === 'BR') full += '\n'; }
    full += '\n';
  }
  return { full, segs };
}
const SENT = /[^。！？!?；;.\n]+[。！？!?；;.”’」』）)]*|[。！？!?；;.”’」』）)]+/g;
// pieces of the text as {from, to, s}: a sentence each (short ones joined), a long one cut at its commas
function pieces(full) {
  const raw = [];
  for (const line of full.matchAll(/[^\n]+/g)) {
    let cur = null;
    for (const m of line[0].matchAll(SENT)) {
      const from = line.index + m.index, to = from + m[0].length;
      if (cur && cur.to - cur.from + m[0].length > 30) { raw.push(cur); cur = null; }
      cur = cur ? { from: cur.from, to } : { from, to };
    }
    if (cur) raw.push(cur);
  }
  const out = [];
  for (let p of raw) {
    while (p.to - p.from > 100) {
      const seg = full.slice(p.from, p.from + 100), k = Math.max(seg.lastIndexOf('，'), seg.lastIndexOf('、'), seg.lastIndexOf('：'), seg.lastIndexOf(','));
      const cut = p.from + (k > 20 ? k + 1 : 100); out.push({ from: p.from, to: cut }); p = { from: cut, to: p.to };
    }
    out.push(p);
  }
  return out.map((p) => { let { from, to } = p; while (from < to && /\s/.test(full[from])) from++; while (to > from && /\s/.test(full[to - 1])) to--; return { from, to, s: full.slice(from, to) }; }).filter((p) => p.s);
}

// the lit sentence (the CSS Custom Highlight API; a browser without it just reads)
const lights = typeof Highlight !== 'undefined' && typeof CSS !== 'undefined' && CSS.highlights;
const clear = () => { if (lights) CSS.highlights.delete('reading'); };
const at = (off, end) => { for (const s of view.segs) if (off >= s.start && (end ? off <= s.start + s.len : off < s.start + s.len)) return [s.node, off - s.start]; return null; };
function apply() {
  clear(); const p = list[now]; if (!lights || !owner || !view || !p) return;
  const a = at(p.from, false), b = at(p.to, true); if (!a || !b) return;
  const r = new Range(); r.setStart(...a); r.setEnd(...b); CSS.highlights.set('reading', new Highlight(r));
  const el = a[0].parentElement, box = el?.closest('.scroll, #bookpage')?.getBoundingClientRect(), pos = r.getBoundingClientRect();
  if (box && (pos.top < box.top + 40 || pos.bottom > box.bottom - 40)) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
// after the page has been drawn again: find the same text in the new elements and light the same sentence
export function relight() {
  if (!owner || !getEls) return;
  const v = collect(getEls()); if (v.full !== view?.full) return clear();
  view = v; apply();
}

export function stop() { const v = voice; voice = null; owner = ''; now = -1; waits = false; v?.stop(); clear(); }
// called before every draw: reading stops when the screen or the text it was reading is no longer there
export function keep(key) { if (owner && owner !== key) { stop(); return true; } return false; }

// a point on the screen (where a click landed) as a text node and offset, for starting to read from there
export function pointAt(x, y) {
  const c = document.caretPositionFromPoint?.(x, y);
  if (c) return { node: c.offsetNode, off: c.offset };
  const r = document.caretRangeFromPoint?.(x, y);
  return r ? { node: r.startContainer, off: r.startOffset } : null;
}
// the piece to start from: the one holding the point (or, for an element, its first text)
function startPiece(v, ps, at) {
  if (!at?.node) return 0;
  let pos = -1;
  const hit = v.segs.find((s) => s.node === at.node);
  if (hit) pos = hit.start + Math.min(at.off || 0, hit.len);
  else { const inside = v.segs.find((s) => at.node.contains?.(s.node)); if (inside) pos = inside.start; }
  if (pos < 0) return 0;
  const k = ps.findIndex((p) => p.to > pos);
  return k < 0 ? 0 : k;
}

// read what is in the elements that getElements() finds (from a point, when one is given) (it is called again after a redraw, to light the sentence again)
export function read(key, getElements, lang, onChange, at = null, onDone = null) {
  if (!supported) return { ok: false, why: t('This browser cannot read aloud.', '此浏览器不能朗读。') };
  stop();
  const v = collect(getElements()), ps = pieces(v.full); if (!ps.length) return { ok: false, why: t('Nothing to read.', '没有可读的文字。') };
  const from = startPiece(v, ps, at);
  owner = key; getEls = getElements; view = v; list = ps; now = from; waits = true; apply();
  let mine = null;   // states that come before readAloud returns are this reading's too
  const own = () => owner === key && list === ps && (!mine || voice === mine);
  mine = voice = readAloud(ps.map((p) => p.s), { lang, rate, from,
    onPiece: (i) => { if (own()) { now = i; apply(); } },
    onState: (state, why) => {
      if (!own()) return;
      if (state === 'preparing' || state === 'playing') { const w = state === 'preparing'; if (w !== waits) { waits = w; onChange?.(); } return; }
      if (state !== 'ended' && state !== 'failed') return;
      voice = null; owner = ''; now = -1; waits = false; clear(); onChange?.();
      if (state === 'ended') onDone?.();
      else forge.toast(why === 'no_sound' ? t('The sound could not be played.', '无法播放声音。') : t('There is no voice for this language here.', '这里没有这种语言的语音。'));
    } });
  onChange?.();
  return { ok: true, pieces: ps.length };
}
// the buttons for a page: read aloud / stop, and (when asked) the reading speed
export const readBtn = (withSpeed) => !supported ? '' : `<button data-act="speak" title="${t('Read aloud', '朗读')} (R)">${speaking() ? `⏹ ${waits ? t('Preparing the voice…', '正在准备语音…') : t('Stop', '停止')}` : `🔈 ${t('Read aloud', '朗读')}`}</button>${withSpeed ? `<button data-act="speakrate" class="muted" title="${t('Reading speed', '朗读速度')}">${rate}×</button><button data-act="speakauto" class="${auto ? '' : 'muted'}" aria-pressed="${auto}" title="${t('At the end of a chapter, go on to the next and keep reading', '读完一回，接着读下一回')}">⏭ ${auto ? t('Read on: on', '连读：开') : t('Read on: off', '连读：关')}</button>` : ''}`;
let auto = forge.kv.get('speakauto') !== '0';
export const autoOn = () => auto;
export function toggleAuto(v) { auto = v == null ? !auto : !!v; forge.kv.set('speakauto', auto ? '1' : '0'); return auto; }
export function cycleRate() { rate = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; if (voice) voice.rate = rate; forge.kv.set('speakrate', String(rate)); return rate; }
