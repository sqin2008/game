/* The table of contents: every chapter (season report) so far, with its two-line title, date and what happened.
 * Choosing a row opens that chapter's full report beside the list (js/reader.js). */
import { CITIES } from './data.js';
import { SET } from './settings.js';
import { G, lordName } from './game.js';
import { t, n1, cv, zh } from './i18n.js';
import { hanNum } from './era.js';
import { dateOf } from './screens.js';
import { readerHTML } from './reader.js';

// the saved list; a game saved before the list existed starts it with the report it has open
export function chaptersOf(s) {
  if (!s.chapters) s.chapters = s.report?.title && s.turn > 0 ? [entry(s, s.report)] : [];
  // a chapter kept before reports were: the report still open can fill it in
  const last = s.chapters.at(-1);
  if (last && !last.lines && s.report?.title && last.turn === s.turn && last.title.join() === s.report.title.join()) Object.assign(last, entry(s, s.report));
  return s.chapters;
}
const entry = (s, r) => ({ turn: s.turn, title: r.title, event: r.event ? { zh: r.event.zh, title: r.event.title, text: r.event.text } : null, lines: r.lines || [], fell: r.fell || [], held: Object.values(s.cities).filter((c) => c.owner === s.lord).length });
// called when a season's report is made
export function keepChapter(s, r) {
  const list = chaptersOf(s); if (!r.title || list.some((c) => c.turn === s.turn && c.title.join() === r.title.join())) return;   // the end of the story may add a second chapter in the same season
  list.push(entry(s, r));
}

export const chapterName = (c) => t('Chapter {n}', { n: zh() ? hanNum(c.turn) : c.turn });
export const chapterDate = (c) => dateOf(SET.startYear + Math.floor(c.turn / 4), c.turn, G.s.lord);
// the row that is open: the one chosen, else the newest
export const openChapter = (ui, list) => (list[ui.chapter] ? ui.chapter : list.length - 1);

export function chaptersScreen(ui) {
  const s = G.s, list = chaptersOf(s), all = Object.keys(CITIES).length, on = openChapter(ui, list);
  const what = (c) => [c.event && c.event.zh !== '天下大势' ? (zh() ? `<span class="seal mini">${cv(c.event.zh)}</span>` : `<span class="seal mini">${c.event.zh}</span> ${c.event.title}`) : '', ...c.fell.map((l) => t('{l} has fallen', { l: lordName(l) }))].filter(Boolean).join(zh() ? '；' : '; ');
  const rows = list.map((c, i) => `<tr data-act="chapter" data-id="${i}" tabindex="0" class="${i === on ? 'on' : ''}" aria-selected="${i === on}"><td class="hui">${chapterName(c)}</td><td class="couplet" lang="zh">${cv(c.title[0])}<br>${cv(c.title[1])}</td><td>${chapterDate(c)}</td><td class="what">${what(c)}</td><td class="n">${c.held}/${all}</td></tr>`).join('');
  return `<section class="chapters${list.length ? ' split' : ''}"><div class="pane scroll"><h2>${t('Chapters so far')} <small>${n1(list.length, '{n} chapter', '{n} chapters')}</small></h2>
    ${list.length ? `<table class="list"><thead><tr><th>${t('Chapter')}</th><th>${t('Chapter title')}</th><th>${t('Date')}</th><th>${t('What happened')}</th><th class="n">${t('Your cities')}</th></tr></thead><tbody>${rows}</tbody></table><p class="muted keyhint">${t('↑ ↓ to choose a chapter; its full report shows beside the list.')}</p>` : `<p class="muted">${t('No chapters yet. Each season you end adds one.')}</p>`}
    <div class="row"><button data-act="view" data-view="${s.over ? 'report' : 'map'}">← ${s.over ? t('Back to the end of the story') : t('Back to the map')}</button>${list.length ? `<button data-act="storybook" title="${t('Save every chapter so far as a storybook you can open in a browser and print')} (Ctrl+S)">📖 ${t('Export as storybook')}</button>` : ''}</div></div>
    ${list.length ? `<article class="pane reader">${readerHTML(list[on])}</article>` : ''}</section>`;
}
