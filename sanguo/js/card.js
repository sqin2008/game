/* The large portrait of one officer: opened by clicking any small portrait, or a row of "Officers here" in a city. */
import { OFFICERS, TYPES } from './data.js';
import { G, isLord, lordName, cityName } from './game.js';
import { portrait } from './art.js';
import { t, full, zh, cv } from './i18n.js';
import { BIOS } from './bios.js';

// his short life, after the novel, in the person's language (Cao Pi's once he has taken the throne)
export function bioText(o) {
  const b = BIOS[o === 'caocao' && G.s?.ev?.wei ? 'caopi' : o];
  return b ? (zh() ? cv(b.zh) : b.en) : '';
}
export const bioHTML = (o) => { const s = bioText(o); return s ? `<p class="life">${s}</p>` : ''; };

export function cardHTML(o) {
  const d = OFFICERS[o], s = G.s, q = s.officers[o], yours = q.lord === s.lord, prisoner = (s.captives || []).find((c) => c.o === o);
  const where = prisoner ? `${t('of {l}', { l: lordName(prisoner.from) })} · ${t('held in {c}', { c: cityName(prisoner.city) })}`
    : !q.lord ? '' : isLord(o) ? (yours ? t('Your lord, in {c}', { c: cityName(q.city) }) : cityName(q.city)) : t('Serves {l} in {c}', { l: lordName(q.lord), c: cityName(q.city) });
  const stats = [['War', d.war], ['Intellect', d.int], ['Leadership', d.lead], ...(yours || prisoner ? [['Loyalty', q.loyalty]] : [])];
  return `<div class="card"><img src="${portrait(o)}" alt=""><h2>${full(d)}</h2><p class="muted">${where}</p>
    <dl>${stats.map(([l, v]) => `<div><dt>${t(l)}</dt><dd>${v}</dd></div>`).join('')}<div><dt>${t('Unit')}</dt><dd>${t(TYPES[d.unit].name)}</dd></div></dl>${bioHTML(o)}</div>`;
}
