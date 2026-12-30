/* Officers the player has captured. Each one waits for the player's word: persuade him to serve (once a season),
 * set him free, execute him, or keep him in prison for now. Saved in G.s.captives: [{ o, from, city, tried, asked }];
 * while held, the officer has lord null and held true (nobody can find him by searching). Rivals still decide by chance. */
import { OFFICERS } from './data.js';
import { G, rnd, clamp, join, citiesOf, officersOf, isLord, officerName, lordName, cityName } from './game.js';
import { t, full, join as both } from './i18n.js';
import { deed } from './title.js';

export const captives = () => (G.s?.captives || []);
const find = (o) => captives().find((c) => c.o === o);
const drop = (o) => { G.s.captives = captives().filter((c) => c.o !== o); const q = G.s.officers[o]; q.held = false; };

export function capture(o, from, city) {
  const q = G.s.officers[o]; Object.assign(q, { lord: null, city, held: true, done: true });
  (G.s.captives ||= []).push({ o, from, city, tried: -1, asked: -1 });
}
// how likely he is to agree: low loyalty, a fallen lord and time in prison all help
export function chance(o) {
  const c = find(o), q = G.s.officers[o], fallen = !G.s.lords[c.from]?.alive;
  return clamp((112 - q.loyalty) / 100 + 0.1 + (fallen ? 0.3 : 0), 0.08, 0.95);
}
const no = (text) => ({ ok: false, text });
const told = (r) => { if (r.ok) (G.s.news ||= []).push({ text: r.text, tone: r.joined ? 'good' : '' }); return r; };   // the decision goes into the season's report
const check = (o) => (find(o) ? '' : t('{o} is not your prisoner.', { o: officerName(o) }));

export function persuade(o) {
  const why = check(o); if (why) return no(why);
  const c = find(o), q = G.s.officers[o];
  if (c.tried === G.s.turn) return no(t('{o} has already refused this season.', { o: officerName(o) }));
  if (rnd() < chance(o)) {
    drop(o); join(o, G.s.lord, c.city, 60 + rnd() * 20); deed({ k: 'yield', o, l: G.s.lord });
    return told({ ok: true, joined: o, text: t('{o} bows: he will serve {l}.', { o: officerName(o), l: lordName(G.s.lord) }) });
  }
  c.tried = G.s.turn; q.loyalty = Math.max(0, q.loyalty - 6);
  return told({ ok: true, text: t('{o} refuses: "A loyal man does not serve two lords."', { o: officerName(o) }) });
}
export function release(o) {
  const why = check(o); if (why) return no(why);
  const c = find(o), q = G.s.officers[o], home = G.s.lords[c.from]?.alive ? citiesOf(c.from)[0] : null;
  drop(o); q.loyalty = Math.max(0, q.loyalty - 12);
  if (home) Object.assign(q, { lord: c.from, city: home }); else q.lord = null;
  for (const m of officersOf(G.s.lord)) if (!isLord(m)) G.s.officers[m].loyalty = Math.min(100, G.s.officers[m].loyalty + 2);
  deed({ k: 'free', o, l: G.s.lord });
  return told({ ok: true, text: home ? t('{o} is set free and goes back to {l}, moved by your mercy.', { o: officerName(o), l: lordName(c.from) }) : t('{o} is set free and wanders off.', { o: officerName(o) }) });
}
export function execute(o) {
  const why = check(o); if (why) return no(why);
  drop(o); Object.assign(G.s.officers[o], { gone: true, lord: null });
  for (const m of officersOf(G.s.lord)) if (!isLord(m)) G.s.officers[m].loyalty = Math.max(0, G.s.officers[m].loyalty - 3);
  deed({ k: 'kill', o, l: G.s.lord });
  return told({ ok: true, text: t('{o} is executed. Your officers are shaken.', { o: officerName(o) }) });
}
// a new season: prison wears a man down; one held in a city you lost walks free
export function seasonPassed(say) {
  for (const c of [...captives()]) {
    const q = G.s.officers[c.o];
    if (G.s.cities[c.city].owner !== G.s.lord) { drop(c.o); const home = G.s.lords[c.from]?.alive ? citiesOf(c.from)[0] : null; Object.assign(q, home ? { lord: c.from, city: home } : { lord: null }); say(t('{o} escaped when {c} fell.', { o: officerName(c.o), c: cityName(c.city) }), 'bad'); continue; }
    q.loyalty = Math.max(0, q.loyalty - 3);
  }
}

// the window where the player decides about one prisoner. dialog(html, buttons) and face(id, size) come from main.js
export function captiveHTML(o, face) {
  const c = find(o), d = OFFICERS[o], q = G.s.officers[o];
  return `<div class="bio">${face(o, 110, c.from)}<h2>${full(d)}</h2></div><p>${t('{o}, an officer of {l}, is brought before you in {c}.', { o: officerName(o), l: lordName(c.from), c: cityName(c.city) })}</p>
    <p>${both(t('War {w}, intellect {i}, leadership {d}.', { w: d.war, i: d.int, d: d.lead }), t('Loyalty to his lord: {n}.', { n: q.loyalty }))}</p>
    <ul class="choices"><li><b>${t('Persuade')}</b>${t(': ')}${c.tried === G.s.turn ? t('he refused this season; try again next season.') : t('about {n}% that he agrees.', { n: Math.round(chance(o) * 100) })}</li>
    <li><b>${t('Release')}</b>${t(': ')}${t('he goes home, less loyal there; your officers think well of you.')}</li>
    <li><b>${t('Execute')}</b>${t(': ')}${t('no rival will have him again; your officers lose some loyalty.')}</li>
    <li><b>${t('Keep in prison')}</b>${t(': ')}${t('decide next season; each season in prison weakens his loyalty.')}</li></ul>`;
}
/* Ask about each prisoner not yet asked this season (all: ask about every one). Returns the officers who joined. */
export async function askCaptives(dialog, face, after, all = false) {
  const joined = [];
  for (const c of [...captives()]) {
    if (!all && c.asked === G.s.turn) continue;
    c.asked = G.s.turn;
    for (;;) {
      const can = c.tried !== G.s.turn;
      const v = await dialog(captiveHTML(c.o, face), [[t('Keep in prison'), 'keep', false], [t('Execute'), 'execute', false], [t('Release'), 'release', false], ...(can ? [[t('Persuade'), 'persuade']] : [])]);
      if (!v || v === 'keep') break;
      const r = v === 'persuade' ? persuade(c.o) : v === 'release' ? release(c.o) : execute(c.o);
      after(r);
      if (v !== 'persuade') break;
      await dialog(r.joined ? `<div class="bio">${face(c.o, 110, G.s.lord)}</div><p>${r.text}</p>` : `<p>${r.text}</p>`, [[r.joined ? t('Welcome') : t('Go on'), true]]);
      if (r.joined) { joined.push(r.joined); break; }
    }
  }
  return joined;
}
