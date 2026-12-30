/* The game's music: the theme song (music/theme.mp3) on the map and screens, a battle piece (music/battle.mp3) during a battle.
 * Plays on a loop, quietly, from the first click or key (browsers refuse sound before that). The ♪ button in the top bar turns
 * it on or off; the choice is kept in settings as "music". A missing file is no error. */
import { SET, saveSettings } from './settings.js';

const track = (src) => { const a = new Audio(src); a.loop = true; a.volume = 0.4; a.preload = 'auto'; a.addEventListener('error', () => {}); return a; };
const tracks = { theme: track('music/theme.mp3'), battle: track('music/battle.mp3') };
let scene = 'theme', unlocked = false;
const btn = () => document.getElementById('music');
const paint = () => { const b = btn(); if (!b) return; b.textContent = SET.music === false ? '♪̸' : '♪'; b.classList.toggle('off', SET.music === false); b.setAttribute('aria-pressed', String(SET.music !== false)); };
export const musicOn = () => SET.music !== false;
const sync = () => {
  for (const [k, a] of Object.entries(tracks)) { if (k !== scene || !musicOn() || !unlocked) a.pause(); }
  if (musicOn() && unlocked) tracks[scene].play().catch(() => { /* no file yet, or no sound device */ });
};
export function setMusic(on) { saveSettings({ music: !!on }); paint(); sync(); return musicOn(); }
// 'theme' or 'battle': the piece that fits what is on screen (main.js calls it when the screen is drawn)
export function setScene(name) { name = tracks[name] ? name : 'theme'; if (name === scene) return; scene = name; sync(); }
export const sceneNow = () => scene;

const first = () => { removeEventListener('pointerdown', first, true); removeEventListener('keydown', first, true); unlocked = true; sync(); };
addEventListener('pointerdown', first, true); addEventListener('keydown', first, true);
document.addEventListener('click', (e) => { if (e.target.closest('#music')) setMusic(!musicOn()); });
paint();
