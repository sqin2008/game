/* One chapter read again: its title, the story event, any fallen lord's poem, and every line of that season's report. */
import { t, cv, zh } from './i18n.js';
import { hanNum } from './era.js';
import { elegies } from './screens.js';
import { chapterName, chapterDate } from './chapters.js';
import { novelChapterOf } from './seasonbook.js';
import { openNovel } from './novel.js';

// the book link under a chapter: opens 三国演义 at the chapter that goes with this season, over the game
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-season-book]'); if (!b) return;
  e.preventDefault(); openNovel(+b.dataset.seasonBook);
});

export function readerHTML(c) {
  const e = c.event, book = novelChapterOf(c), label = t('Chapter {n}', { n: zh() ? hanNum(book) : book });
  // the report's lines stay in the language they were written in
  const news = c.lines ? `<ul class="news">${c.lines.map((l) => `<li class="${l.tone}">${l.text}</li>`).join('') || `<li>${t('A quiet season.')}</li>`}</ul>`
    : `<p class="muted">${t('The full report of this chapter was not saved. Reports are kept from now on.')}</p>`;
  return `<div class="huimu"><span class="hui">${chapterName(c)}</span><div class="couplet" lang="zh"><p>${cv(c.title[0])}</p><p>${cv(c.title[1])}</p></div><small>${chapterDate(c)}</small></div>
    <p class="bookline"><button data-season-book="${book}" title="${t('Read in the novel: {c}', { c: label })}">📖 ${t('Read in the novel: {c}', { c: label })}</button></p>
    ${e ? `<div class="happened"><span class="seal mini">${cv(e.zh)}</span> <b>${e.title}</b>${e.text ? `<p>${e.text}</p>` : ''}</div>` : ''}${elegies(c.fell)}${news}`;
}
