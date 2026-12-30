/* The chapters so far as one storybook: a single HTML file with a cover (the lord's portrait), a table of contents and
 * every chapter on its own page, in the look of an old printed edition. It opens in any browser and prints as a book. */
import { CITIES } from './data.js';
import { G, lordName } from './game.js';
import { t, cv, zh, LANG } from './i18n.js';
import { elegies } from './screens.js';
import { chaptersOf, chapterName, chapterDate } from './chapters.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// the lord's portrait as a data: address, so the file stands on its own
async function portraitURL(lord) {
  try {
    const r = await fetch(`art/p/${lord}.jpg`); if (!r.ok) return '';
    const b = await r.blob();
    return await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(''); f.readAsDataURL(b); });
  } catch { return ''; }
}

const CSS = `@page { size: A5; margin: 16mm 14mm; }
:root { --paper: #f3ead6; --ink: #2a1f17; --red: #9c2a1f; --muted: #7a6a55; --rule: #c9b48e; }
@media (prefers-color-scheme: dark) { :root { --paper: #221c16; --ink: #eadfca; --red: #e0705f; --muted: #b3a284; --rule: #5a4a36; } }
@media print { :root { --paper: #fff; --ink: #000; --red: #8a1f16; --muted: #555; --rule: #999; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--paper); color: var(--ink); font: 17px/1.75 "Songti SC", "STSong", "SimSun", "Noto Serif CJK SC", "Source Han Serif", Georgia, serif; }
main { max-width: 40em; margin: 0 auto; padding: 24px 20px 60px; }
section { padding: 40px 0; border-bottom: 1px solid var(--rule); break-before: page; }
section:first-child { break-before: auto; }
.cover { text-align: center; padding: 60px 0; }
.cover h1 { font-size: 40px; letter-spacing: .15em; margin: 0 0 6px; }
.cover .sub { color: var(--muted); margin: 0; }
.cover img { width: 220px; max-width: 70%; border: 6px double var(--red); padding: 4px; margin: 28px auto; display: block; background: #f3ead6; }
.cover .end { margin-top: 20px; }
h2 { color: var(--red); text-align: center; letter-spacing: .3em; font-size: 22px; }
ol.toc { list-style: none; padding: 0; margin: 0; }
ol.toc li { display: grid; grid-template-columns: 6em 1fr; gap: 12px; padding: 6px 0; border-bottom: 1px dotted var(--rule); }
ol.toc a { color: inherit; text-decoration: none; } ol.toc .hui { color: var(--red); }
.huimu { text-align: center; margin-bottom: 26px; }
.huimu .hui { color: var(--red); font-size: 20px; letter-spacing: .25em; }
.couplet p { margin: 4px 0; font-size: 22px; letter-spacing: .12em; }
.huimu small { color: var(--muted); font-size: 14px; }
.happened { border: 1px solid var(--rule); padding: 12px 16px; margin: 0 0 20px; }
.happened p { margin: 6px 0 0; }
.seal { display: inline-block; border: 2px solid var(--red); color: var(--red); padding: 0 6px; font-size: 14px; margin-right: 6px; }
.elegy { margin: 20px auto; text-align: center; font-style: normal; }
.elegy figcaption { color: var(--muted); font-size: 14px; margin-bottom: 6px; }
.elegy p { margin: 2px 0; }
ul.news { list-style: none; padding: 0; margin: 0; }
ul.news li { text-indent: 2em; margin: 0 0 8px; }
ul.news li.bad { color: var(--red); }
.muted { color: var(--muted); }
.next { text-align: center; color: var(--muted); margin-top: 28px; font-size: 15px; }
.fin { text-align: center; color: var(--red); letter-spacing: .5em; font-size: 22px; margin-top: 30px; }`;

export function storybookName() {
  const s = G.s, list = chaptersOf(s);
  return `${t('The Tale of {lord}', { lord: lordName(s.lord) })} · ${list.length ? chapterDate(list.at(-1)) : ''}.html`.replace(/[\\/:*?"<>|]/g, '');
}

// the whole book as one HTML document
export async function storybookHTML() {
  const s = G.s, list = chaptersOf(s), all = Object.keys(CITIES).length, title = t('The Tale of {lord}', { lord: lordName(s.lord) });
  const pic = await portraitURL(s.lord);
  const span = list.length === 1 ? chapterDate(list[0]) : list.length ? t('{n} chapters · {a} to {b}', { n: list.length, a: chapterDate(list[0]), b: chapterDate(list.at(-1)) }) : '';
  const ending = s.over === 'won' ? t('The realm is united!') : s.over === 'lost' ? t('Your house has fallen') : t('Holds {a} of {b} cities.', { a: list.at(-1)?.held ?? 0, b: all });
  const chapter = (c, i) => { const e = c.event;
    const news = c.lines ? `<ul class="news">${c.lines.map((l) => `<li class="${esc(l.tone || '')}">${l.text}</li>`).join('') || `<li>${t('A quiet season.')}</li>`}</ul>`
      : `<p class="muted">${t('The full report of this chapter was not saved. Reports are kept from now on.')}</p>`;
    return `<section id="c${i}"><div class="huimu"><div class="hui">${chapterName(c)}</div><div class="couplet" lang="zh"><p>${cv(c.title[0])}</p><p>${cv(c.title[1])}</p></div><small>${chapterDate(c)}</small></div>
      ${e ? `<div class="happened"><span class="seal">${cv(e.zh)}</span> ${e.title === e.zh || cv(e.title) === cv(e.zh) ? '' : `<b>${e.title}</b>`}${e.text ? `<p>${e.text}</p>` : ''}</div>` : ''}${elegies(c.fell)}${news}
      ${i === list.length - 1 ? (s.over ? `<p class="fin">${t('The end')}</p>` : `<p class="next">${t('What happens next? Read on in the chapters to come.')}</p>`) : ''}</section>`; };
  const toc = list.map((c, i) => `<li><a class="hui" href="#c${i}">${chapterName(c)}</a><a href="#c${i}" lang="zh">${cv(c.title[0])}　${cv(c.title[1])}</a></li>`).join('');
  return `<!doctype html><html lang="${LANG === 'en' ? 'en' : LANG === 'zh' ? 'zh-Hans' : 'zh-Hant'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${CSS}</style></head><body><main>
    <section class="cover"><h1>${esc(title)}</h1><p class="sub">${zh() ? '' : 'Sanguo · '}${span}</p>${pic ? `<img src="${pic}" alt="${esc(lordName(s.lord))}">` : ''}<p class="end">${ending}</p></section>
    <section><h2>${t('Contents')}</h2><ol class="toc">${toc}</ol></section>
    ${list.map(chapter).join('')}</main></body></html>`;
}

// save it where the person's downloads go
export async function exportStorybook() {
  const list = chaptersOf(G.s); if (!list.length) return { ok: false, text: t('No chapters yet. Each season you end adds one.') };
  const name = storybookName(), html = await storybookHTML();
  await forge.files.save(name, html, 'text/html');
  return { ok: true, text: t('The storybook is saved: {f}', { f: name }), file: name, chapters: list.length };
}
