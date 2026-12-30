/* The book itself: the 120 chapters of the novel, in book/hans/NNN.txt and book/hant/NNN.txt (first line the title, then paragraphs
   separated by a blank line, lines of a poem by a single newline). book/index.json holds the titles. Loaded one chapter at a time. */
import { t, T, LANG } from './i18n.js';
import * as g from './game.js';
import { readBtn, relight } from './speak.js';

// the novel chapters each story event follows (a reading of the plot, not exact: the game's events are written after these episodes)
const LINK = { visit: [18], curse: [25], flowers: [27], snow: [49], granny: [41], beating: [33], yuanyang: [46], cloak: [52], rent: [56], reform: [56], birthday: [62], search: [74], wolf: [80], jade: [94], consort: [95], match: [96, 97], raid: [105, 106], proposal: [119], faraway: [120] };
// the novel chapters a story event follows (by its id)
export const chaptersOf = (id) => LINK[id] || [];
// chapter number -> the event's name, for the chapters the game has reached so far
export function reachedMap() { const m = new Map(); for (const c of g.G.s?.chapters || []) for (const n of LINK[c.id] || []) m.set(n, c.event); return m; }

const cache = new Map();
let index = null;
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
export const variant = () => (LANG === 'zht' ? 'hant' : 'hans');
export const COUNT = 120;
// the index is read once at start, so a link can show its chapter's title
export const indexReady = loadIndex();
// a chapter's title for a link, from the index (empty until it has been read)
export const chapterTitle = (n) => { const s = short(titles()[n - 1]); return s ? s.replace(/[\s　]+/g, ' · ') : ''; };
export const SIZES = [14, 16, 18, 20, 22, 26, 30, 36];
const num = (n) => String(n).padStart(3, '0');

export async function loadIndex() { if (!index) { try { index = await (await fetch('book/index.json')).json(); } catch { index = { hans: [], hant: [] }; } } return index; }
export async function loadChapter(n) {
  const k = `${variant()}${n}`; if (cache.has(k)) return cache.get(k);
  const r = await fetch(`book/${variant()}/${num(n)}.txt`); if (!r.ok) throw new Error(`chapter ${n}`);
  const text = await r.text(); cache.set(k, text); return text;
}
const titles = () => index?.[variant()] || [];
const short = (s) => (s || '').replace(/^第.+?回[\s　]*/, '');

export function bookScreen(ui) {
  const n = ui.bookChapter || 1, list = titles(), size = ui.bookSize || 18;
  const hit = reachedMap();
  const rows = Array.from({ length: COUNT }, (_, i) => { const on = hit.has(i + 1); return `<tr class="${i + 1 === n ? 'on' : ''}${on ? ' reached' : ''}" tabindex="0" data-act="bookch" data-id="${i + 1}"${on ? ` title="${esc(T(hit.get(i + 1)))}"` : ''}><td class="n">${i + 1}</td><td>${esc(short(list[i]))}</td></tr>`; }).join('');
  return `<section class="split" style="grid-template-columns:minmax(260px,360px) minmax(0,1fr)"><div class="pane scroll" id="booklist"><h2>${t('The book', '原著')}</h2><p class="tip">${t('Dream of the Red Chamber, by Cao Xueqin: all 120 chapters, in Chinese (from Wikisource, public domain).', '曹雪芹《红楼梦》一百二十回全文（取自维基文库，公有领域）。')}</p>${hit.size ? `<p class="tip">${t('● marks the chapters your game has reached so far.', '● 为你此局已及之回。')}</p>` : ''}<table class="list chapters"><tbody>${rows}</tbody></table></div><article class="pane scroll book" id="bookpage"><div class="row"><button data-act="bookgo" data-step="-1" ${n <= 1 ? 'disabled' : ''} title="←">‹ ${t('Previous', '上一回')}</button><span class="muted">${n} / ${COUNT}</span>${readBtn(true)}<span class="fontsize"><button data-act="booksize" data-d="-1" title="${t('Smaller text', '字小一点')} (-)" ${size <= SIZES[0] ? 'disabled' : ''}>A−</button><button data-act="booksize" data-d="0" title="${t('Normal size', '恢复默认')}" class="muted">${size}</button><button data-act="booksize" data-d="1" title="${t('Larger text', '字大一点')} (+)" ${size >= SIZES.at(-1) ? 'disabled' : ''}>A+</button></span><button data-act="bookgo" data-step="1" ${n >= COUNT ? 'disabled' : ''} title="→">${t('Next', '下一回')} ›</button></div><div id="bookbody" class="bookbody" style="font-size:${size}px" title="${t('Click a sentence to read aloud from there', '点一句，从这里起朗读')}"><p class="muted">…</p></div></article></section>`;
}

// fill in the chapter once it has arrived (called after each draw of the book screen)
export async function fillBook(ui) {
  const n = ui.bookChapter || 1, body = document.querySelector('#bookbody'); if (!body) return;
  await loadIndex(); const list = titles();
  if (list.length) document.querySelectorAll('#booklist tr').forEach((tr, i) => { tr.children[1].textContent = short(list[i]); });
  try {
    const [title, ...rest] = (await loadChapter(n)).split(/\n\n+/);
    if (ui.bookChapter && ui.bookChapter !== n || document.querySelector('#bookbody') !== body) return;
    body.innerHTML = `<h1>${esc(title)}</h1>${rest.map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}<div class="row mid"><button data-act="bookgo" data-step="1" ${n >= COUNT ? 'disabled' : ''}>${t('Next chapter', '下一回')} ›</button></div>`;
  } catch { body.innerHTML = `<p class="bad">${t('This chapter could not be loaded.', '此回未能读出。')}</p>`; }
  if (ui.bookShown !== `${variant()}${n}`) { ui.bookShown = `${variant()}${n}`; document.querySelector('#bookpage')?.scrollTo(0, 0); } else document.querySelector('#bookpage')?.scrollTo(0, ui.bookTop || 0);
  document.querySelector('#booklist tr.on')?.scrollIntoView({ block: 'nearest' });
  relight();
}
