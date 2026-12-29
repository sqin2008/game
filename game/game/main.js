/* Firefly Wood: the example game. One scene, Play, runs whatever level levels.js draws. Lumi runs and jumps to the gate
 * and catches fireflies on the way. See README.md for G and for the rules that keep a run repeatable. */
const T = 48;                                        // one square of the map
const LEAF = 0.9;                                    // how fast the leaves float to and fro

class Play extends Phaser.Scene {
  init(data) { this.data0 = data; }

  create() {
    const L = LEVELS[G.level - 1], map = L.map, cols = map[0].length;
    paintArt(this);
    this.L = L; this.hearts = G.tune.hearts; this.caught = 0; this.over = null; this.hurtUntil = 0;
    this.groundAt = 0; this.jumpAsked = -9; this.lift = null; this.wasDown = true;

    const back = (key, by, y = 0) => this.add.tileSprite(0, y, 960, 528, key).setOrigin(0).setScrollFactor(0).setData('by', by);
    this.backs = [back('sky', 0), back('far', 0.2), back('near', 0.45)];

    // the ground, from the map's letters to tiles (art.js 'tiles')
    const at = (c, r) => (map[r] && map[r][c]) || '.';
    const solid = (c, r) => at(c, r) === '#';
    const data = map.map((row, r) => [...row].map((ch, c) => {
      if (ch === '=') return 6;
      if (ch !== '#') return -1;
      if (solid(c, r - 1)) return 5;
      return solid(c - 1, r) ? (solid(c + 1, r) ? 2 : 3) : (solid(c + 1, r) ? 1 : 4);
    }));
    const tiles = this.make.tilemap({ data, tileWidth: T, tileHeight: T });
    this.ground = tiles.createLayer(0, tiles.addTilesetImage('tiles', 'tiles', T, T), 0, 0);
    this.ground.setCollision([1, 2, 3, 4, 5]);
    this.ground.forEachTile((t) => { if (t.index === 6) t.setCollision(false, false, true, false); });   // a branch: only its top
    this.solid = solid; this.at = at; this.cols = cols;

    this.flies = this.physics.add.group({ allowGravity: false });
    this.beetles = this.physics.add.group();
    this.thorns = this.physics.add.staticGroup(); this.springs = this.physics.add.staticGroup();
    this.lifts = [];
    let start = [2, 2];
    map.forEach((row, r) => [...row].forEach((ch, c) => {
      const x = c * T + T / 2, y = r * T + T / 2, foot = (r + 1) * T;
      if (ch === 'P') start = [x, foot - 25];
      if (ch === '*') { const f = this.flies.create(x, y, 'firefly'); f.home = y; f.glow = this.add.image(x, y, 'glow').setScale(0.5).setBlendMode(Phaser.BlendModes.ADD); }
      if (ch === '^') { const t = this.thorns.create(x, foot - 15, 'thorns'); t.body.setSize(32, 20).setOffset(8, 10); }
      if (ch === 's') this.springs.create(x, foot - 17, 'spring').body.setSize(40, 16).setOffset(4, 4);
      if (ch === 'b') { const b = this.beetles.create(x, foot - 17, 'beetle'); b.dir = -1; b.body.setSize(38, 28).setOffset(4, 4); }
      if (ch === 'm') { const m = this.physics.add.image(x, y, 'leaf').setImmovable(true); m.body.setAllowGravity(false).setSize(108, 14).setOffset(2, 4); m.body.checkCollision.down = m.body.checkCollision.left = m.body.checkCollision.right = false; m.home = x; m.body.setFriction(1, 0); this.lifts.push(m); }
      if (ch === 'G') { this.gate = this.physics.add.staticImage(x, foot - 58, 'gate'); this.gate.body.setSize(30, 90).setOffset(27, 26); this.add.image(x, foot - 50, 'glow').setScale(1.5).setBlendMode(Phaser.BlendModes.ADD); }
    }));
    this.total = this.flies.getLength();

    this.glow = this.add.image(0, 0, 'glow').setScale(1.7).setBlendMode(Phaser.BlendModes.ADD);
    this.p = this.physics.add.sprite(start[0], start[1], 'lumi'); this.p.body.setSize(26, 38).setOffset(9, 10); this.p.setMaxVelocity(500, 780).setVisible(false);
    this.skin = this.add.image(start[0], start[1], 'lumi').setOrigin(0.5, 1);            // what is seen: it squashes and blinks, the body never changes size
    this.safe = [...start];
    this.sparks = this.add.particles(0, 0, 'spark', { speed: { min: 40, max: 170 }, lifespan: 480, scale: { start: 1, end: 0 }, gravityY: 260, emitting: false });

    this.physics.add.collider(this.p, this.ground); this.physics.add.collider(this.beetles, this.ground);
    this.physics.add.collider(this.p, this.lifts, (p, m) => { if (p.body.touching.down) this.lift = m; });
    this.physics.add.overlap(this.p, this.flies, (p, f) => this.catchFly(f));
    this.physics.add.overlap(this.p, this.thorns, () => this.hurt('thorns'));
    this.physics.add.overlap(this.p, this.springs, (p, s) => { if (p.body.velocity.y > 0) { p.setVelocityY(-900); p.setMaxVelocity(500, 900); this.squash(s, 1.15, 0.6); G.sfx('spring'); G.note('spring'); this.air = true; } });
    this.physics.add.overlap(this.p, this.beetles, (p, b) => this.meet(b));
    this.physics.add.overlap(this.p, this.gate, () => this.win());

    this.physics.world.setBounds(0, -400, cols * T, 1600, true, true, false, false); this.p.setCollideWorldBounds(true);
    this.cameras.main.setBounds(0, 0, cols * T, 528).startFollow(this.p, true, 0.12, 0.12, -90, 0);
    this.cameras.main.centerOn(start[0], 264);

    // what stays on the screen
    const txt = (x, y, s, size) => this.add.text(x, y, s, { fontFamily: 'system-ui, sans-serif', fontSize: size + 'px', fontStyle: '600', color: '#ffffff', stroke: '#0b1030', strokeThickness: 5 }).setScrollFactor(0).setDepth(20);
    this.hud = { hearts: [], flies: txt(916, 14, '', 20).setOrigin(1, 0) };
    for (let i = 0; i < this.hearts; i++) this.hud.hearts.push(this.add.image(28 + i * 32, 28, 'heart').setScrollFactor(0).setDepth(20));
    this.add.image(934, 27, 'firefly').setScrollFactor(0).setDepth(20);
    this.title = [txt(480, 130, L.name, 40).setOrigin(0.5), txt(480, 176, L.hint, 19).setOrigin(0.5)];
    this.tweens.add({ targets: this.title, alpha: 0, delay: 2600, duration: 700 });
    this.txt = txt; this.tell();
  }

  tell() {
    this.hud.hearts.forEach((h, i) => h.setAlpha(i < this.hearts ? 1 : 0.18));
    this.hud.flies.setText(`${this.caught} / ${this.total}`);
    G.status({ hearts: this.hearts, fireflies: `${this.caught}/${this.total}` });
  }
  squash(o, sx, sy) { this.tweens.killTweensOf(o); o.setScale(sx, sy); this.tweens.add({ targets: o, scaleX: 1, scaleY: 1, duration: 190, ease: 'Back.Out' }); }

  catchFly(f) {
    this.sparks.explode(8, f.x, f.y); f.glow.destroy(); f.destroy();
    this.caught++; G.sfx('catch'); G.note('firefly'); this.tell();
  }
  meet(b) {
    if (b.gone || this.over) return;
    if (this.p.body.velocity.y > 60 && this.p.body.bottom < b.body.center.y + 8) {
      b.gone = true; b.body.enable = false; this.tweens.add({ targets: b, scaleY: 0.15, y: b.y + 13, alpha: 0, duration: 260, onComplete: () => b.destroy() });
      this.p.setVelocityY(-430); this.air = true; this.sparks.explode(6, b.x, b.y); G.sfx('stomp'); G.note('beetle');
    } else this.hurt('beetle');
  }
  hurt(by) {
    if (this.over || (G.t < this.hurtUntil && by !== 'fall')) return;
    this.hearts--; this.hurtUntil = G.t + 1.4; G.sfx('hurt'); G.note('hurt', { by, x: Math.round(this.p.x / T) }); this.tell();
    this.cameras.main.shake(160, 0.007);
    if (this.hearts <= 0) return this.lose();
    if (by === 'fall') { this.p.body.reset(this.safe[0], this.safe[1]); this.lift = null; } else { this.p.setVelocityY(-420); this.air = true; }
  }
  lose() {
    this.over = 'lost'; G.sfx('lost'); G.note('lost');
    this.p.setVelocity(0, -420); this.p.body.checkCollision.none = true; this.p.setCollideWorldBounds(false); this.skin.setTexture('lumiblink');
    this.panel('Lumi went out', `The wood is patient. Press jump to try again.`);
  }
  win() {
    if (this.over || !this.p.body.blocked.down) return;
    this.over = 'won'; G.sfx('won'); G.note('won', { fireflies: this.caught, of: this.total, hearts: this.hearts });
    this.p.setVelocityX(0); this.skin.setAlpha(1); this.tweens.add({ targets: this.skin, x: this.gate.x, scale: 0.4, alpha: 0, duration: 700 });
    const key = 'level' + G.level, before = G.save.get(key, null), t = +G.t.toFixed(1);
    const best = { time: Math.min(t, before ? before.time : t), fireflies: Math.max(this.caught, before ? before.fireflies : 0) };
    G.save.set(key, best);
    const last = G.level >= LEVELS.length;
    this.panel(last ? 'The wood is bright again' : 'Level complete',
      `${this.caught} of ${this.total} fireflies in ${t} s   ·   best ${best.fireflies}, ${best.time} s\nPress jump ${last ? 'to play from the start' : 'for the next level'}.`);
  }
  panel(head, line) {
    this.panelAt = G.t;
    const g = this.add.graphics().setScrollFactor(0).setDepth(19); g.fillStyle(0x0b1030, 0.82).fillRoundedRect(200, 160, 560, 170, 16);
    const a = [g, this.txt(480, 208, head, 34).setOrigin(0.5), this.txt(480, 276, line, 18).setOrigin(0.5).setAlign('center').setLineSpacing(8)];
    for (const o of a) o.setAlpha(0); this.tweens.add({ targets: a, alpha: 1, duration: 250 });
  }

  update() {
    const p = this.p, b = p.body, t = G.t;
    for (const s of this.backs) s.tilePositionX = this.cameras.main.scrollX * s.getData('by');
    for (const f of this.flies.getChildren()) { f.y = f.home + Math.sin(t * 2.6 + f.x * 0.02) * 6; f.glow.setPosition(f.x, f.y).setAlpha(0.6 + 0.3 * Math.sin(t * 5 + f.x)); }
    for (const m of this.lifts) m.setVelocityX(Math.cos(t * LEAF) * LEAF * 2 * T);
    for (const e of this.beetles.getChildren()) {
      if (e.gone) continue;
      const c = Math.floor((e.x + e.dir * 24) / T), r = Math.floor((e.body.bottom - 4) / T);
      if (e.body.blocked.down && (this.at(c, r) !== '.' && this.at(c, r) !== '*' && this.at(c, r) !== 'b' || !this.solid(c, r + 1))) e.dir *= -1;   // a wall, thorns or an edge
      e.setVelocityX(e.dir * G.tune.beetles).setFlipX(e.dir < 0);
    }
    this.glow.setPosition(p.x, p.y).setAlpha(0.7 + 0.12 * Math.sin(t * 7));
    if (this.over) {
      this.glow.alpha *= this.skin.alpha;
      if (this.over === 'lost') this.skin.setPosition(p.x, p.y + 25);
      if (t - this.panelAt > 0.6 && G.pressed('jump')) { if (this.over === 'won') G.start(G.level >= LEVELS.length ? 1 : G.level + 1); else G.start(G.level); }
      return;
    }

    const down = b.velocity.y > -50 && (b.blocked.down || (b.touching.down && this.lift));   // the step after a jump still says blocked: that is not standing
    if (!down) this.lift = null;
    if (down) { this.groundAt = t; this.air = false; p.setMaxVelocity(500, 780); if (!this.wasDown) { this.squash(this.skin, 1.14, 0.86); G.sfx('land'); } }
    this.wasDown = !!down;
    // the last place with ground on both sides, to come back to after a fall
    const c = Math.floor(p.x / T), r = Math.floor((b.bottom + 4) / T);
    if (b.blocked.down && this.solid(c - 1, r) && this.solid(c, r) && this.solid(c + 1, r) && this.at(c, r - 1) !== '^') this.safe = [p.x, p.y];

    // running: quick to start and stop on the ground, softer in the air; a leaf carries whoever stands on it
    const dir = (G.held('right') ? 1 : 0) - (G.held('left') ? 1 : 0), carry = this.lift ? this.lift.body.velocity.x : 0;
    const want = dir * G.tune.speed + carry;
    p.setVelocityX(Phaser.Math.Linear(b.velocity.x, want, down ? 0.3 : 0.14));
    if (dir) this.skin.setFlipX(dir < 0);
    // jumping: forgiven a little early (before landing) and a little late (after the edge); let go early for a small hop
    if (G.pressed('jump')) this.jumpAsked = t;
    if (t - this.jumpAsked < 0.12 && t - this.groundAt < 0.1) { p.setVelocityY(-G.tune.jump); this.jumpAsked = this.groundAt = -9; this.lift = null; this.jumped = true; this.squash(this.skin, 0.86, 1.16); G.sfx('jump'); }
    if (this.jumped && !G.held('jump') && b.velocity.y < -200) p.setVelocityY(-200);
    if (b.velocity.y >= 0 || this.air) this.jumped = false;

    this.skin.setPosition(p.x, p.y + 25).setTexture(!down ? 'lumi2' : Math.abs(b.velocity.x - carry) > 30 && Math.floor(t * 11) % 2 ? 'lumi2' : t % 3.4 < 0.12 ? 'lumiblink' : 'lumi');
    this.skin.setAlpha(t < this.hurtUntil && Math.floor(t * 14) % 2 ? 0.35 : 1);
    if (p.y > 620) this.hurt('fall');
  }
}

/* The game's own player, for check and Watch it play: it runs right and jumps when something is in the way. */
function bot(s) {
  if (!s.p || !s.p.body) return {};
  if (s.over) return { jump: G.t - s.panelAt > 1.6 && Math.floor(G.t * 4) % 2 === 0 };
  const b = s.p.body, x = s.p.x, c = Math.floor(x / T), feet = Math.floor((b.bottom - 4) / T), down = b.velocity.y > -50 && (b.blocked.down || !!s.lift);
  const solidBelow = (cc) => { for (let r = feet + 1; r < 11; r++) if (s.solid(cc, r) || s.at(cc, r) === '=') return true; return false; };
  if (!down) {
    let land = c; while (land < s.cols && !solidBelow(land)) land++;
    const leaf = land * T - x > 130 && s.lifts.find((m) => Math.abs(m.x - x) < 130 && m.y > b.bottom - 6 && b.velocity.y > 0);   // coming down near one: over its middle
    return { right: !leaf || leaf.x > x + 12, left: !!leaf && leaf.x < x - 12, jump: b.velocity.y < 0 };
  }
  const edge = (c + 1) * T - x;                                        // to the end of this square
  if (!s.lift && !solidBelow(c)) return { left: true };                // half over an edge: back
  if (s.lift) {                                                        // on a leaf: off when the ground is near
    let land = c + 1; while (land < s.cols && !solidBelow(land)) land++;
    const go = land * T - x < 125; return { right: go, jump: go };
  }
  if (!solidBelow(c + 1)) {
    let w = 1; while (c + 1 + w < s.cols && !solidBelow(c + 1 + w)) w++;
    if (w > 3) {                                                       // too wide: wait for the leaf
      const m = s.lifts.find((l) => l.home > x && l.home - x < 420), then = m && m.home + Math.sin((G.t + 0.8) * LEAF) * 2 * T;   // where it is when we land
      const near = m && then - x > 90 && then - x < 215;
      if (near && edge < 44) return { right: true, jump: true };
      return { right: edge > 40 };                                     // stop short of the edge and wait
    }
    return { right: true, jump: edge < 20 };
  }
  const wall = s.solid(c + 1, feet) && edge < 38, thorn = s.at(c + 1, feet) === '^' && edge < 26;
  const beetle = s.beetles.getChildren().some((e) => !e.gone && e.x > x - 10 && e.x - x < 92 && Math.abs(e.body.bottom - b.bottom) < 30);
  return { right: true, jump: wall || thorn || beetle };
}

G.game({
  scenes: [Play],                                    // the first one is started for every level
  levels: LEVELS.map((l) => l.name),
  bot,
  state: (s) => ({ lumi: { x: +(s.p.x / T).toFixed(1), y: +(s.p.y / T).toFixed(1), on_ground: s.wasDown }, over: s.over, leaf: s.lifts.map((m) => +(m.x / T).toFixed(1)), gate_at: +(s.gate.x / T).toFixed(1) }),
});
