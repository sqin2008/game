/* Short sounds made in code: plucked strings, drums and steel. */
import { SET } from './settings.js';
let ac = null;
const tone = (f, at, ms, vol, type = 'triangle') => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + ms / 1000); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + ms / 1000); };
const noise = (f, at, ms, vol) => { const n = Math.floor(ac.sampleRate * ms / 1000), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; g.gain.value = vol; s.connect(q).connect(g).connect(ac.destination); s.start(ac.currentTime + at); };
const SOUNDS = {
  tap: () => tone(587, 0, 90, 0.05), step: () => { noise(300, 0, 70, 0.2); noise(260, 0.1, 70, 0.16); }, order: () => { tone(587, 0, 220, 0.09); tone(880, 0.09, 320, 0.08); }, no: () => tone(196, 0, 180, 0.08),
  clash: () => { noise(3200, 0, 110, 0.3); tone(1480, 0, 160, 0.03, 'square'); noise(180, 0.05, 160, 0.4); }, fire: () => { noise(700, 0, 700, 0.35); noise(1800, 0.1, 400, 0.12); },
  wind: () => { tone(110, 0, 500, 0.1, 'sine'); noise(500, 0.9, 1400, 0.22); noise(900, 1.6, 1800, 0.18); noise(350, 2.4, 1800, 0.14); },
  mist: () => { [196, 247, 294].forEach((f, i) => tone(f, 0.3 + i * 0.7, 2200, 0.06, 'sine')); noise(240, 0.9, 2400, 0.1); },
  drum: () => { for (const t of [0, 0.22, 0.44]) { tone(92, t, 260, 0.28, 'sine'); noise(160, t, 90, 0.3); } }, won: () => [587, 659, 880, 1175].forEach((f, i) => tone(f, i * 0.13, 420, 0.1)), lost: () => [440, 392, 330, 262].forEach((f, i) => tone(f, i * 0.18, 460, 0.09)),
};
export function sfx(name) { if (!SET.sound || !navigator.userActivation?.hasBeenActive) return; try { ac ||= new AudioContext(); SOUNDS[name]?.(); } catch { /* no sound device */ } }
