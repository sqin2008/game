/* The sounds, made from a few numbers (no files). type: sine, square, triangle, sawtooth or noise.
 * from → to (Hz) over ms, or notes: [[Hz, ms, to?], ...] one after another (overlap: 0.5 runs them into each other).
 * For noise the first number is how bright it is. Play one with G.sfx('jump'). */
G.sounds = {
  jump: { type: 'triangle', from: 260, to: 520, ms: 130, vol: 0.16 },
  land: { type: 'noise', from: 500, ms: 60, vol: 0.05 },
  catch: { type: 'sine', notes: [[880, 70], [1320, 140]], vol: 0.12, overlap: 0.3 },
  stomp: { type: 'square', from: 220, to: 70, ms: 140, vol: 0.09 },
  spring: { type: 'triangle', from: 180, to: 900, ms: 260, vol: 0.16 },
  hurt: { type: 'sawtooth', from: 300, to: 90, ms: 260, vol: 0.1 },
  lost: { type: 'triangle', notes: [[392, 180], [330, 180], [262, 420]], vol: 0.14 },
  won: { type: 'triangle', notes: [[523, 120], [659, 120], [784, 120], [1047, 420]], vol: 0.15, overlap: 0.2 },
};
