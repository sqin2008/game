/* The puzzle itself, without pictures: which way pieces point and where the water gets to.
 * Directions: 0 right, 1 down, 2 left, 3 up. A piece has open ends `base`; turned `rot` quarter turns clockwise. */
window.Pipes = (function () {
  const STEP = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const BASE = { line: [0, 2], bend: [0, 1], tee: [0, 1, 2] };
  const PIECE = {
    '─': ['line', 0], '│': ['line', 1], '┌': ['bend', 0], '┐': ['bend', 1], '┘': ['bend', 2], '└': ['bend', 3],
    '┬': ['tee', 0], '┤': ['tee', 1], '┴': ['tee', 2], '├': ['tee', 3],
  };
  const ends = (c) => (c.kind === 'pipe' ? BASE[c.shape].map((d) => (d + c.rot) % 4) : c.kind === 'tap' ? [c.dir] : []);
  const same = (shape, a, b) => (((a - b) % (shape === 'line' ? 2 : 4)) + 4) % (shape === 'line' ? 2 : 4) === 0;

  function read(L) {
    const rows = L.map.length, cols = L.map[0].length, cells = [];
    L.map.forEach((row, r) => [...row].forEach((ch, c) => {
      const mark = (L.marks && L.marks[r][c]) || '.', o = { i: cells.length, c, r, kind: 'earth' };
      if (PIECE[ch]) Object.assign(o, { kind: 'pipe', shape: PIECE[ch][0], rot: PIECE[ch][1], right: PIECE[ch][1], bolted: mark === 'x', tie: 'abc'.includes(mark) ? mark : null });
      else if ('>v<^'.includes(ch)) Object.assign(o, { kind: 'tap', dir: '>v<^'.indexOf(ch) });
      else if (ch === 'f') o.kind = 'flower'; else if (ch === 'o') o.kind = 'pond';
      cells.push(o);
    }));
    return { rows, cols, cells };
  }
  const next = (b, o, d) => { const c = o.c + STEP[d][0], r = o.r + STEP[d][1]; return c < 0 || r < 0 || c >= b.cols || r >= b.rows ? null : b.cells[r * b.cols + c]; };
  const joins = (b, o, d) => { const n = next(b, o, d); return n && (n.kind === 'flower' || ends(n).includes((d + 2) % 4)) ? n : null; };
  // where the water is: Map cell → {from: the cell before it, side: where it comes in}, nearest the tap first
  function water(b) {
    const got = new Map(), line = b.cells.filter((o) => o.kind === 'tap');
    for (const o of line) got.set(o, { from: null, side: null });
    for (const o of line) for (const d of ends(o)) { const n = joins(b, o, d); if (n && !got.has(n)) { got.set(n, { from: o, side: (d + 2) % 4 }); line.push(n); } }
    return got;
  }
  const watered = (b, got = water(b)) => b.cells.filter((o) => o.kind === 'flower' && got.has(o)).length;
  const group = (b, o) => (o.tie ? b.cells.filter((q) => q.tie === o.tie) : [o]);

  // a garden always starts the same way, so best scores compare: its own chance, from its name (Math.random isn't seeded yet
  // while a scene is being created)
  const chanceOf = (name) => { let n = 7; for (const ch of name) n = (n * 31 + ch.charCodeAt(0)) % 2147483647; const go = () => (n = (n * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 9; i++) go(); return go; };

  // read the garden, remember the order the water takes when it is solved, then turn the pieces away
  function scrambled(L) {
    const b = read(L), chance = chanceOf(L.name); b.flowers = b.cells.filter((o) => o.kind === 'flower').length;
    b.solved = watered(b) === b.flowers; b.order = [...water(b).keys()].filter((o) => o.kind === 'pipe');
    for (let tries = 0; tries < 60; tries++) {
      const seen = new Set();
      for (const o of b.cells) {
        if (o.kind !== 'pipe' || o.bolted || seen.has(o)) continue;
        const by = chance() < (L.loose || 0.9) ? 1 + Math.floor(chance() * 3) : 0;
        for (const q of group(b, o)) { seen.add(q); q.rot = (q.right + (by && q.shape === "line" ? 1 : by)) % 4; }
      }
      // tied pieces must have turned by the same amount, lines too
      for (const o of b.cells) if (o.tie) { const g = group(b, o), lead = g.find((q) => q.shape !== 'line') || g[0], by = (lead.rot - lead.right + 4) % 4; for (const q of g) q.rot = (q.right + by) % 4; }
      if (watered(b) === 0 && b.order.some((o) => !same(o.shape, o.rot, o.right))) break;
    }
    return b;
  }
  // the first piece on the water's way that isn't as drawn in levels.js: for the ladybird and the bot
  const wrong = (b) => b.order.find((o) => !same(o.shape, o.rot, o.right)) || null;
  // the open ends the water drips from
  const leaks = (b, o) => ends(o).filter((d) => !joins(b, o, d));
  return { STEP, BASE, ends, water, watered, group, scrambled, wrong, leaks };
})();
