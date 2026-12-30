/* The novel itself: 三国演义, all 120 chapters, to read beside the game (book/NNN.json, one file per chapter; book/index.json holds the titles).
 * Simplified text is in book/, traditional text (made by Wikisource itself, not by the game's character table) in book/t/.
 * A window of its own over whatever is open: it touches no game state. It keeps the chapter and text size in forge.kv ('novel'). */
import { t, cv, zh, LANG } from './i18n.js';
import { hanNum } from './era.js';
import { marks, toggleMark, removeMark, markOf } from './bookmarks.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad = (n) => String(n).padStart(3, '0');
const saved = () => forge.kv.getJSON('novel', {}) || {};
// which text is read: the English translation (book/en/) or the Chinese original. The person's choice (the button in the book) wins; else the game's language
export const textLang = () => (saved().lang === 'en' || saved().lang === 'zh' ? saved().lang : LANG === 'en' ? 'en' : 'zh');
export const setTextLang = (l) => forge.kv.setJSON('novel', { ...saved(), lang: l === 'en' ? 'en' : 'zh' });
const dirOf = (l) => (l === 'en' ? 'book/en/' : LANG === 'zht' ? 'book/t/' : 'book/');
const dir = () => dirOf(textLang());
const cache = new Map(), indexes = new Map();

const load = async (n, l = textLang()) => {
  const k = dirOf(l) + n, u = `${dirOf(l)}${pad(n)}.json`;
  if (!cache.has(k)) cache.set(k, fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { cache.delete(k); throw e; }));
  return cache.get(k);
};
const titles = async () => {
  const d = dir(); if (!indexes.has(d)) indexes.set(d, fetch(`${d}index.json`).then((r) => r.json()).catch(() => fetch('book/index.json').then((r) => r.json())).catch(() => []));
  return indexes.get(d);
};
const label = (n) => t('Chapter {n}', { n: zh() ? hanNum(n) : n });
export const novelState = { open: false, chapter: null };
let live = null;   // while the book is open: { mark(), go(mark) } for the AI's actions and the rest of the game

export async function openNovel(chapter) {
  if (document.querySelector('dialog.novel')) return;
  const index = await titles(), total = index.length || 120, st = saved();
  const en = textLang() === 'en', ml = en ? 'en' : 'zh', pk = (k) => (en ? 'e' : '') + k;   // en: the English translation is open; its paragraphs differ, so places are kept apart
  let n = Math.min(total, Math.max(1, Math.floor(+chapter || st.chapter || 1))), size = Math.min(30, Math.max(14, st.size || 19)), find = '';
  const d = document.createElement('dialog'); d.className = 'novel'; d.setAttribute('aria-label', t('Romance of the Three Kingdoms'));
  d.innerHTML = `<div class="nv-head"><h2 lang="zh">${cv('三国演义')}${zh() ? '' : ` <small>${t('Romance of the Three Kingdoms')}</small>`}</h2><span class="grow"></span>
    <button data-nv="lang" title="${en ? t('Read the Chinese original') : t('Read the English translation')}">${en ? '中文' : 'English'}</button><button data-nv="side" aria-pressed="false" title="${t('Chinese and English side by side (one text only)')}">⇆ ${t('Side by side')}</button><button data-nv="mark" title="${t('Bookmark this place')} (K)">🔖 ${t('Bookmark')}</button><button data-nv="smaller" title="${t('Smaller text')} (-)">A−</button><button data-nv="larger" title="${t('Larger text')} (+)">A+</button><button data-nv="close" title="${t('Close the book')} (Esc)">✕</button></div>
    <div class="nv-body"><aside><div class="nv-tabs" role="tablist"><button data-tab="ch" class="on" role="tab">${t('Chapters')}</button><button data-tab="mk" role="tab">🔖 ${t('Bookmarks')} <span class="nv-count"></span></button></div><input type="search" class="nv-find" placeholder="${t('Find a chapter')} (/)" aria-label="${t('Find a chapter')}"><ul class="nv-list"></ul></aside>
    <article class="nv-text" tabindex="0" lang="${en ? 'en' : LANG === 'zht' ? 'zh-Hant' : 'zh-Hans'}"></article><article class="nv-text nv-text2" tabindex="0" hidden lang="${en ? (LANG === 'zht' ? 'zh-Hant' : 'zh-Hans') : 'en'}"></article></div>
    <div class="nv-foot"><button data-nv="prev">← ${t('Previous chapter')}</button><span class="nv-where"></span><button data-nv="next">${t('Next chapter')} →</button><span class="grow"></span><small class="muted">${en ? t('Translated by C. H. Brewitt-Taylor (1925), from Wikisource (public domain).') : t('The original text by Luo Guanzhong, from Wikisource (public domain).')}</small></div>`;
  const $ = (q) => d.querySelector(q), text = $('.nv-text'), text2 = $('.nv-text2'), list = $('.nv-list');
  let side = !!st.side;   // both texts of the chapter shown together: Chinese on the left, English on the right
  const body = (c, nn) => `<header><span class="hui">${label(nn)}</span><div class="couplet">${c.title.map((x) => `<p>${esc(x)}</p>`).join('')}</div></header>${c.paras.map((p) => `<p>${esc(p)}</p>`).join('')}`;
  const showSide = async (nn) => {
    d.querySelector('.nv-body').classList.toggle('side', side); d.querySelector('.nv-body').classList.toggle('prim-en', en);
    text2.hidden = !side; $('[data-nv="side"]').setAttribute('aria-pressed', String(side)); $('[data-nv="side"]').classList.toggle('on', side);
    if (!side) return; text2.style.fontSize = `${size}px`; text2.innerHTML = `<p class="muted">${t('Loading…')}</p>`;
    try { const c = await load(nn, en ? 'zh' : 'en'); if (nn === n) { text2.innerHTML = body(c, nn); text2.scrollTop = 0; } } catch { text2.innerHTML = `<p class="bad">${t('This chapter could not be loaded.')}</p>`; }
  };
  let syncing = false;   // the two columns scroll together, by how far down each is
  const follow = (from, to) => from.addEventListener('scroll', () => {
    if (!side || syncing) return; const a = from.scrollHeight - from.clientHeight, b = to.scrollHeight - to.clientHeight;
    syncing = true; to.scrollTop = a > 0 ? (from.scrollTop / a) * b : 0; requestAnimationFrame(() => { syncing = false; });
  });
  follow(text, text2); follow(text2, text);
  const titleOf = (i) => { const e = index[i - 1]; return e ? e.slice(1).join(en ? ' / ' : ' ') : ''; };
  let tab = 'ch';   // the sidebar shows the chapters ('ch') or the bookmarks ('mk')
  const count = () => { const k = marks(ml).length; $('.nv-count').textContent = k ? `(${k})` : ''; };
  const drawMarks = () => {
    list.innerHTML = marks(ml).map((m) => `<li class="nv-mk"><button data-mk="${esc(m.id)}"><b>${label(m.n)} <span lang="${ml}">${esc(titleOf(m.n))}</span></b><span class="nv-snip" lang="${ml}">${esc(en ? m.text : cv(m.text))}…</span></button><button class="nv-x" data-rm="${esc(m.id)}" title="${t('Remove bookmark')}" aria-label="${t('Remove bookmark')}">✕</button></li>`).join('')
      || `<li class="muted nv-none">${t('No bookmarks yet. Press 🔖 to keep your place.')}</li>`;
  };
  const drawList = () => {
    count(); if (tab === 'mk') return drawMarks();
    const q = find.trim(), rows = [];
    for (let i = 1; i <= total; i++) { const ti = titleOf(i); if (q && !(`${label(i)} ${ti} ${i}`).toLowerCase().includes(q.toLowerCase()) && !(`${label(i)} ${cv(ti)}`).includes(cv(q))) continue; rows.push(`<li><button data-n="${i}" class="${i === n ? 'on' : ''}" aria-current="${i === n}"><b>${label(i)}</b> <span lang="${ml}">${esc(ti)}</span></button></li>`); }
    list.innerHTML = rows.join('') || `<li class="muted nv-none">${t('No chapter matches.')}</li>`;
    list.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  };
  // paragraphs of the open chapter (not its heading), the one at the top of the page, and the marks painted on them
  const paras = () => [...text.querySelectorAll(':scope > p:not(.nv-end):not(.muted)')];
  const paintMarks = () => { const at = new Set(marks(ml).filter((m) => m.n === n).map((m) => m.p)); paras().forEach((p, i) => p.classList.toggle('marked', at.has(i))); };
  const hereP = () => { const top = text.getBoundingClientRect().top + 8, i = paras().findIndex((p) => p.getBoundingClientRect().bottom > top); return i < 0 ? Math.max(0, paras().length - 1) : i; };
  const toPara = (i) => { const p = paras()[i]; if (p) text.scrollTop += p.getBoundingClientRect().top - text.getBoundingClientRect().top - 12; };
  // where the person stopped in each chapter: the paragraph at the top of the page, kept per chapter
  let loaded = 0, timer = 0;
  const remember = () => { clearTimeout(timer); timer = 0; if (loaded !== n || !paras().length) return; const s = saved(), p = hereP(), was = (s.pos || {})[pk(n)]; if (was === p || (!was && p === 0)) return; forge.kv.setJSON('novel', { ...s, pos: { ...(s.pos || {}), [pk(n)]: p } }); };
  text.addEventListener('scroll', () => { clearTimeout(timer); timer = setTimeout(remember, 400); });
  const show = async (to, top = true) => {
    remember(); n = Math.min(total, Math.max(1, to)); novelState.chapter = n; forge.kv.setJSON('novel', { ...saved(), chapter: n, size });
    $('[data-nv="prev"]').disabled = n <= 1; $('[data-nv="next"]').disabled = n >= total; $('.nv-where').textContent = `${label(n)} / ${total}`;
    text.style.fontSize = `${size}px`; drawList(); text.innerHTML = `<p class="muted">${t('Loading…')}</p>`;
    try {
      const c = await load(n); if (n !== c.n) return;
      showSide(n);
      text.innerHTML = `${body(c, n)}<p class="nv-end">${n < total ? `<button data-nv="next">${t('Next chapter')} →</button>` : cv('全书完')}</p>`;
      paintMarks(); loaded = n; const at = (saved().pos || {})[pk(n)]; text.scrollTop = 0; if (at > 0) toPara(Math.min(at, paras().length - 1)); if (n < total) load(n + 1).catch(() => {});
    } catch { text.innerHTML = `<p class="bad">${t('This chapter could not be loaded.')}</p>`; }
  };
  const refresh = () => { paintMarks(); count(); if (tab === 'mk') drawMarks(); };
  const markHere = () => {   // keep the place at the top of the page, or let go of it if it is already kept
    const ps = paras(); if (!ps.length) return null;
    const p = hereP(), r = toggleMark({ n, p, text: ps[p].textContent, l: ml }); refresh();
    forge.toast(r.added ? t('Bookmarked: {c}', { c: label(n) }) : t('Bookmark removed')); return r;
  };
  const goMark = async (m) => { await show(m.n); toPara(m.p); text.focus(); };
  const setTab = (k) => { tab = k; for (const b of d.querySelectorAll('[data-tab]')) { b.classList.toggle('on', b.dataset.tab === k); b.setAttribute('aria-selected', String(b.dataset.tab === k)); } $('.nv-find').hidden = k === 'mk'; drawList(); };
  live = { mark: markHere, go: goMark, refresh, chapter: () => n };
  const fit = (z) => { size = Math.min(30, Math.max(14, size + z)); text.style.fontSize = text2.style.fontSize = `${size}px`; forge.kv.setJSON('novel', { ...saved(), chapter: n, size }); };
  d.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.n) { show(+b.dataset.n); text.focus(); } else if (b.dataset.nv === 'close') d.close(); else if (b.dataset.nv === 'prev') { show(n - 1); text.focus(); } else if (b.dataset.nv === 'next') { show(n + 1); text.focus(); } else if (b.dataset.nv === 'lang') { remember(); const at = n; setTextLang(en ? 'zh' : 'en'); d.addEventListener('close', () => openNovel(at), { once: true }); d.close(); } else if (b.dataset.nv === 'side') { side = !side; forge.kv.setJSON('novel', { ...saved(), side }); showSide(n); } else if (b.dataset.nv === 'larger') fit(1); else if (b.dataset.nv === 'smaller') fit(-1);
    else if (b.dataset.nv === 'mark') markHere(); else if (b.dataset.tab) setTab(b.dataset.tab);
    else if (b.dataset.mk) { const m = markOf(b.dataset.mk); if (m) goMark(m); } else if (b.dataset.rm) { removeMark(b.dataset.rm); refresh(); }
  });
  $('.nv-find').addEventListener('input', (e) => { find = e.target.value; drawList(); });
  d.addEventListener('keydown', (e) => {
    const typing = e.target.matches('input'); if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (typing) { if (e.key === 'Enter') { const f = list.querySelector('[data-n]'); if (f) { show(+f.dataset.n); text.focus(); } } return; }
    if (e.key === 'ArrowRight' || e.key === ']') { e.preventDefault(); show(n + 1); } else if (e.key === 'ArrowLeft' || e.key === '[') { e.preventDefault(); show(n - 1); }
    else if (e.key === '+' || e.key === '=') fit(1); else if (e.key === '-') fit(-1); else if (e.key === '/') { e.preventDefault(); setTab('ch'); $('.nv-find').focus(); }
    else if (e.key === 'k' || e.key === 'K') { e.preventDefault(); e.stopPropagation(); markHere(); }
  });
  d.addEventListener('close', () => { remember(); novelState.open = false; live = null; d.remove(); });
  document.body.append(d); d.showModal(); novelState.open = true; await show(n, false); text.focus();
}

// bookmarks, for the AI's actions (js/main.js): the places kept, keeping the place at the top of the open page, going to one, letting one go
export const bookmarkList = async () => { const index = await titles(); return marks(textLang()).map((m) => ({ id: m.id, chapter: m.n, title: (index[m.n - 1] || []).slice(1).join(' / '), paragraph: m.p + 1, begins: m.text })); };
export const bookmarkHere = () => (live ? live.mark() : null);
export async function bookmarkGo(id) {
  const m = markOf(id); if (!m) return null;
  if (textLang() !== (m.l || 'zh')) { setTextLang(m.l || 'zh'); if (live) { closeNovel(); await new Promise((r) => setTimeout(r, 50)); } }   // a place in the other text: open that text
  if (!live) await openNovel(m.n); await live.go(m); return m; }
export function bookmarkRemove(id) { const m = removeMark(id); live?.refresh(); return m; }
export function closeNovel() { document.querySelector('dialog.novel')?.close(); }
export const novelChapter = async (n) => { const c = await load(Math.min(120, Math.max(1, Math.floor(+n) || 1))); return { chapter: c.n, title: c.title.join(' / '), text: c.paras.join('\n') }; };
export const novelTitles = async () => (await titles()).map((e) => ({ chapter: e[0], title: e.slice(1).join(' / ') }));
