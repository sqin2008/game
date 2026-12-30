/* Which chapter of 三国演义 a season's report reads beside: the chapter of the story's own event when there is one,
 * else the chapter where that year of the novel begins (AD 200 → 建安五年 at chapter 26, and so on to AD 229). */
import { SET } from './settings.js';

// the event's chapter, by its name in js/season.js
const EVENT = { 卧龙: 37, 三顾茅庐: 38, 官渡之战: 30, 赤壁之战: 49, 曹丕代汉: 80, 先主称帝: 80, 孙权称帝: 82 };
// AD 200 to 229, one chapter per year: where that year's events begin in the novel (book/index.json)
const YEAR = [26, 31, 32, 33, 33, 34, 35, 37, 44, 45, 56, 58, 61, 63, 65, 67, 68, 70, 71, 73, 78, 80, 83, 85, 86, 88, 91, 93, 95, 98];

export function novelChapterOf(c) {
  const by = c.event && EVENT[c.event.zh]; if (by) return by;
  const y = SET.startYear + Math.floor(c.turn / 4);          // the year AD the season falls in (js/chapters.js chapterDate)
  return YEAR[Math.min(YEAR.length - 1, Math.max(0, y - 200))];
}
