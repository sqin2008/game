/* The theme song (music/theme.mp3): plays round and round once the person has clicked or pressed a key, on unless turned off.
   The file may not be there yet; then the button stays hidden. It waits while the book is being read aloud. */
// the quiet instrumental first; the sung one when that is not there
const SOURCES = ['music/theme-quiet.mp3', 'music/theme.mp3'];
let src = 0;
const audio = new Audio(SOURCES[0]);
audio.loop = true; audio.volume = 0.45; audio.preload = 'auto';
let there = false, on = forge.kv.get('music') !== '0', hold = false, onChange = () => {};
audio.addEventListener('loadedmetadata', () => { there = true; sync(); onChange(); });
audio.addEventListener('error', () => { if (src < SOURCES.length - 1) { audio.src = SOURCES[++src]; return; } there = false; onChange(); });

function sync() {
  if (!there) return;
  if (on && !hold && navigator.userActivation?.hasBeenActive) audio.play().catch(() => {}); else audio.pause();
}
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, sync, { capture: true });

export const available = () => there;
export const isOn = () => on;
export const playing = () => there && !audio.paused;
export function setOnChange(fn) { onChange = fn; }
export function toggle(v) { on = v == null ? !on : !!v; forge.kv.set('music', on ? '1' : '0'); sync(); return on; }
// the music steps aside while something is being read aloud
export function hush(v) { if (hold !== !!v) { hold = !!v; sync(); } }
