# Making the game

The game is the files in `game/`. The page around it, `runtime.js` and `lib/` stay as they are. Read `settings.json`
first: it holds what the person wants.

| File | What it holds |
|---|---|
| `game.json` | title, size, keys, touch buttons, sliders, gravity, and `files`: the scripts to load, in order |
| `levels.js` | the levels, drawn as text |
| `art.js` | the pictures, painted in code |
| `sounds.js` | the sounds, a few numbers each |
| `main.js` | the scenes and the rules; ends with `G.game({...})` |

It starts as Firefly Wood, a finished small platformer. For another platformer change it; for another kind of game keep
the shape (levels as data, art, sounds, main) and replace the contents. Leave nothing of Lumi behind. Add files (one
concern each) by listing them in `files`.

## How to work

1. Say in two lines what the player does, what makes it hard, and how it ends. Build that one loop first, with plain shapes.
2. `reload`, then `check`: the bot plays every level in a hidden copy and says which were won, how long they took, and any error.
3. `look` with `times: [1, 4, 8, 12], bot: true`: see it. Fix what is hard to read, cramped or empty. Look at every level.
4. Then feel: sounds, small squashes and sparks, a clear start and end, best scores. `check` again.
5. The person says "here it's too hard", or "what is that?": `look` with no arguments shows the moment their window is at.

`run` plays one level with inputs you write, and answers with the state along the way:
`{level: 2, seconds: 4, inputs: [{hold: "right", from: 0, to: 4}, {hold: "jump", from: 1.2, to: 1.5}]}`.
`tune: {jump: 700}` on `check`, `run` or `look` tries a value without changing the person's.

## G

    G.game({ scenes: [Play], levels: ['First', 'Second'], bot, state })
        scenes: Phaser.Scene classes; the first starts for every level     levels: their names
        bot(scene) → the actions it holds now ({right: true}, or {tap: [x, y]}); called every step
        state(scene) → small plain facts for you: where things are, what is over
    G.level   G.t                        the level (from 1); seconds since it started
    G.held('jump')  G.pressed('jump')  G.released('jump')     the actions of game.json "input" (keys, gamepad, touch)
    G.pointer.x .y .down .tapped    G.tapped(object)          mouse or finger ("pointer": true in game.json)
    G.start(level, data)                 the only way to start, restart or go on; data arrives in init(data)
    G.note('won', {...})                 what happened. 'won' and 'lost' end a level for check: always note them
    G.status({hearts: 3})                shown in the status line, and in state
    G.tune.speed                         the sliders of game.json "tune"; read them where they are used
    G.sfx('jump')                        a sound of sounds.js
    G.save.get(key, default) / set       kept between plays (best scores, unlocked levels)
    G.paint(scene, key, w, h, (c) => …)  a texture drawn with a 2D canvas

## Rules that keep a run repeatable

The same level with the same inputs must always go the same way; `check`, `run` and `look` depend on it.

- Time is `G.t`, `update`, `this.time` and tweens. Never `Date.now`, `performance.now`, `setTimeout` or
  `requestAnimationFrame`.
- `Math.random` and `Phaser.Math.RND` are seeded for you inside the game: use them freely.
- Input is only `G.held`, `G.pressed`, `G.pointer`, `G.tapped`. Not Phaser's `this.input`: it isn't recorded.
- A level starts from nothing but `G.level`, `data` and `G.tune`. No variables outside the scene that change.

## Phaser 4 (4.3, in lib/). Most examples you know are Phaser 3; these are gone or different

- `preFX`, `postFX`, `setPipeline` → `obj.enableFilters()`, then `obj.filters.internal.addGlow(...)`.
- `setTintFill(c)` → `setTint(c).setTintMode(Phaser.TintModes.FILL)`. `BitmapMask` and `setMask` → the Mask filter.
- `Phaser.Geom.Point` → `Phaser.Math.Vector2`. `Phaser.Math.TAU` is now 2π. `Mesh` and `Plane` are gone.
- Filters, lights, shaders and `World3D` need WebGL. Your pictures (`look`) are taken without it, and so are some old
  computers: guard them with `this.renderer.type === Phaser.WEBGL`, and never let the game depend on them.
- Physics is Arcade (`this.physics`), 60 steps a second. For rolling and stacking bodies use Matter in the scene's config.
- Don't scale a sprite that has a body to squash it: the body changes size and it starts to bounce. Squash a picture that
  follows it (Lumi's `skin`).
- On the step after a jump `body.blocked.down` is still true: check the speed too.
- Docs: https://phaser.io/llms.txt

## Making it good

- The first ten seconds teach by playing. One new thing per level, shown somewhere safe first.
- Forgive: jump a little early or late still counts, hit boxes smaller than the picture, a moment of safety after a hit.
- Everything the player does answers at once: a sound, a movement, a spark.
- Text at least 18 px, light on dark with an outline. Colour is never the only sign.
- Say it is over, say how it went, and one press starts again.
- Update the bot with the rules. It needn't be clever: it proves each level can be finished. A person can still find it
  too hard: ask them.

## Pictures and sounds from files

Put them in `game/art/` and load them in the scene's `preload` with a path like `game/art/hero.png`. The person's Assets
library (`copy_asset`), `make_picture` and `find_picture` can fill it; keep the credits. Phaser's own sound
(`this.sound`) plays music files.
