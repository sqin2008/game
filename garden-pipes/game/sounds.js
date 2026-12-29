/* The sounds, made from a few numbers (no files). type: sine, square, triangle, sawtooth or noise.
 * from → to (Hz) over ms, or notes: [[Hz, ms, to?], ...] one after another (overlap: 0.5 runs them into each other).
 * For noise the first number is how bright it is. Play one with G.sfx('tick').
 * Turning a piece plucks a note of a five-note scale, by its column (pluck0 … pluck9): any clicks sound well together. */
G.sounds = {
  tick: { type: 'noise', from: 1400, ms: 35, vol: 0.05 },
  stuck: { type: 'triangle', notes: [[150, 60], [120, 90]], vol: 0.12 },
  flow: { type: 'noise', from: 700, ms: 420, vol: 0.035 },
  hint: { type: 'sine', notes: [[660, 70], [880, 70], [990, 140]], vol: 0.07, overlap: 0.4 },
  bird: { type: 'sine', notes: [[2300, 60, 2900], [2700, 50, 2300], [2500, 90, 3100]], vol: 0.018 },
  bird2: { type: 'sine', notes: [[1900, 110, 2300], [1900, 110, 2300]], vol: 0.016 },
  won: { type: 'triangle', notes: [[523, 170], [659, 170], [784, 170], [1047, 260], [1319, 700]], vol: 0.12, overlap: 0.35 },
};
[262, 294, 330, 392, 440, 523, 587, 659, 784, 880].forEach((hz, i) => { G.sounds['pluck' + i] = { type: 'triangle', from: hz, ms: 230, vol: 0.13 }; });
[523, 587, 659, 784, 880, 1047, 1175, 1319].forEach((hz, i) => { G.sounds['bloom' + i] = { type: 'sine', notes: [[hz, 130], [hz * 1.5, 380]], vol: 0.12, overlap: 0.5 }; });
