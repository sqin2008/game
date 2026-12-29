/* Game (Studio's template): the engine room around the game in game/. The AI writes game/; this file stays as it is.
 *
 * It starts Phaser 4 (lib/phaser.min.js), keeps the time, reads the keys, and gives the game one object, G (described in
 * game/README.md). Time goes in steps of 1/60 s and never by the clock, chance comes from a seed, and every input is
 * recorded: the same level with the same inputs always goes the same way. That is what lets the AI play a level in a
 * hidden copy, and see the very moment the person is at.
 *
 * ?look=frame&job=…   one moment of a run, only the picture      ?look=sheet&job=…  several moments
 * ?look=now           the moment the person's window was at when the AI asked
 * ?look=run&job=…     a run without a picture, in a hidden frame; the answer goes to the page that opened it
 * job (JSON): {level, times: [s], seconds, bot: true, inputs: [{hold, from, to} | {tap: [x, y], at}], tune, data}
 */
(function () {
  "use strict";
  const q = new URLSearchParams(location.search), LOOK = q.get("look") || "";
  const $ = (id) => document.getElementById(id);
  const HZ = 60, STEP = 1000 / HZ;
  const problems = [];
  // where in the game's own files an error came from
  const from = (e) => { const l = String((e && e.stack) || "").split("\n").map((x) => x.match(/(game\/[\w./-]+\.js):(\d+)/)).find(Boolean); return l ? ` at ${l[1]}:${l[2]}` : ""; };
  const problem = (where, e) => {
    const s = `${where}${run && G.levels.length > 1 ? ` (level ${run.level}, ${G.t.toFixed(1)} s)` : ""}: ${(e && e.message) || e}${from(e)}`;
    if (!problems.includes(s) && problems.length < 20) { problems.push(s); if (window.forge && forge.log) forge.log("game: " + s); }
    paused = true; ui();
  };
  const kv = {
    get(k, d) { try { const v = forge.kv.getJSON(k, d); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { if (!LOOK) try { forge.kv.setJSON(k, v); } catch (e) { /* not in Studio */ } },
  };
  const readText = (path) => {
    if (window.forge && forge.files && forge.files.read) return forge.files.read(path);
    const x = new XMLHttpRequest(); x.open("GET", path, false); x.send(); return x.responseText;
  };

  let cfg = {}, phaser = null, def = null;
  let paused = false, ready = false;
  let source = "live";                       // live (keys, pad, touch) | bot | script | replay
  let f = 0, ran = 0, pending = null, run = null;   // frames since the level started, and since the run did; the start to do; what was started, with its inputs
  let script = [], tape = null, over = null, overTap = null; // inputs of a script; of a replay; actions held by the AI's step
  let events = [], log = [], status = {};    // of this level; of the whole run; what the game shows
  let now = { held: {}, x: 0, y: 0, down: false }, was = now;
  let chance = Math.random;
  const tune = {};

  // ---------------------------------------------------------------- G: what the game uses
  const G = window.G = {
    cfg, tune, sounds: {},
    get level() { return run ? run.level : 1; },
    get t() { return f / HZ; },
    get levels() { return (def && def.levels) || ["Game"]; },
    get playing() { return source === "bot" ? "bot" : "person"; },
    game(d) { def = d; },
    held: (a) => !!now.held[a],
    pressed: (a) => !!now.held[a] && !was.held[a],
    released: (a) => !now.held[a] && !!was.held[a],
    pointer: { get x() { return now.x; }, get y() { return now.y; }, get down() { return now.down; }, get tapped() { return now.down && !was.down; } },
    cursor(name) { if (!LOOK && phaser.canvas.style.cursor !== name) phaser.canvas.style.cursor = name; },
    tapped(o) { return G.pointer.tapped && !!o && o.getBounds().contains(now.x, now.y); },
    start(level, data) { pending = { level: Math.min(Math.max(1, Math.round(+level) || 1), G.levels.length), data: data || {} }; },
    note(what, info) { const e = { t: +G.t.toFixed(2), what, ...(info || {}) }; events.push(e); log.push({ level: G.level, ...e }); if (events.length > 200) events.shift(); if (log.length > 200) log.shift(); },
    status(o) { Object.assign(status, o); },
    sfx(name) { play(name); },
    paint(scene, key, w, h, draw) {
      if (scene.textures.exists(key)) return key;
      const t = scene.textures.createCanvas(key, w, h); draw(t.getContext(), w, h); t.refresh(); return key;
    },
    save: {
      get(k, d) { return k in kept ? kept[k] : d; },
      set(k, v) { kept[k] = v; kv.set("game:save", kept); },
    },
  };
  let kept = {};

  // ---------------------------------------------------------------- sound: made from a few numbers, no files
  let ac = null, muted = false;
  function play(name) {
    if (LOOK || muted || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;   // the browser wants a key or a click first
    const s = G.sounds[name];
    if (!s) { problem("sound", `no sound "${name}" in game/sounds.js`); return; }
    try {
      ac = ac || new AudioContext();
      if (ac.state !== "running") { ac.resume(); return; }
      let at = ac.currentTime;
      for (const n of s.notes || [[s.from || 440, s.ms || 120, s.to]]) {
        const [hz, ms, to] = n, d = ms / 1000, vol = ac.createGain();
        vol.gain.setValueAtTime(s.vol || 0.15, at); vol.gain.exponentialRampToValueAtTime(0.0008, at + d);
        vol.connect(ac.destination);
        let src;
        if (s.type === "noise") {
          const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * d), ac.sampleRate), x = b.getChannelData(0);
          for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
          src = ac.createBufferSource(); src.buffer = b;
          const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = hz; src.connect(lp); lp.connect(vol);
        } else {
          src = ac.createOscillator(); src.type = s.type || "sine"; src.frequency.setValueAtTime(hz, at);
          if (to) src.frequency.exponentialRampToValueAtTime(to, at + d);
          src.connect(vol);
        }
        src.start(at); src.stop(at + d); at += d * (s.overlap ? 1 - s.overlap : 1);
      }
    } catch (e) { /* no sound here: the game goes on */ }
  }

  // ---------------------------------------------------------------- inputs
  const keys = new Set(), touch = new Set(), mouse = { x: 0, y: 0, down: false };
  const hits = new Set(); let click = null;   // pressed since the last step: a press shorter than a step still counts
  const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, back: 8, start: 9, up: 12, down: 13, left: 14, right: 15 };
  function padHeld() {
    const out = new Set();
    for (const p of (navigator.getGamepads && navigator.getGamepads()) || []) {
      if (!p) continue;
      for (const k in PAD) if (p.buttons[PAD[k]] && p.buttons[PAD[k]].pressed) out.add("pad:" + k);
      if (p.axes[0] < -0.4) out.add("pad:left"); if (p.axes[0] > 0.4) out.add("pad:right");
      if (p.axes[1] < -0.5) out.add("pad:up"); if (p.axes[1] > 0.5) out.add("pad:down");
    }
    return out;
  }
  const only = (o) => { const r = {}; for (const a in cfg.input || {}) if (o && o[a]) r[a] = true; return r; };
  function readInput() {
    if (over) { const p = overTap; overTap = null; return { held: over, x: p ? p[0] : now.x, y: p ? p[1] : now.y, down: !!p }; }
    if (source === "replay") {
      while (tape.i < tape.inputs.length && tape.inputs[tape.i][0] <= f) { const [, h, x, y, d] = tape.inputs[tape.i++]; tape.cur = { held: only(Object.fromEntries(h.map((a) => [a, 1]))), x, y, down: !!d }; }
      return tape.cur;
    }
    if (source === "bot") {
      const r = (def.bot && activeScene() && def.bot(activeScene())) || {};
      return { held: only(r), x: r.tap ? r.tap[0] : now.x, y: r.tap ? r.tap[1] : now.y, down: !!r.tap };
    }
    if (source === "script") {
      const r = { held: {}, x: now.x, y: now.y, down: false }, t = ran / HZ;
      for (const i of script) {
        if (i.hold && t >= (i.from || 0) && t < (i.to ?? Infinity)) for (const a of [].concat(i.hold)) r.held[a] = true;
        if (i.tap && t >= i.at && t < i.at + 0.1) { [r.x, r.y] = i.tap; r.down = true; }
      }
      r.held = only(r.held); return r;
    }
    const pad = padHeld(), held = {};
    for (const a in cfg.input || {}) if (touch.has(a) || hits.has(a) || cfg.input[a].some((k) => keys.has(k) || hits.has(k) || pad.has(k))) held[a] = true;
    const at = click || mouse, down = mouse.down || !!click; hits.clear(); click = null;
    return { held, x: Math.round(at.x), y: Math.round(at.y), down };
  }

  // ---------------------------------------------------------------- time
  const activeScene = () => phaser.scene.getScenes(true)[0] || null;
  const loading = () => phaser.scene.scenes.some((s) => s.sys.settings.status >= 1 && s.sys.settings.status <= 4);
  function seeded(n) { return () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // looked up at each call: begin() seeds a level in the middle of a step, and its create() must already have that seed
  function withChance(fn) { const own = Math.random; Math.random = () => chance(); try { return fn(); } finally { Math.random = own; } }
  function begin() {
    const p = pending; pending = null;
    run = { level: p.level, data: p.data, seed: p.seed ?? cfg.seed ?? 7, tune: { ...tune }, save: JSON.parse(JSON.stringify(kept)), inputs: [] };
    chance = seeded(run.seed); Phaser.Math.RND.sow([String(run.seed)]);
    f = 0; events = []; status = {}; now = was = { held: {}, x: 0, y: 0, down: false };
    phaser.loop.time = phaser.loop.now = 0;
    for (const s of phaser.scene.getScenes(false)) if (s.sys.isActive() || s.sys.isPaused() || s.sys.isSleeping()) phaser.scene.stop(s.sys.settings.key);
    phaser.scene.start(def.first || def.scenes[0].name, { ...p.data, level: p.level });
    ui();
  }
  // one step of 1/60 s; false while a scene is loading its files (that time doesn't count)
  function step() {
    return withChance(() => {
      if (pending) begin();
      if (loading()) { phaser.scene.update(phaser.loop.time, 0); return false; }
      was = now; now = readInput();
      const h = Object.keys(now.held).sort(), last = run.inputs[run.inputs.length - 1];
      const sig = JSON.stringify([h, now.x, now.y, now.down]);
      if (!last || last.sig !== sig) { const e = [f, h, now.x, now.y, now.down ? 1 : 0]; e.sig = sig; run.inputs.push(e); }
      f++; ran++;
      const t = f * STEP, L = phaser.loop; L.time = L.now = t; L.delta = L.rawDelta = STEP; L.frame++;
      const E = Phaser.Core.Events;
      phaser.events.emit(E.PRE_STEP, t, STEP); phaser.events.emit(E.STEP, t, STEP);
      phaser.scene.update(t, STEP);
      for (const s of phaser.scene.getScenes(true)) for (const c of s.cameras.cameras) follow.call(c);   // the camera moves with the steps, not with the pictures
      phaser.events.emit(E.POST_STEP, t, STEP);
      return true;
    });
  }
  function render() {
    const r = phaser.renderer, E = Phaser.Core.Events, t = phaser.loop.time;
    r.preRender(); phaser.events.emit(E.PRE_RENDER, r, t, STEP);
    phaser.scene.render(r);
    r.postRender(); phaser.events.emit(E.POST_RENDER, r, t, STEP);
  }
  // Phaser moves tweens by the wall clock, and a camera that follows something once a drawn picture: both by the step instead
  let follow = () => {};
  function ownTime() {
    Phaser.Tweens.TweenManager.prototype.getDelta = () => (loading() ? 0 : STEP);
    const C = Phaser.Cameras.Scene2D.Camera.prototype, own = C.preRender;
    follow = own;
    C.preRender = function () { const x = this.lerp.x, y = this.lerp.y; this.lerp.set(0, 0); try { return own.call(this); } finally { this.lerp.set(x, y); } };
  }
  const breathe = () => new Promise((ok) => setTimeout(ok, 0));
  // forward to a time in seconds of the run (a level that starts again or goes on to the next restarts G.t, not this),
  // as fast as it goes; stops early when until() says so
  async function forward(to, until) {
    const end = Math.round(to * HZ); let n = 0;
    while (ran < end) {
      if (!step()) { await breathe(); continue; }
      if (until && until()) return;
      if (++n % 600 === 0) await breathe();
    }
  }

  // ---------------------------------------------------------------- starting
  function loadScript(src) {
    return new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error("can't be loaded")); document.head.appendChild(s); });
  }
  async function boot(parent) {
    window.addEventListener("error", (e) => problem((e.filename || "").split("/").slice(-2).join("/") + (e.lineno ? ":" + e.lineno : ""), e.message));
    window.addEventListener("unhandledrejection", (e) => problem("game", e.reason));
    try { Object.assign(cfg, JSON.parse(readText("game/game.json"))); } catch (e) { problem("game/game.json", e); }
    kept = kv.get("game:save", {});
    const mine = kv.get("game:tune", {});
    for (const c of cfg.tune || []) tune[c.id] = typeof mine[c.id] === "number" ? mine[c.id] : c.value;
    for (const src of cfg.files || ["game/main.js"]) try { await loadScript(src); } catch (e) { problem(src, e); }
    if (!def || !def.scenes || !def.scenes.length) { problem("game/main.js", "it never called G.game({scenes: [...]})"); return false; }
    ownTime();
    await new Promise((ok) => {
      phaser = new Phaser.Game({
        type: Phaser.AUTO, width: cfg.width || 960, height: cfg.height || 540, parent, backgroundColor: cfg.background || "#000",
        pixelArt: !!cfg.pixel_art, banner: false, autoFocus: false, disableContextMenu: true, audio: LOOK ? { noAudio: true } : {},
        input: { keyboard: false, gamepad: false },
        scale: { mode: LOOK ? Phaser.Scale.NONE : Phaser.Scale.FIT, autoCenter: LOOK ? 0 : Phaser.Scale.CENTER_BOTH },
        physics: { default: "arcade", arcade: { gravity: { y: 0 }, ...(cfg.physics || {}) } }, scene: [],
        callbacks: { postBoot(g) { for (const k of ["start", "resume", "wake", "step"]) g.loop[k] = () => {}; setTimeout(ok, 0); } },   // the time is kept here
      });
    });
    for (const S of def.scenes) {
      // a scene that loads files is created from the loader's own callback, outside a step: the seed there too
      const own = S.prototype.create;
      if (own) S.prototype.create = function (...a) { try { return withChance(() => own.apply(this, a)); } catch (e) { problem(S.name + ".create", e); } };
      phaser.scene.add(S.name, S, false);
    }
    ready = true; return true;
  }

  // ---------------------------------------------------------------- hidden runs and pictures
  function setUp(job) {
    kept = {}; Object.assign(tune, Object.fromEntries((cfg.tune || []).map((c) => [c.id, c.value])), job.tune || kv.get("game:tune", {}));
    ran = 0; source = job.bot ? "bot" : "script"; script = job.inputs || [];
    if (job.bot && !def.bot) throw new Error("the game has no bot (G.game({bot}) in game/main.js)");
    G.start(job.level || 1, job.data); if (job.seed != null) pending.seed = job.seed;
  }
  const gameState = () => {
    let own = {}; try { own = (def && def.state && phaser && activeScene() && !loading() && def.state(activeScene())) || {}; } catch (e) { own = { error: "state: " + e.message }; }
    return { level: G.level, level_name: G.levels[G.level - 1], t: +G.t.toFixed(2), ...status, ...own };
  };
  async function runJob(job) {
    if (job.check) {
      const out = [];
      for (let l = 1; l <= G.levels.length; l++) {
        setUp({ level: l, bot: !!def.bot, tune: job.tune });
        const end = def.bot ? cfg.check_seconds || 120 : 10;
        try { await forward(end, () => problems.length || events.some((e) => e.what === "won" || e.what === "lost")); } catch (e) { problem("game", e); }
        const won = events.find((e) => e.what === "won"), count = {};
        for (const e of events) count[e.what] = (count[e.what] || 0) + 1;
        out.push({ level: l, name: G.levels[l - 1], ...(def.bot ? { bot_won: !!won, seconds: +(ran / HZ).toFixed(1) } : { ran_seconds: end }), events: count, ...(def.bot && !won ? { stuck_at: gameState() } : {}) });
        if (problems.length) break;
      }
      return { problems, levels: out, ...(def.bot ? {} : { hint: "no bot: levels were only run without input. Give G.game a bot to have them played." }) };
    }
    setUp(job);
    const end = Math.min(600, job.seconds || 10), every = Math.max(0.1, job.every || end / 8), seen = [];
    await forward(0.02);
    for (let t = every; t <= end + 1e-6 && !problems.length; t += every) { await forward(t); seen.push(gameState()); if (seen.length >= 60) break; }
    return { problems, states: seen, events: log.slice(-100) };
  }
  function pin(w, h) { for (const el of [document.documentElement, document.body]) el.style.cssText += `;width:${w}px;height:${h}px;margin:0;overflow:hidden`; }
  async function lookPage() {
    document.body.classList.add("look");
    const box = $("hidden"), tell = (r) => parent !== window && parent.postMessage({ game_run: q.get("id"), result: r }, location.origin);
    if (!(await boot(box))) { tell({ problems }); return picture([], "The game doesn't start"); }
    const job = JSON.parse(q.get("job") || "{}");
    try {
      if (LOOK === "run") return tell(await runJob(job));
      const shots = [], W = phaser.config.width, H = phaser.config.height;
      const shoot = (label) => { withChance(render); const c = document.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d").drawImage(phaser.canvas, 0, 0, W, H); shots.push([label, c]); };
      if (LOOK === "now") {
        const r = kv.get("game:replay", null); if (!r) throw new Error("nothing was recorded");
        kept = r.save || {}; Object.assign(tune, r.tune); source = "replay"; tape = { inputs: r.inputs, i: 0, cur: { held: {}, x: 0, y: 0, down: false } };
        pending = { level: r.level, data: r.data, seed: r.seed };
        await forward(Math.max(1, r.frames) / HZ); shoot("");
        document.body.dataset.state = JSON.stringify(gameState());
      } else {
        setUp(job);
        for (const t of (job.times || [1]).slice().sort((a, b) => a - b)) { await forward(Math.max(1 / HZ, t), () => problems.length); shoot(`${t} s · level ${G.level}`); if (problems.length) break; }
      }
      picture(shots, problems[0]);
    } catch (e) { problem("look", e); tell({ problems }); picture([], problems[0]); }
  }
  function picture(shots, wrong) {
    const W = +q.get("w") || 1280, one = shots.length === 1, cols = one ? 1 : Math.min(3, Math.max(1, shots.length));
    const cw = Math.floor(W / cols), ratio = (cfg.height || 540) / (cfg.width || 960), ch = Math.round(cw * ratio), lab = one ? 0 : 22;
    const H = Math.max(1, Math.ceil(shots.length / cols)) * (ch + lab), c = document.createElement("canvas"), x = c.getContext("2d");
    pin(W, H); c.width = W; c.height = H; x.fillStyle = "#111"; x.fillRect(0, 0, W, H); x.textBaseline = "middle";
    shots.forEach(([label, img], i) => {
      const px = (i % cols) * cw, py = Math.floor(i / cols) * (ch + lab);
      x.drawImage(img, px, py + lab, cw - (one ? 0 : 2), ch); x.fillStyle = "#ddd"; x.font = "600 14px system-ui, sans-serif"; if (lab) x.fillText(label, px + 6, py + lab / 2);
    });
    if (wrong) { x.fillStyle = "#7a1420"; x.fillRect(0, 0, W, 30); x.fillStyle = "#fff"; x.font = "600 15px system-ui, sans-serif"; x.fillText("⚠ " + wrong, 8, 15); }
    document.body.appendChild(c); document.body.dataset.ready = "1";
  }
  // a run in a hidden copy of this page: the person's own game isn't touched
  function hiddenRun(job, seconds = 100) {
    return new Promise((ok, no) => {
      const id = String(Date.now()) + Math.random().toString(36).slice(2), fr = document.createElement("iframe");
      const done = (fn, v) => { clearTimeout(timer); removeEventListener("message", on); fr.remove(); fn(v); };
      const on = (e) => { if (e.source === fr.contentWindow && e.data && e.data.game_run === id) done(ok, e.data.result); };
      const timer = setTimeout(() => done(no, new Error(`the run took longer than ${seconds} s`)), seconds * 1000);
      addEventListener("message", on); fr.className = "hiddenrun"; fr.tabIndex = -1;
      fr.src = `?look=run&id=${id}&job=${encodeURIComponent(JSON.stringify(job))}`; document.body.appendChild(fr);
    });
  }

  // ---------------------------------------------------------------- the person's window
  let last = 0, acc = 0, uiAt = 0;
  function tick(at) {
    requestAnimationFrame(tick);
    let dt = Math.min(100, at - last); last = at;
    if (Math.abs(dt - STEP) < 2) dt = STEP;                      // a 60 Hz screen: exactly one step a frame
    try {
      if (!paused || pending) { acc += dt; while (acc >= STEP - 0.01) { acc -= STEP; step(); if (paused && !pending) { acc = 0; break; } } }
      if (run && !loading()) render();
    } catch (e) { problem("game", e); }
    if (at - uiAt > 250) { uiAt = at; ui(); }
  }
  function pause(on) { if (paused === !!on) return; paused = !!on; if (!paused && problems.length) problems.length = 0; acc = 0; ui(); }
  function setSource(s) { source = s; ui(); }
  function setTune(id, v) {
    const c = (cfg.tune || []).find((x) => x.id === id);
    if (!c) throw new Error(`no setting ${id} (there are: ${(cfg.tune || []).map((x) => x.id).join(", ") || "none"})`);
    tune[id] = Math.min(c.max, Math.max(c.min, +v)); kv.set("game:tune", tune);
    // changed in the middle of a level: what was recorded no longer replays with these values, so "now" says so
    if (run && f > 0) run.retuned = true;
    drawTune(); return { [id]: tune[id] };
  }
  function drawTune() {
    const box = $("tune"); box.innerHTML = "";
    for (const c of cfg.tune || []) {
      const row = document.createElement("label"); row.className = "ctl"; row.title = c.about || c.label;
      const n = document.createElement("span"); n.textContent = c.label || c.id;
      const i = document.createElement("input"); i.type = "range"; i.min = c.min; i.max = c.max; i.step = c.step || "any"; i.value = tune[c.id]; i.dataset.id = c.id;
      const o = document.createElement("output"); o.textContent = tune[c.id] + (c.unit || "");
      i.oninput = () => { tune[c.id] = +i.value; o.textContent = i.value + (c.unit || ""); }; i.onchange = () => { setTune(c.id, +i.value); };
      row.append(n, i, o); box.appendChild(row);
    }
    const b = document.createElement("button"); b.textContent = "Reset"; b.title = "Back to the game's own values";
    b.onclick = () => { for (const c of cfg.tune || []) setTune(c.id, c.value); }; box.appendChild(b);
  }
  function ui() {
    if (LOOK || !$("play")) return;
    $("play").textContent = paused ? "▶" : "❚❚"; $("bot").classList.toggle("on", source === "bot"); $("mute").textContent = muted ? "🔇" : "🔊";
    $("cover").hidden = !paused || !ready || problems.length > 0;
    if (run && document.activeElement !== $("level")) $("level").value = String(run.level);
    const s = $("status"); s.innerHTML = "";
    const add = (t, c) => { const e = document.createElement("span"); e.textContent = t; if (c) e.className = c; s.appendChild(e); };
    add(cfg.title || "Game");
    if (run) add(`Level ${run.level} of ${G.levels.length}`);
    for (const k in status) add(`${k} ${status[k]}`);
    if (source === "bot") add(`Playing by itself: ${cfg.pointer ? "click" : "press a key"} to take over`, "busy");
    if (problems.length) add("⚠ " + problems[0], "bad"); else if (cfg.help) add(cfg.help);
  }
  async function windowPage() {
    muted = kv.get("game:muted", false);
    const ok = await boot($("stage")); if (cfg.surround) $("stage").style.background = cfg.surround; document.title = cfg.title || "Game";
    register(); ui(); if (!ok) return;
    const code = (e) => e.code, gameKey = (k) => Object.values(cfg.input || {}).some((l) => l.includes(k));
    G.levels.forEach((n, i) => $("level").add(new Option(`${i + 1}. ${n}`, String(i + 1))));
    $("level").hidden = G.levels.length < 2; $("bot").hidden = !def.bot; $("tuneb").hidden = !(cfg.tune || []).length; drawTune();
    const act = {
      play: () => pause(!paused), restart: () => { G.start(run.level, run.data); pause(false); },
      bot: () => { setSource(source === "bot" ? "live" : "bot"); pause(false); },
      mute: () => { muted = !muted; kv.set("game:muted", muted); ui(); },
      full: () => (document.fullscreenElement ? document.exitFullscreen() : $("stage").requestFullscreen()).catch(() => {}),
      tuneb: () => { $("tune").hidden = !$("tune").hidden; $("tuneb").classList.toggle("on", !$("tune").hidden); },
    };
    for (const id in act) $(id).onclick = () => { act[id](); if (document.activeElement) document.activeElement.blur(); };
    $("level").onchange = () => { G.start(+$("level").value); $("level").blur(); pause(false); };
    $("cover").onclick = () => pause(false);
    const SHORT = { KeyP: act.play, Escape: act.play, KeyR: act.restart, KeyM: act.mute, KeyF: act.full };
    addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest("select, input"))) return;
      if (gameKey(code(e))) { e.preventDefault(); keys.add(code(e)); if (!e.repeat) hits.add(code(e)); if (source === "bot" && !e.repeat) setSource("live"); if (paused && !e.repeat && !problems.length) pause(false); }
      else if (SHORT[code(e)] && !e.repeat) { e.preventDefault(); SHORT[code(e)](); }
    });
    addEventListener("keyup", (e) => keys.delete(code(e)));
    addEventListener("blur", () => { keys.clear(); touch.clear(); hits.clear(); click = null; mouse.down = false; if (source === "live" && ready && G.t > 0.5) pause(true); });
    const cv = phaser.canvas, at = (e) => { const r = cv.getBoundingClientRect(); mouse.x = ((e.clientX - r.left) / r.width) * phaser.config.width; mouse.y = ((e.clientY - r.top) / r.height) * phaser.config.height; };
    if (cfg.pointer) {
      cv.addEventListener("pointermove", at);
      cv.addEventListener("pointerdown", (e) => { if (e.button) return; at(e); mouse.down = true; click = { x: mouse.x, y: mouse.y }; if (source === "bot") setSource("live"); });
      addEventListener("pointerup", () => { mouse.down = false; });
    }
    if (matchMedia("(pointer: coarse)").matches || q.get("touch")) for (const side of ["left", "right"]) for (const [a, label] of (cfg.touch || {})[side] || []) {
      const b = document.createElement("button"); b.textContent = label; b.setAttribute("aria-label", a);
      b.onpointerdown = (e) => { e.preventDefault(); touch.add(a); hits.add(a); if (source === "bot") setSource("live"); if (paused) pause(false); };
      b.onpointerup = b.onpointercancel = b.onpointerleave = () => touch.delete(a); $("touch-" + side).appendChild(b);
    }
    new ResizeObserver(() => phaser.scale.refresh()).observe($("stage"));
    G.start(+q.get("level") || 1); last = performance.now(); requestAnimationFrame(tick);
    document.body.dataset.ready = "1";
  }

  // ---------------------------------------------------------------- what the person's AI can do here
  function register() {
    if (!(window.forge && forge.operable)) return;
    const jobOf = (a) => ({ level: a.level || (run && run.level) || 1, bot: !!a.bot, inputs: a.inputs || [], tune: { ...tune, ...(a.tune || {}) } });
    const size = (n, w) => { const W = Math.min(2400, Math.max(320, +w || (n > 1 ? 1600 : 1280))), cols = n > 1 ? Math.min(3, n) : 1; return [W, Math.ceil(n / cols) * (Math.round(Math.floor(W / cols) * (cfg.height || 540) / (cfg.width || 960)) + (n > 1 ? 22 : 0))]; };
    const INPUTS = "[{hold: action, from: s, to: s} | {tap: [x, y], at: s}] (optional)";
    forge.operable.register({
      state: () => ({ file: { app: forge.id, kind: "game", name: cfg.title || "", path: "game/" }, paused, playing: source, ...(ready && run ? gameState() : {}),
        levels: G.levels, actions_of_the_game: Object.keys(cfg.input || {}), tune: { ...tune }, recent: events.slice(-8), problems: problems.slice(0, 10) }),
      actions: {
        reload: { does: "Load game/ again after changing its files (the page reloads; then ask state or check)", args: {}, run: () => { setTimeout(() => location.reload(), 50); return { reloading: true }; } },
        check: { does: "Play every level in a hidden copy with the game's own bot: is each one won, in how many seconds, what happened, and any errors. Do this after every change", args: { tune: "{setting: value} to try (optional)" }, run: (a) => hiddenRun({ check: true, tune: { ...tune, ...(a.tune || {}) } }) },
        run: { does: "Play one level in a hidden copy with your inputs (or the bot) and get the state at intervals and the events", args: { level: "number", inputs: INPUTS, bot: "boolean", seconds: "number", every: "number", tune: "{setting: value} to try" }, run: (a) => hiddenRun({ ...jobOf(a), seconds: a.seconds, every: a.every }) },
        look: { does: "A picture. No arguments: the moment the person's window is at now. With times: those moments of a level, played by the bot or your inputs in a hidden copy", args: { level: "number", times: "[seconds]", bot: "boolean", inputs: INPUTS, tune: "{setting: value} to try", width: "number" },
          run: (a) => {
            const times = Array.isArray(a.times) ? a.times.slice(0, 12).map(Number) : a.t != null ? [+a.t] : null;
            if (!times) {
              if (!run) throw new Error("the game hasn't started: " + (problems[0] || "wait a moment"));
              kv.set("game:replay", { level: run.level, data: run.data, seed: run.seed, tune: run.tune, save: run.save, frames: f, inputs: run.inputs.map((e) => [...e]) });
              const [W, H] = size(1, a.width);
              return { look: { page: `?look=now&w=${W}`, width: W, height: H }, state: gameState(), ...(run.retuned ? { note: "a setting changed during this level, so the picture may differ from the window: restart the level for an exact one" } : {}) };
            }
            const [W, H] = size(times.length, a.width), job = { ...jobOf(a), times };
            return { look: { page: `?look=${times.length > 1 ? "sheet" : "frame"}&w=${W}&job=${encodeURIComponent(JSON.stringify(job))}`, width: W, height: H }, times };
          } },
        start: { does: "Start a level in the person's window", args: { level: "number" }, run: ({ level }) => { G.start(level); pause(false); return { level: +level || 1 }; } },
        pause: { does: "Pause", args: {}, run: () => { pause(true); return { paused }; } },
        resume: { does: "Go on", args: {}, run: () => { pause(false); return { paused }; } },
        step: { does: "Paused: go forward some frames (60 a second), holding some of the game's actions, or with a click at a place in the game", args: { frames: "number", hold: "[action]", tap: "[x, y] (optional)" },
          run: ({ frames, hold, tap }) => { pause(true); overTap = Array.isArray(tap) ? tap : null; over = only(Object.fromEntries((hold || []).map((a) => [a, 1]))); try { for (let i = 0; i < Math.min(3600, +frames || 1); i++) step(); render(); } finally { over = overTap = null; } return gameState(); } },
        watch: { does: "Let the bot play in the person's window (on: false gives it back)", args: { on: "boolean" }, run: ({ on }) => { if (!def.bot) throw new Error("the game has no bot"); setSource(on === false ? "live" : "bot"); pause(false); return { playing: source }; } },
        set_tune: { does: "Move one of the game's sliders (game.json tune)", args: { id: "string", value: "number" }, run: ({ id, value }) => setTune(id, value) },
        clear_saves: { does: "Forget the best scores and unlocked levels kept in this app (the person's own too: only after playing in the window yourself, or when they ask)", args: {}, run: () => { kept = {}; kv.set("game:save", kept); return { cleared: true }; } },
        mute: { does: "Sound off or on", args: { on: "boolean (true: silent)" }, run: ({ on }) => { muted = on !== false; kv.set("game:muted", muted); ui(); return { muted }; } },
      },
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const theme = (() => { try { return localStorage.getItem("desk:theme"); } catch (e) { return null; } })();
    if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
    (LOOK ? lookPage() : windowPage()).catch((e) => problem("game", e));
  });
})();
