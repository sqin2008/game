/* Garden Pipes. One scene, Play, runs whatever garden levels.js draws; pipes.js knows where the water gets to.
 * Click a piece: it turns a quarter. When every flower has water the garden is done. Nothing is timed, nothing is lost. */
const PALE = '#fffbe8', DARK = '#123d20';

class Play extends Phaser.Scene {
  create() {
    paintArt(this);
    const L = LEVELS[G.level - 1], b = this.b = Pipes.scrambled(L);
    this.L = L; this.turns = 0; this.over = null; this.hot = null; this.pointed = null; this.ringAt = 0;
    const s = this.s = Math.floor(Math.min(124, 1080 / b.cols, 604 / b.rows));
    const x0 = this.x0 = Math.round(640 - (b.cols * s) / 2), y0 = this.y0 = Math.round(404 - (b.rows * s) / 2), k = this.k = s / 128;

    if (this.game.canvas.parentElement) this.game.canvas.parentElement.style.background = '#2c6b3a';   // beside the picture in a wide window: hedge, not black
    this.add.image(0, 0, 'lawn').setOrigin(0);
    const f = this.add.graphics(), w = b.cols * s, h = b.rows * s;                       // the raised bed
    f.fillStyle(0x24531f, 0.35).fillRoundedRect(x0 - 16, y0 - 10, w + 32, h + 34, 20);
    f.fillStyle(0x7a4a26).fillRoundedRect(x0 - 16, y0 - 16, w + 32, h + 34, 18).fillStyle(0xb67a45).fillRoundedRect(x0 - 16, y0 - 16, w + 32, h + 28, 18);
    f.fillStyle(0x7d5a3c).fillRoundedRect(x0 - 4, y0 - 4, w + 8, h + 8, 8);

    let kind = G.level - 1;
    for (const o of b.cells) {
      o.x = x0 + (o.c + 0.5) * s; o.y = y0 + (o.r + 0.5) * s; o.full = 0; o.size = 0; o.side = 0; o.stillAt = 0;
      const put = (key, depth = 1) => this.add.image(o.x, o.y, key).setScale(k).setDepth(depth);
      if (o.kind === 'earth') put('earth');
      if (o.kind === 'pond') put('pond');
      if (o.kind === 'tap') { put('slab'); o.pic = put('tap', 3).setAngle(o.dir * 90); o.full = o.size = 1; this.add.image(o.x - Pipes.STEP[o.dir][0] * 8 * k, o.y - Pipes.STEP[o.dir][1] * 8 * k, 'tapdrop').setScale(k).setDepth(3); }
      if (o.kind === 'flower') {
        o.look = kind++ % 5; put('dry'); o.wet = put('wet').setAlpha(0);
        o.bud = put('bud', 6).setScale(k * 0.95); o.bloom = put('bloom' + o.look, 6).setScale(0);
      }
      if (o.kind === 'pipe') {
        o.slab = [put(o.bolted ? 'slabbolt' : 'slab')]; if (o.tie) o.slab.push(put('tie' + o.tie));
        o.ang = o.rot * 90; o.pic = put('pipe_' + o.shape, 3).setAngle(o.ang);
      }
    }
    this.ring = this.add.image(0, 0, 'ring').setScale(k).setDepth(7).setAlpha(0); this.ring2 = [];
    this.wet = this.add.graphics().setDepth(4);
    this.drops = this.add.particles(0, 0, 'drop', { speed: { min: 12, max: 46 }, lifespan: 620, scale: { start: 0.95 * k + 0.2, end: 0 }, emitting: false }).setDepth(5);
    this.petals = [0, 1, 2, 3, 4].map((i) => this.add.particles(0, 0, 'petal' + i, { speed: { min: 40, max: 190 }, lifespan: { min: 700, max: 1500 }, rotate: { start: 0, end: 300 }, scale: { start: 1.3, end: 0.3 }, alpha: { start: 1, end: 0 }, gravityY: 60, emitting: false }).setDepth(9));
    this.flies = [0, 1, 2].map((i) => { const m = this.add.image(120 + i * 520, 180 + ((i * 230) % 430), 'fly' + i).setDepth(10); m.home = [m.x, m.y]; m.on = null; return m; });

    // what is written: on the two hedges
    const txt = (x, y, t, size, color = PALE) => this.add.text(x, y, t, { fontFamily: '"Trebuchet MS", system-ui, sans-serif', fontSize: size + 'px', fontStyle: 'bold', color, ...(color === PALE ? { stroke: DARK, strokeThickness: 5 } : {}) }).setDepth(20);
    txt(30, 35, `${G.level}. ${L.name}`, 30).setOrigin(0, 0.5);
    this.count = txt(1250, 35, '', 22).setOrigin(1, 0.5);
    for (let i = 0; i < LEVELS.length; i++) {                                             // a flower for every garden done so far
      const done = G.save.get('best' + (i + 1), 0), here = i + 1 === G.level;
      if (here) this.add.circle(640 + (i - 3.5) * 42, 35, 21, 0xfffbe8, 0.4).setDepth(19);
      const m = this.add.image(640 + (i - 3.5) * 42, 35, done ? 'bloom' + (i % 5) : 'bud').setScale(done ? 0.29 : 0.34).setDepth(20); if (here) this.mine = m;
    }
    this.hint = txt(640, 770, L.hint, 22).setOrigin(0.5);
    this.help = [this.add.image(96, 769, 'btn').setDepth(20), this.add.image(56, 768, 'ladybird').setScale(0.8).setDepth(21), txt(107, 767, 'Hint', 21, '#3a2a22').setOrigin(0.5)];
    this.bird = this.add.image(56, 768, 'ladybird').setDepth(12).setVisible(false);
    // what appears at the end. Every text is made here, none later: Phaser names a text's picture by chance, and chance starts again
    // after create, so a later text could get the name of one that is there already
    const last = G.level >= LEVELS.length;
    this.big = txt(640, 404, 'In full bloom!', 64).setOrigin(0.5).setScale(0.4).setDepth(30).setVisible(false);
    this.go = this.add.image(785, 769, 'btnnext').setDepth(20).setVisible(false);
    this.goText = txt(785, 767, last ? 'Back to the first ▸' : 'Next garden ▸', 23, '#4a2f05').setOrigin(0.5).setDepth(21).setVisible(false);
    this.time.addEvent({ delay: 340, loop: true, callback: () => this.drip() });
    this.time.addEvent({ delay: 9000, loop: true, callback: () => G.sfx(Math.random() < 0.5 ? 'bird' : 'bird2') });
    this.got = Pipes.water(b); this.tell();
  }

  tell() {
    const best = G.save.get('best' + G.level, 0);
    this.count.setText(`Turns ${this.turns}${best ? `   ·   Best ${best}` : ''}`);
    G.status({ turns: this.turns, flowers: `${Pipes.watered(this.b, this.got)}/${this.b.flowers}` });
  }
  at(x, y) { const c = Math.floor((x - this.x0) / this.s), r = Math.floor((y - this.y0) / this.s); return c < 0 || r < 0 || c >= this.b.cols || r >= this.b.rows ? null : this.b.cells[r * this.b.cols + c]; }

  // ---------------------------------------------------------------- a click
  turn(o, by) {
    if (o.bolted) {
      G.sfx('stuck'); G.note('bolted'); this.tweens.killTweensOf(o.pic); o.pic.setAngle(o.ang);
      this.tweens.add({ targets: o.pic, angle: { from: o.ang - 4, to: o.ang + 4 }, duration: 45, yoyo: true, repeat: 2, onComplete: () => o.pic.setAngle(o.ang) }); return;
    }
    this.turns++; const ms = G.tune.turn;
    for (const q of Pipes.group(this.b, o)) {
      q.rot = (q.rot + by + 4) % 4; q.goal = (q.goal ?? q.ang) + by * 90; q.stillAt = G.t + (ms / 1000) * 0.7;
      q.pic.setDepth(3.5); this.tweens.killTweensOf(q); this.tweens.add({ targets: q, ang: q.goal, duration: ms, ease: 'Back.Out', onComplete: () => q.pic.setDepth(3) });
      this.tweens.killTweensOf(q.slab); for (const m of q.slab) m.setScale(this.k * 0.9); this.tweens.add({ targets: q.slab, scale: this.k, duration: ms * 1.4, ease: 'Back.Out' });
    }
    G.sfx('tick'); G.sfx('pluck' + (o.c % 10)); G.note('turn', { col: o.c, row: o.r });
    if (this.pointed && Pipes.group(this.b, o).includes(this.pointed) && this.fine(this.pointed)) this.pointed = null;
    const before = this.got; this.got = Pipes.water(this.b);
    if ([...this.got.keys()].some((q) => !before.has(q))) G.sfx('flow');
    this.tell();
    if (Pipes.watered(this.b, this.got) === this.b.flowers) { this.over = 'filling'; this.pointed = null; }   // solved: the water still has to get there
  }
  fine(o) { const n = o.shape === 'line' ? 2 : 4; return (o.rot - o.right + 4) % n === 0; }
  showHint() {
    const o = Pipes.wrong(this.b); if (!o) return;
    if (!this.bird.visible) this.bird.setPosition(56, 768).setVisible(true);
    this.pointed = o; G.sfx('hint'); G.note('hint', { col: o.c, row: o.r });
  }

  // ---------------------------------------------------------------- water: it runs from piece to piece, and drains away at once
  flow(dt) {
    const g = this.wet; g.clear(); let full = 0; const wide = [], thin = [];
    for (const o of this.b.cells) {
      if (o.kind === 'tap') { wide.push([o, 1]); continue; }
      if (o.kind !== 'pipe' && o.kind !== 'flower') continue;
      const w = this.got.get(o);
      if (w) {
        o.size = Math.min(1, o.size + dt * 7);
        if (o.full === 0) { o.side = o.kind === 'pipe' ? (w.side - o.rot + 4) % 4 : w.side; if (w.from.full >= 1 && G.t >= o.stillAt && G.t >= w.from.stillAt) o.full = 0.001; }
        if (o.full > 0) o.full = Math.min(1, o.full + dt * G.tune.flow * (o.kind === 'flower' ? 0.45 : 1));
      } else if (o.full > 0) { o.size -= dt * 5; if (o.size <= 0) o.size = o.full = 0; }
      if (o.kind === 'flower') { o.wet.setAlpha(o.full * o.size); this.open(o, o.full >= 1 && !!w); if (o.full >= 1) full++; } else if (o.full > 0) wide.push([o, o.size]);
    }
    for (const [o, z] of wide) this.stream(o, 27 * z, 0x1f86d1);
    for (const [o, z] of wide) this.stream(o, 17 * z, 0x55bdf7);
    const u = (G.t * 1.5) % 1;                                                             // glints that travel with the water
    for (const [o] of wide) if (o.full >= 1 && o.size >= 1) for (const v of [u, (u + 0.5) % 1]) this.glint(o, v);
    if (this.over === 'filling' && full === this.b.flowers) this.win();
  }
  // the water in one piece, as far as it has got: in from one end, then out to the others
  stream(o, width, color) {
    const g = this.wet, k = this.k, H = this.s / 2, R = Math.PI / 2; width *= k;
    if (width < 1) return;
    g.lineStyle(width, color); g.fillStyle(color);
    if (o.kind === 'tap') { const a = o.dir * R; g.lineBetween(o.x + Math.cos(a) * H * 0.72, o.y + Math.sin(a) * H * 0.72, o.x + Math.cos(a) * H, o.y + Math.sin(a) * H); return; }
    const A = (o.ang * Math.PI) / 180;
    if (o.shape === 'bend') {
      const cx = o.x + (Math.cos(A) - Math.sin(A)) * H, cy = o.y + (Math.sin(A) + Math.cos(A)) * H, a = o.side === 1 ? Math.PI : 1.5 * Math.PI - o.full * R;
      g.beginPath(); g.arc(cx, cy, H, A + a, A + a + o.full * R); g.strokePath(); return;
    }
    const ray = (d, from, to) => { const a = A + d * R, c = Math.cos(a), s = Math.sin(a); g.lineBetween(o.x + c * from, o.y + s * from, o.x + c * to, o.y + s * to); };
    ray(o.side, H, H * (1 - Math.min(1, o.full * 2)));
    if (o.full > 0.5) { if (o.shape === 'tee') g.fillCircle(o.x, o.y, width / 2); for (const d of Pipes.BASE[o.shape]) if (d !== o.side) ray(d, 0, H * (o.full * 2 - 1)); }
  }
  glint(o, v) {
    const g = this.wet, H = this.s / 2, R = Math.PI / 2, r = 3.4 * this.k; g.fillStyle(0xe2f6ff, 0.9);
    if (o.kind === 'tap') return;
    const A = (o.ang * Math.PI) / 180;
    if (o.shape === 'bend') { const a = A + (o.side === 1 ? Math.PI + v * R : 1.5 * Math.PI - v * R); g.fillCircle(o.x + (Math.cos(A) - Math.sin(A)) * H + Math.cos(a) * H, o.y + (Math.sin(A) + Math.cos(A)) * H + Math.sin(a) * H, r); return; }
    const spot = (d, q) => g.fillCircle(o.x + Math.cos(A + d * R) * q, o.y + Math.sin(A + d * R) * q, r);
    if (v < 0.5) spot(o.side, H * (1 - v * 2)); else for (const d of Pipes.BASE[o.shape]) if (d !== o.side) spot(d, H * (v * 2 - 1));
  }
  drip() {
    if (this.over === 'won') return;
    for (const o of this.b.cells) if (o.full >= 1 && o.size >= 1 && this.got.has(o) && G.t >= o.stillAt + 0.1) for (const d of Pipes.leaks(this.b, o)) this.drops.emitParticleAt(o.x + Pipes.STEP[d][0] * this.s * 0.5, o.y + Pipes.STEP[d][1] * this.s * 0.5, 2);
  }
  open(o, yes) {
    if (!!o.isOpen === yes) return;
    o.isOpen = yes; this.tweens.killTweensOf([o.bud, o.bloom]);
    this.tweens.add({ targets: o.bud, scale: yes ? 0 : this.k * 0.95, duration: 220 });
    this.tweens.add({ targets: o.bloom, scale: yes ? this.k : 0, angle: { from: yes ? -70 : 0, to: yes ? 0 : -40 }, duration: yes ? 620 : 260, ease: yes ? 'Back.Out' : 'Quad.In' });
    if (!yes) { for (const m of this.flies) if (m.on === o) m.on = null; return; }
    const n = this.b.cells.filter((q) => q.isOpen).length; G.sfx('bloom' + Math.min(7, n - 1)); G.note('bloom');
    this.petals[o.look].explode(10, o.x, o.y); const m = this.flies.find((q) => !q.on); if (m) m.on = o;
  }

  // ---------------------------------------------------------------- done
  win() {
    const key = 'best' + G.level, before = G.save.get(key, 0), best = before ? Math.min(before, this.turns) : this.turns;
    this.over = 'won'; this.wonAt = G.t; G.save.set(key, best); if (G.level >= LEVELS.length && LEVELS.every((l, i) => G.save.get('best' + (i + 1), 0))) this.big.setText('Every garden is in bloom!'); G.sfx('won'); G.note('won', { turns: this.turns, best });
    for (const o of this.b.cells) if (o.kind === 'flower') this.time.delayedCall(250 + 60 * o.c, () => { this.petals[o.look].explode(16, o.x, o.y); this.tweens.add({ targets: o.bloom, scale: this.k * 1.16, duration: 200, yoyo: true, repeat: 1 }); });
    this.mine.setTexture('bloom' + ((G.level - 1) % 5)).setScale(0); this.tweens.add({ targets: this.mine, scale: 0.29, duration: 600, ease: 'Back.Out' });
    const big = this.big.setVisible(true);
    this.tweens.add({ targets: big, scale: 1, duration: 420, ease: 'Back.Out' }); this.tweens.add({ targets: big, alpha: 0, y: 380, delay: 1500, duration: 600 });
    for (const m of this.help) m.setVisible(false); this.bird.setVisible(false); this.tell();
    const s = this.turns === 1 ? 'turn' : 'turns', line = before && this.turns < before ? `${this.turns} ${s}: your best yet` : `Watered in ${this.turns} ${s}`;
    this.hint.setText(line).setOrigin(1, 0.5).setX(620);
    for (const m of [this.go, this.goText]) { m.setVisible(true).setAlpha(0); this.tweens.add({ targets: m, alpha: 1, delay: 500, duration: 300 }); }
  }

  update() {
    const P = G.pointer, t = G.t, dt = 1 / 60;
    if (this.over === 'won') {
      const over = this.go.getBounds().contains(P.x, P.y); this.go.setScale(over ? 1.05 : 1);
      if (t - this.wonAt > 0.6 && (G.pressed('next') || G.tapped(this.go))) return G.start(G.level >= LEVELS.length ? 1 : G.level + 1);
      this.game.canvas.style.cursor = over ? 'pointer' : '';
    } else {
      const o = this.over ? null : this.at(P.x, P.y), pipe = o && o.kind === 'pipe' ? o : null, onHelp = this.help[0].getBounds().contains(P.x, P.y);
      this.hot = pipe && !pipe.bolted ? pipe : null; this.game.canvas.style.cursor = this.hot || onHelp ? 'pointer' : ''; this.help[0].setScale(onHelp ? 1.05 : 1);
      if (P.tapped && pipe) this.turn(pipe, G.held('back') ? -1 : 1); else if (!this.over && G.tapped(this.help[0])) this.showHint();
    }
    this.flow(dt);
    for (const o of this.b.cells) if (o.kind === 'pipe' && !o.bolted) o.pic.setAngle(o.ang);
    // the frame around the piece under the mouse, and around those tied to it; in the first garden it shows where to click
    const teach = G.level === 1 && !this.turns && !this.hot && t > 0.8 ? Pipes.wrong(this.b) : null, show = this.hot ? Pipes.group(this.b, this.hot) : teach ? [teach] : [];
    while (this.ring2.length < show.length) this.ring2.push(this.add.image(0, 0, 'ring').setDepth(7));
    this.ring2.forEach((m, i) => { const o = show[i]; m.setVisible(!!o); if (o) m.setPosition(o.x, o.y - 1).setScale(this.k * (teach ? 1.03 + 0.05 * Math.sin(t * 6) : 1)); });
    // the ladybird walks to the piece it means and waits there
    if (this.bird.visible && !this.over) {
      const [x, y] = this.pointed ? [this.pointed.x + this.s * 0.3, this.pointed.y - this.s * 0.3] : [56, 768], dx = x - this.bird.x, dy = y - this.bird.y, far = Math.hypot(dx, dy);
      if (far > 3) this.bird.setPosition(this.bird.x + dx * 0.1, this.bird.y + dy * 0.1).setAngle((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 12 * Math.sin(t * 30)); else { this.bird.setAngle(10 * Math.sin(t * 7)); if (!this.pointed) this.bird.setVisible(false); }
    }
    // butterflies: to and fro over the lawn, and down to a flower that has opened
    this.flies.forEach((m, i) => {
      const x = m.on ? m.on.x + 8 : m.home[0] + Math.sin(t * 0.23 + i * 2) * 110, y = m.on ? m.on.y - 10 : m.home[1] + Math.sin(t * 0.37 + i) * 90 + Math.sin(t * 2.1 + i) * 12;
      const far = Math.hypot(x - m.x, y - m.y), v = Math.min(far, 2.6); if (far > 0.5) m.setPosition(m.x + ((x - m.x) / far) * v, m.y + ((y - m.y) / far) * v);
      m.setScale(Math.max(0.15, Math.abs(Math.sin(t * (m.on && far < 3 ? 2 : 11) + i))), 1).setAngle(i * 12 - 12);
    });
  }
}

/* The game's own player, for check and Watch it play: it clicks the first piece on the water's way that points wrong. */
function bot(s) {
  if (!s.b || !s.got || G.t < 0.8) return {};
  const beat = Math.round(G.t * 60) % 20;                                                 // a click is down for 3 steps, then up
  if (s.over === 'won') return G.t - s.wonAt > 2.5 && beat < 3 ? { tap: [s.go.x, s.go.y] } : {};
  if (s.over) return {};
  if (beat === 0) s.aim = Pipes.wrong(s.b);
  return s.aim && beat < 3 ? { tap: [s.aim.x, s.aim.y] } : {};
}

G.game({
  scenes: [Play],
  levels: LEVELS.map((l) => l.name),
  bot,
  state: (s) => {
    const w = Pipes.wrong(s.b), spot = (o) => o && { col: o.c, row: o.r, tap: [Math.round(o.x), Math.round(o.y)] }, CH = { line: '─│─│', bend: '┌┐┘└', tee: '┬┤┴├' };
    return {
      garden: Array.from({ length: s.b.rows }, (_, r) => s.b.cells.slice(r * s.b.cols, (r + 1) * s.b.cols).map((o) => (o.kind === 'pipe' ? CH[o.shape][o.rot] : { tap: '>v<^'[o.dir], flower: 'f', pond: 'o', earth: '.' }[o.kind])).join('')),
      first_square: [Math.round(s.b.cells[0].x), Math.round(s.b.cells[0].y)], square: s.s, next_wrong: spot(w), ladybird_at: spot(s.pointed), over: s.over, drawn_solved: s.b.solved,
    };
  },
});
