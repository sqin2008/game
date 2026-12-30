// Read aloud, a Studio Kit piece: an app's text spoken sentence by sentence, in Studio's own voice.
//
// A page's own speechSynthesis has only the voices the system came with: a Windows computer set up in English has no
// Chinese voice, Studio's window on Linux has none at all. Studio has a voice for English, Chinese, Spanish and
// Portuguese on every computer, and the person's own voice service when they keep one (forge.speech). Where there is no
// Studio (a published app, a phone), or it has no voice for the language, the browser's voices read instead.
//
//   import { readAloud, sentences, canRead } from './speak.js';
//   const list = sentences(text);                                  // [{from, to, text}]: where each one is in the text
//   const r = readAloud(list, { lang: 'zh-CN', rate: 1, onPiece: (i) => light(list[i]), onState: paintButton });
//   r.pause(); r.resume(); r.go(i); r.rate = 1.2; r.stop();
//
//   readAloud(pieces, {lang, rate, from, onPiece, onState}): pieces are strings or {text}. Call it in the click: a
//     browser lets a page make sound only after one. One reading at a time: a new one stops the one before.
//     onPiece(i) when piece i starts to be heard. onState(state, why): 'preparing' (the voice is being made; the first
//     time ever Studio sets its voice up, which takes a minute or two), 'playing', 'paused', then once 'ended', 'stopped'
//     or 'failed' (why: 'no_voice' no voice for this language here, 'no_sound' the sound could not be played).
//   r.state, r.index (the piece being read), r.done (a promise of {state, why}).
//   sentences(text, {min, max}): cut at sentence ends (short ones joined, long ones cut at a comma), for lighting each.
//   canRead(lang) → false only where nothing could read: no Studio, and a browser with voices but none for the language.
//   studioSynth(): Studio's voice shaped like speechSynthesis ({synth, Utterance}), for code written for that.

const AHEAD = 6, BATCH = 4;        // pieces kept ready after the one being read; pieces asked for in one go
const PATIENCE = 12000;            // before anything was heard: how long Studio may take when the browser could read instead
const ENDED = (s) => s === 'ended' || s === 'stopped' || s === 'failed';
const studio = () => typeof forge !== 'undefined' && forge.speech && typeof forge.speech.say === 'function' ? forge.speech : null;
const synth = () => (typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined' ? speechSynthesis : null);
const tag = (l) => String(l || '').replace('_', '-').toLowerCase();
const says = (s) => /[\p{L}\p{N}]/u.test(s);

// ---- the text in sentences
export function sentences(text, o = {}) {
  const min = o.min || 30, max = o.max || 120, raw = [], lang = o.lang || undefined;
  const cut = (line) => {
    try { return [...new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(line)].map((s) => [s.index, s.index + s.segment.length]); } catch {}
    return [...line.matchAll(/[^。！？!?.]+[。！？!?.”’」』）)"']*\s*|[。！？!?.]+/g)].map((m) => [m.index, m.index + m[0].length]);
  };
  for (const line of String(text).matchAll(/[^\n]+/g)) {     // a sentence never goes over a line break
    let cur = null;
    for (const [a, b] of cut(line[0]).map((x) => x.map((n) => n + line.index))) {
      if (cur && (cur[1] - cur[0] >= min || b - cur[0] > max)) { raw.push(cur); cur = null; }
      cur = cur ? [cur[0], b] : [a, b];
    }
    if (cur) raw.push(cur);
  }
  const out = [];
  for (let [a, b] of raw) {
    while (b - a > max) {
      const s = text.slice(a, a + max), k = Math.max(...['，', '、', '；', '：', ', ', '; ', ': '].map((c) => s.lastIndexOf(c) + c.length - 1));
      const at = k > max / 5 ? k + 1 : s.lastIndexOf(' ') > max / 5 ? s.lastIndexOf(' ') + 1 : max;
      out.push([a, a + at]); a += at;
    }
    out.push([a, b]);
  }
  return out.map(([a, b]) => {
    while (a < b && /\s/.test(text[a])) a++;
    while (b > a && /\s/.test(text[b - 1])) b--;
    return { from: a, to: b, text: text.slice(a, b) };
  }).filter((p) => says(p.text));
}

// ---- the browser's voices
function voiceFor(lang) {
  const vs = synth()?.getVoices() || [], want = tag(lang), base = want.split('-')[0];
  return vs.find((v) => tag(v.lang) === want) || vs.find((v) => tag(v.lang).split('-')[0] === base) || null;
}
// Chrome gives its list a moment after the first ask
async function voicesReady() {
  const s = synth(); if (!s || s.getVoices().length) return;
  await new Promise((r) => { const t = setTimeout(r, 1000); try { s.addEventListener('voiceschanged', () => { clearTimeout(t); r(); }, { once: true }); } catch {} });
}
if (synth()) synth().getVoices();
export function canRead(lang) {
  if (studio()) return true;
  const s = synth(); return !!s && (!s.getVoices().length || !!voiceFor(lang));
}

// ---- the sound: one <audio>, started inside the click so it may play later, and kept busy with a sound too quiet to hear
// until the words come (headphones need a second to wake, and would swallow the first words)
let el = null, hush = '';
function quietSound() {
  if (hush) return hush;
  const n = 8000, b = new DataView(new ArrayBuffer(44 + n * 2)), w = (at, s) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  w(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, 8000, true); b.setUint32(28, 16000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, Math.round((Math.random() * 2 - 1) * 6), true);
  return (hush = URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' })));
}
function wake() {
  el ||= new Audio();
  el.onended = el.onerror = el.onplaying = null; el.loop = true; el.playbackRate = 1; el.src = quietSound();
  el.play().catch(() => {});
}
function rest() { if (!el) return; el.onended = el.onerror = el.onplaying = null; el.pause(); el.loop = false; el.removeAttribute('src'); }

let current = null;
class Reading {
  constructor(pieces, o) {
    this.pieces = pieces.map((p) => (typeof p === 'string' ? p : String((p && p.text) || '')));
    this.o = o; this.lang = o.lang || document.documentElement.lang || 'en-US';
    this.state = ''; this.why = ''; this.index = Math.max(0, Math.min(this.pieces.length - 1, o.from || 0));
    this._rate = +o.rate || 1; this._run = 0; this._heard = false; this._own = !!studio(); this._sound = []; this._asking = false;
    this.done = new Promise((r) => { this._over = r; });
    if (this._own) wake();
    this._go();
  }
  get rate() { return this._rate; }
  set rate(v) {
    this._rate = Math.max(0.5, Math.min(3, +v || 1));
    if (this._own) { if (el && !el.loop) el.playbackRate = this._rate; } else if (this.state === 'playing') this._go();   // the browser's voice takes a speed only at a start
  }
  _say(state, why = '') {
    if (this.state === state || ENDED(this.state)) return;
    this.state = state; this.why = why;
    if (ENDED(state)) { if (current === this) current = null; this._over({ state, why }); }
    try { this.o.onState?.(state, why); } catch (e) { setTimeout(() => { throw e; }); }
  }
  _hush() { this._run++; if (el) { el.onended = el.onerror = el.onplaying = null; if (this._own) el.pause(); } if (!this._own) synth()?.cancel(); }
  _end(state, why) { if (ENDED(this.state)) return; this._hush(); if (this._own) rest(); this._say(state, why); }
  stop() { this._end('stopped'); }
  pause() { if (this.state !== 'playing' && this.state !== 'preparing') return; this._paused = this._own && this.state === 'playing' && el && !el.loop ? el.currentTime : 0; this._hush(); this._say('paused'); }
  resume() { if (this.state === 'paused') { const at = this._paused; if (this._own) wake(); this._go(at); } }
  go(i) { if (ENDED(this.state)) return; this.index = Math.max(0, Math.min(this.pieces.length - 1, i | 0)); if (this.state === 'paused') { this._paused = 0; return; } this._hush(); if (this._own) wake(); this._go(); }

  async _go(at = 0) {
    this._hush(); const run = this._run, gone = () => run !== this._run || ENDED(this.state);
    if (!this.pieces.some(says)) return this._end('ended');
    if (this._own && el && el.paused) wake();
    if (!this._own) await voicesReady();
    for (; this.index < this.pieces.length; this.index++, at = 0) {
      if (gone()) return;
      if (!says(this.pieces[this.index])) continue;
      if (this._own) {
        const late = !this._heard && voiceFor(this.lang) ? new Promise((r) => setTimeout(() => r('late'), PATIENCE)) : new Promise(() => {});
        if (!this._sound[this.index]?.url) this._say('preparing');
        const url = await Promise.race([this._make(this.index), late]);
        if (gone()) return;
        if (url === '') continue;                                      // nothing to say in it
        if (url && url !== 'late') {
          const how = await this._play(url, at, gone);
          if (gone()) return;
          if (how === 'failed') return this._end('failed', 'no_sound');
          this._heard = true; continue;
        }
        rest(); this._own = false; await voicesReady(); if (gone()) return;   // Studio can't: the browser from here on
      }
      const how = await this._browser(this.pieces[this.index], gone);
      if (gone()) return;
      if (how !== 'ended') return this._end('failed', 'no_voice');
      this._heard = true;
    }
    this.index = this.pieces.length - 1; this._end('ended');
  }
  _play(url, at, gone) {
    return new Promise((over) => {
      el.onended = el.onerror = el.onplaying = null; el.loop = false; el.src = url; el.preservesPitch = true; el.playbackRate = this._rate;
      const run = this._run; if (at) el.currentTime = at;
      el.onplaying = () => { if (gone()) return; el.onplaying = null; this._say('playing'); this._piece(); };
      el.onended = () => over('ended'); el.onerror = () => over('failed');
      el.play().catch((e) => { if (run === this._run && e.name !== 'AbortError') over('failed'); });
      this._fill();
    });
  }
  _piece() { try { this.o.onPiece?.(this.index); } catch (e) { setTimeout(() => { throw e; }); } }
  _browser(text, gone) {
    const s = synth(), v = voiceFor(this.lang); if (!s || (s.getVoices().length && !v)) return Promise.resolve('no_voice');
    return new Promise((over) => {
      const u = (this._u = new SpeechSynthesisUtterance(text)); u.lang = this.lang; u.rate = this._rate; if (v) u.voice = v;   // kept: Chrome drops one nobody holds
      u.onstart = () => { if (gone()) return; this._say('playing'); this._piece(); };
      u.onend = () => over('ended'); u.onerror = (e) => over(e.error || 'failed');
      if (!this._heard) this._say('preparing');
      s.speak(u);
      setTimeout(() => { if (!s.speaking && !s.pending && !gone()) over('no_voice'); }, 4000 + text.length * 600);
    });
  }
  // Studio's sound of piece i: a promise of its address, '' when there is nothing to say, null when Studio can't
  _make(i) {
    if (!this._sound[i]) this._ask([i]);
    return this._sound[i].then((u) => { if (this._sound[i]) this._sound[i].url = u; return u; });
  }
  _ask(ix) {
    const s = studio();
    const call = s ? s.say(ix.map((i) => this.pieces[i]), { lang: this.lang }).then((r) => r.lines, () => null) : Promise.resolve(null);
    ix.forEach((i, k) => {
      const p = call.then((ls) => (ls ? (ls[k] && ls[k].audio) || '' : null));
      this._sound[i] = p; p.then((u) => { p.url = u; if (u === null && this._sound[i] === p) this._sound[i] = null; });   // a failed one is asked for again
    });
    return call;
  }
  async _fill() {   // the next pieces, made while this one plays; one ask at a time
    if (this._asking) return; this._asking = true;
    try {
      while (this._own && !ENDED(this.state)) {
        for (let j = 0; j < this.index - 2; j++) if (this._sound[j]) this._sound[j] = null;   // heard: let it go
        const ix = [];
        for (let i = this.index + 1; i < Math.min(this.pieces.length, this.index + 1 + AHEAD) && ix.length < BATCH; i++) if (!this._sound[i] && says(this.pieces[i])) ix.push(i);
        if (!ix.length || !(await this._ask(ix))) return;
      }
    } finally { this._asking = false; }
  }
}
export function readAloud(pieces, o = {}) {
  current?.stop();
  const r = new Reading([].concat(pieces), o);
  if (!ENDED(r.state)) current = r;
  return r;
}
addEventListener('pagehide', () => current?.stop());

// ---- Studio's voice for code written for speechSynthesis (the storybook's readaloud.js): getVoices, speak, cancel,
// speaking; prepare(texts, lang) makes the next lines ready. null where there is no Studio.
export function studioSynth() {
  if (!studio()) return null;
  class Utterance { constructor(text) { this.text = text; this.lang = ''; this.rate = 1; this.voice = null; } }
  const made = new Map(); let queue = [], now = null, run = 0;
  const make = (texts, lang) => {
    const todo = texts.filter((t) => says(t) && !made.has(t)).slice(0, 8); if (!todo.length) return;
    const call = studio().say(todo, { lang }).then((r) => r.lines, () => null);
    todo.forEach((t, k) => made.set(t, call.then((ls) => { if (!ls) made.delete(t); return ls ? ls[k].audio : null; })));
    while (made.size > 40) made.delete(made.keys().next().value);
  };
  const next = async () => {
    const u = (now = queue.shift() || null); if (!u) return;
    const mine = run; make([u.text], u.lang);
    const url = says(u.text) ? await made.get(u.text) : ''; if (mine !== run) return;
    const over = (ev, e) => { if (mine !== run) return; now = null; u[ev]?.(e || {}); if (mine === run && !now) next(); };
    if (url === null) return over('onerror', { error: 'voice-unavailable' });
    if (!url) { u.onstart?.({}); return over('onend'); }
    el.onended = () => over('onend'); el.onerror = () => over('onerror', { error: 'audio-hardware' }); el.onplaying = () => { el.onplaying = null; u.onstart?.({}); };
    el.loop = false; el.src = url; el.preservesPitch = true; el.playbackRate = u.rate || 1;
    el.play().catch((e) => { if (e.name !== 'AbortError') over('onerror', { error: 'not-allowed' }); });
  };
  return { Utterance, synth: {
    getVoices: () => ['en-US', 'zh-CN', 'zh-TW', 'es-MX', 'pt-BR'].map((lang) => ({ name: 'Studio', lang, localService: true, default: lang === 'en-US' })),
    get speaking() { return !!now; }, get pending() { return queue.length > 0; }, prepare: make,
    speak(u) { queue.push(u); if (!now) { wake(); next(); } },
    cancel() { const was = now || queue.length; run++; queue = []; now = null; if (was) rest(); },
  } };
}
// whether the browser has a voice of its own for the language
export const browserReads = (lang) => !!voiceFor(lang);
