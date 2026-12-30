/* Bookmarks in the novel (js/novel.js): a place is a chapter and the paragraph at the top of the page, so it survives a change of
 * text size. Kept in forge.kv 'novel-marks': [{id, n (chapter), p (paragraph, from 0), text (its first words), at (ms), l ('en' for
 * the English translation; none for the Chinese)}], in book order. The two texts have different paragraphs, so a mark belongs to one. */
const KEY = 'novel-marks';
const all = () => (forge.kv.getJSON(KEY, []) || []).filter((m) => m && m.n >= 1 && m.p >= 0);
const lang = (m) => m.l || 'zh';
export const marks = (l = 'zh') => all().filter((m) => lang(m) === l);
const keep = (list) => { list.sort((a, b) => a.n - b.n || a.p - b.p); forge.kv.setJSON(KEY, list); return list; };

// a place already marked is un-marked: the same button both ways. Gives { added, mark } or { removed, mark }
export function toggleMark({ n, p, text, l = 'zh' }) {
  const list = all(), i = list.findIndex((m) => m.n === n && m.p === p && lang(m) === l);
  if (i >= 0) { const [mark] = list.splice(i, 1); keep(list); return { removed: true, mark }; }
  const mark = { id: Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), n, p, text: String(text || '').trim().slice(0, 30), at: Date.now(), ...(l === 'en' ? { l } : {}) };
  keep([...list, mark]); return { added: true, mark };
}
export function removeMark(id) {
  const list = all(), i = list.findIndex((m) => m.id === id); if (i < 0) return null;
  const [mark] = list.splice(i, 1); keep(list); return mark;
}
export const markOf = (id) => all().find((m) => m.id === id) || null;
