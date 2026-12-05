# PLAN — "Swarmgate" (working title): a web crowd-cannon game in three.js

> An original game in the crowd/multiplier-gate genre. Research lives in `knowledge/` (start with `knowledge/README.md`).
> **Not** a recreation of Mob Control: own name, own look, own levels, no assets or code from commercial games.

Status: v1.1, 2026-12-05 (§11 answered). Built by a swarm: opencode workers on **Muse Spark 1.3 Contributor** (OpenRouter) and **Qwen4 35B-A3B** (Mac mini, via the ssh tunnel at `127.0.0.1:18080`). **Grok** reviews.

---

## 0. Defaults and assumptions (change these before M0 if wrong)

| # | Default | Why / what it affects |
|---|---|---|
| D1 | Repo `/data/python/game/swarmgate`, remote `github.com:rouge1/swarmgate`. One branch + one worktree per task, made by `swarm.py wt` under `/data/python/game/swarmgate-wt`. Ops folder (roster, ledger, prompts): `/data/python/game/swarmgate-ops`. Merge to `main` after Grok review | Parallel workers must never share a checkout |
| D2 | `knowledge/*.md` **is** committed (workers read it). `knowledge/assets/` and `knowledge/code/` are gitignored (130 MB), so they **don't exist inside worktrees**. Only the ~20 files the game uses are copied into `public/assets/` **by the orchestrator on `main` before M0** (workers can't read outside their worktree) and committed | Repo stays small |
| D9 | Roster (`swarmgate-ops/swarm.toml`): `muse` = `openrouter/meta/muse-spark-1.3-contributor` (newest Contributor as of 2026-12-05; paid, ~$0.10/$0.20 per M tokens; may train on prompts, fine for this public game) and `qwen4` = `mini/qwen4` (local, free, **one run at a time**). Both smoke-tested on opencode 2.4.5. Grok reviews from the `grok_swarm` Claude session | See §6 |
| D3 | opencode runs on **this Linux box**, started by Claude (the orchestrator) through `swarm.py run`. The Mac mini only serves Qwen4 over the tunnel | Confirmed |
| D4 | Plain **JavaScript ES modules + JSDoc**, no TypeScript. Vite, Vitest, `three@0.187.0` pinned exactly | Fewer build errors from smaller models. Tests run headless |
| D5 | Target: **desktop web browser**. The orchestrator serves the game from this box (`vite --host`, `server.host: true`) and the user opens it over the network. Phone/touch support stays (pointer events) but is not the primary target. **60 fps with 600 units on screen**, ≤ 60 draw calls | Perf budget in §8 |
| D6 | v1 units are **static instanced meshes with a bob and lean done in code**. Skinned crowd animation comes later (M4) | Lowest risk. Animating hundreds of skinned meshes needs baked animation (VAT) |
| D7 | Giant = a scaled-up KayKit **Knight** (skinned, at most `MAX_GIANTS` = 6 on screen). Icons = inline SVG. SFX = synthesized with WebAudio | Nothing missing from `knowledge/` blocks v1 |
| D8 | Unverified tech claims from `knowledge/04-threejs-techniques.md` are treated as hypotheses: InstancedMesh frustum culling, WebGPU on iOS. The M1 perf check settles them | |

---

## 1. Game design (v1)

**Fantasy:** you defend a cliff-top fort. A cannon at the bottom of a lane fires little "sprouts" uphill. Glowing gates multiply them. Your swarm clashes with the enemy horde and tears down the enemy keep at the top.

**Core loop (one level, 45–90 s)**
1. Drag left/right to slide the cannon along the bottom edge. Hold to fire a steady stream of units (fire rate: 6 per second).
2. Units walk up the lane (+Z). Each **gate** they pass changes their number. Units arrive as a **stream of single units**, so each op is defined per crossing unit or per gate counter:

   | op | Rule | Worked example |
   |---|---|---|
   | `mul k` (×2, ×3) | Each crossing unit becomes k units (k−1 clones spawn just past the gate) | 10 units stream through ×2 → 20 |
   | `add n` (+5, +10) | The first unit to cross spawns n clones, then the gate **recharges for `ADD_RECHARGE` = 1.5 s** (ring empties and refills). Units crossing while it recharges pass unchanged | 1 unit → 11. Ten units fired at 6/s (spanning 1.5 s) → 20 (one trigger). A 3 s stream → about 30 |
   | `sub n` (red, −5) | Absorbs (kills) the next n crossing units, then the gate **breaks** and disappears | 8 units through −5 → 3 survive, gate gone |
   | `div k` (red, ÷2) | A per-gate counter lets 1 of every k crossing units through and kills the rest | 10 units through ÷2 → 5 |

   - A unit passes each gate at most once. Clones inherit that memory (gate mask), so there is no infinite multiplying. Clones spawned by a gate never trigger that gate.
   - Giants: `mul` spawns giant clones (capped by `MAX_GIANTS` = 6). Giants pass through `add` unchanged, and `sub`/`div` deal 10 damage to a giant instead of killing it.
3. **Our twist (differentiator): gates wear out.** A gate can have `uses: N`. Every N crossing units it processes (clones excluded), its value steps down one tier: mul ×3 → ×2 → dead, add +10 → +5 → dead. A dead gate fades out. The gate shows remaining charge as a ring. You have to spread your fire and time your shots instead of hosing one gate.
4. Enemy units march down (−Z) in waves, defined by the level and also spawned by the keep. Contact = **1-for-1 annihilation**, by HP: each side loses HP equal to the smaller of the two, and units at 0 die.
5. Your units reaching the keep deal their HP as damage. **Win** when the keep's HP reaches 0.
6. Enemies reaching your fort line (z ≤ 0) damage the fort. **Lose** when the fort's HP reaches 0.
7. **Surge meter:** fills by 1 per unit fired (40 to fill). Tap the SURGE button to fire one **Giant** (HP 40, slower, bigger). Gates multiply giants too.
8. End screen: stars (1–3 by fort HP left), coins earned. Coins buy upgrades: fire rate, unit HP, starting surge (M3).

**v1 content:** 10 hand-made levels in JSON (§4.4), introducing in order: mul, add, moving gates, sub/div, wear-out, enemy giants.

**Look:** bright toy-like low-poly (Kenney castle and tower-defense kits). Player team is teal, enemy team is orange-red, gates are glowing translucent panels with big numbers. Camera behind and above the cannon looking up the lane.

---

## 2. Architecture

```
index.html
package.json            # three@0.187.0, vite, vitest   (exact versions)
vite.config.js
public/assets/          # copied models + textures (see §7)
src/
  contracts.js          # FROZEN in M0: constants, SoA layout, event names, JSDoc types
  main.js               # wiring only (owner: integration task)
  sim/                  # PURE logic. Must NOT import three or touch DOM/window
    rng.js              # mulberry32 seeded RNG
    units.js            # SoA store: create/spawn/kill/compact
    spatialHash.js
    gates.js            # gate crossing + ops + wear-out + moving gates
    combat.js           # 1-for-1 resolution
    sim.js              # createSim / stepSim: cannon, movement, waves, base, win/lose
    levels.js           # loadLevel + validateLevel
  render/
    scene.js            # renderer, camera, lights, resize, pixel-ratio cap
    assets.js           # GLTF loading + cache
    world.js            # lane, fort, keep, props from level
    crowd.js            # InstancedMesh per (team,type), syncs from SoA each frame
    gates.js            # gate panels + number labels + wear rings
    giants.js           # skinned Knight instances (<= 6)
  input/pointer.js      # drag-to-aim, hold-to-fire, surge button -> InputState
  ui/hud.js             # DOM overlay: counts, HP bars, surge meter, menus, end screen
  fx/audio.js           # WebAudio synthesized SFX, iOS unlock
  fx/particles.js       # pooled billboard sprites (Kenney particle pack)
  fx/floaters.js        # "+10" / "x2" floating numbers (canvas-texture sprites, pooled)
  levels/level01.json … level10.json
tests/                  # vitest, headless, only imports src/sim/*
```

**Rules:**
- `sim/` is deterministic. Same level + seed + input sequence ⇒ same result. It uses a fixed step `DT = 1/60`.
- The render layer reads sim state and never writes it. Communication goes through `sim.state` (read-only) and the `sim.events` queue, which is drained once per frame by `main.js`.
- Main loop: an accumulator runs `stepSim` 0–4 times per animation frame, then render.

---

## 3. Milestones

| Milestone | Mode | Contents | Exit criteria |
|---|---|---|---|
| **M0 Scaffold** | serial, 1 worker (Muse) | Vite project, pinned deps (assets already copied to `public/assets/` by the orchestrator, §7). `src/contracts.js` = constants, typedefs and event names from §4.1–4.4 (no functions). **Stub modules** for every file in §2 with the exact signatures from §4.3 and §4.6 (no-op bodies). **Fully implemented and tested:** `src/sim/rng.js`, `src/sim/units.js`, `src/render/assets.js`, and `src/main.js` with only a `?debug=<name>` dispatcher (`import(\`./debug/${name}.js\`)`) plus a colored-box placeholder scene. `npm test` and `npm run build` green | Grok approves contracts + stubs. **After this, `contracts.js` and the §4.6 signatures change only by explicit PR approved by you + Grok** |
| **M1 Parallel build** | 9 cards (§5), at most ~4 workers at once | T1–T9 | Each task's acceptance check passes, Grok approves, merged |
| **M2 Integration** | serial (Muse) | `main.js` wiring, level select → play → end screen, playtest levels 1–10 | Full loop playable on desktop + phone, 60 fps target in §8 |
| **M3 Polish** | parallel, small tasks | Upgrades + coins + localStorage save, tuning pass, juice (shake, hit-stop on gate), PWA manifest, loading screen | Grok review + your playtest |
| **M4 Later** | | Animated crowds (bake KayKit 6-bone character clips to VAT), more levels, procedural levels, Quaternius giant, real SFX packs | — |

---

## 4. Contracts (frozen after M0)

§4.1, the typedefs and §4.4 event names go into `src/contracts.js`. The function signatures in §4.2, §4.3 and §4.6 go into each module's stub file. Neither may change without approval.

### 4.1 Constants

```js
export const DT = 1 / 60;
export const MAX_UNITS = 3000;           // both teams
export const LANE_HALF_WIDTH = 6;        // world x in [-6, 6]
export const LANE_LENGTH = 60;           // fort line z = 0, keep at z = LANE_LENGTH
export const CANNON_Z = -1;
export const FIRE_RATE = 6;              // units per second while firing
export const SURGE_COST = 40;
export const CELL_SIZE = 1;              // spatial hash
export const COMBAT_RADIUS = 0.45;
export const MAX_SPAWN_PER_GATE_PASS = 30;   // clamp for huge multipliers
export const MAX_GIANTS = 6;
export const ADD_RECHARGE = 1.5;         // seconds an add gate recharges after triggering
export const GIANT_GATE_DAMAGE = 10;     // sub/div gates damage giants instead of killing

export const TEAM = { PLAYER: 0, ENEMY: 1 };
export const UTYPE = { GRUNT: 0, GIANT: 1 };
export const UNIT_STATS = {
  [UTYPE.GRUNT]: { hp: 1,  speed: 4.0, radius: 0.25 },
  [UTYPE.GIANT]: { hp: 40, speed: 2.0, radius: 0.9 },
};
```

### 4.2 Unit store (structure of arrays, `src/sim/units.js`)

```js
/** @typedef {{
 *  count: number,                 // live slots are 0..count-1 (kept packed by compact())
 *  x: Float32Array, z: Float32Array, prevZ: Float32Array,
 *  hp: Float32Array,
 *  team: Uint8Array, type: Uint8Array,
 *  gateMask: Uint32Array,         // bit i set = already passed gate i (max 32 gates/level)
 *  id: Uint32Array,               // stable id for render interpolation / giants
 * }} Units */
export function createUnits(capacity) {}                     // -> Units
export function spawnUnit(u, team, type, x, z, gateMask = 0) {}  // -> index or -1 if full
export function killUnit(u, i) {}                            // marks hp = 0
export function compactUnits(u) {}                           // removes hp<=0, keeps order stable-ish
```

### 4.3 Sim API (`src/sim/sim.js`)

```js
/** @typedef {{ aimX: number, firing: boolean, surge: boolean }} InputState  // aimX in world units, clamped by sim
 *  @typedef {{ type: string, [k: string]: any }} SimEvent */
export function createSim(level, seed) {}    // -> Sim
export function stepSim(sim, input) {}       // advances exactly DT; pushes to sim.events
// sim.state = { time, units, gates, cannonX, fortHp, fortHpMax, keepHp, keepHpMax,
//               surge, status: 'playing'|'won'|'lost', stats: { fired, peakPlayerCount } }
// sim.events: SimEvent[]  (consumer clears it: sim.events.length = 0)
```

Module functions used by `sim.js` (implemented in T1 and T2):

```js
// gates.js
/** @typedef {{ id, x, baseX, z, width, op, value, move?, uses?,
 *   processed: number,   // crossing units counted toward wear-out (clones excluded)
 *   recharge: number,    // add: seconds left until active again (0 = ready)
 *   counter: number,     // sub: absorptions left; div: position in the 1-of-k cycle
 *   alive: boolean }} Gate */
export function createGates(levelGates) {}                 // -> Gate[] runtime objects
export function updateGates(gates, time) {}                // moving gates: x = baseX + amp*sin(time*speed)
export function applyGates(units, gates, rng, events) {}   // detects crossings, spawns/kills, wear-out
// combat.js
export function resolveCombat(units, hash, events) {}
// spatialHash.js
export function createHash(cellSize, halfWidth, length) {}
export function rebuildHash(hash, units) {}
export function queryNeighbors(hash, x, z, radius, outIndices) {} // -> count
```

### 4.4 Events (exact `type` strings)

| type | payload |
|---|---|
| `fired` | `{ x, z, utype }` |
| `gatePassed` | `{ gateId, x, z, delta }` (delta = units added, negative for sub/div) |
| `gateWorn` | `{ gateId, newValue }` |
| `clash` | `{ x, z }` (at most 20 per step, sample the rest) |
| `keepHit` | `{ amount, keepHp }` |
| `fortHit` | `{ amount, fortHp }` |
| `surgeReady` | `{}` |
| `won` / `lost` | `{ stars }` / `{}` |

### 4.5 Level JSON schema

```json
{
  "id": 1, "name": "First Light",
  "fortHp": 50, "keepHp": 80,
  "keepSpawn": { "every": 2.5, "count": 3, "type": "GRUNT" },
  "gates": [
    { "id": 0, "x": -2, "z": 15, "width": 3, "op": "mul", "value": 2 },
    { "id": 1, "x":  3, "z": 30, "width": 2.5, "op": "add", "value": 10,
      "move": { "amp": 2, "speed": 1.2 }, "uses": 40 }
  ],
  "waves": [ { "t": 5, "count": 20, "type": "GRUNT", "x": 0, "spread": 4 } ],
  "props": [ { "model": "tree-small", "x": -8, "z": 20 } ]
}
```
`op` ∈ `mul|add|sub|div`. Gate ids are 0–31 and unique. `uses` is optional (absent = never wears out). `validateLevel(json)` returns `{ ok, errors[] }`.

### 4.6 Client module APIs (stubs created in M0; implementations must match)

```js
// render/scene.js
export function createScene(canvas) {}        // -> { renderer, scene, camera, render(), resize(), dispose() }
// render/assets.js   (implemented in M0)
export async function loadModel(url) {}        // -> THREE.Group clone-safe source (cached)
export async function preloadAll(urls) {}      // -> Map<url, gltf>
// render/world.js
export function buildWorld(scene, level, assets) {}  // -> { update(state, t), dispose() }
// render/crowd.js
export function createCrowd(scene, assets) {}        // -> { sync(units, t), dispose() }
// render/giants.js
export function createGiants(scene, assets) {}       // -> { sync(units, t, dt), dispose() }
// render/gates.js
export function createGateViews(scene, gates) {}     // -> { sync(gates, t), dispose() }
// input/pointer.js
export function createPointerInput(canvas, camera) {} // -> { getInput(): InputState, onFirstGesture(fn), dispose() }
// ui/hud.js
export function createHud(root) {}  // -> { update(state), show(screen, data), on(evt, fn), dispose() }
                                    //    screens: 'menu'|'play'|'pause'|'end'; evts: play(levelId), retry, next, surge, pause, resume
// fx/audio.js
export function createAudio() {}    // -> { unlock(), play(name, opts), setMuted(b) }  names: fire, gate, clash, keepHit, win, lose
// fx/particles.js
export function createParticles(scene, assets) {}  // -> { burst(kind, x, y, z, n), update(dt), dispose() }  kinds: smoke, spark, star
// fx/floaters.js
export function createFloaters(scene) {}           // -> { spawn(text, x, y, z, color), update(dt), dispose() }
```
`main.js` (M2) feeds `sim.events` into these: `gatePassed` → floaters + audio `gate`, `clash` → particles `spark` + audio, and so on.

---

## 5. M1 task cards (parallel; each worker gets exactly one card)

Every card follows the same rules: **edit only the files you own**, import other modules only via the contracts in §4, add tests for any `sim/` code, and finish with `npm test && npm run build` passing. Do not touch `contracts.js`, `main.js`, or `package.json` (ask in your PR if you need a dependency).

| ID | Model | Owns | Builds | Acceptance |
|---|---|---|---|---|
| **T1** | Qwen4 | `src/sim/gates.js`, `tests/gates.test.js` | Crossing test `alive && prevZ < g.z <= z && abs(x - g.x) <= g.width/2 && !(mask & 1<<id)`, player team only. Ops exactly as the §1 table (mul per unit, add + `ADD_RECHARGE`, sub absorbs n then breaks, div 1-of-k counter, giant rules). Clones jittered ±0.3 x, placed just past the gate, inherit mask with the bit set. Clamp spawns to `MAX_SPAWN_PER_GATE_PASS`. Wear-out tiers: mul 3→2→dead, add 10→5→dead. Moving gates. Events | Tests = the four worked examples in §1, plus: a unit never re-triggers a gate; clones don't re-trigger; add ignores units during recharge; wear-out steps after `uses`; moving gate position at t; MAX_UNITS never exceeded |
| **T2** | Qwen4 | `src/sim/spatialHash.js`, `src/sim/combat.js`, tests | Uniform grid over the lane (flat Int32 arrays: cellStart / cellCount / sorted indices, no per-frame allocations). Combat: for each player unit, find the nearest enemy within `COMBAT_RADIUS + radii`. Both lose `min(hpA, hpB)`. Clash events capped at 20 per step | 10 v 10 grunts → 0 v 0; giant (40) v 25 grunts → giant at 15; no allocations in `resolveCombat` (check: run 1000 steps, no growth in `performance.memory` if available, else review); 3000 units step < 2 ms in node |
| **T3** | Muse | `src/sim/sim.js`, `src/sim/levels.js`, tests | createSim/stepSim (units.js and rng.js already done in M0): cannon clamp + fire cadence, surge, movement (+z player, −z enemy, small separation nudge in x), waves + keep spawns, keep/fort damage, win/lose, stars. Calls T1 and T2 via contracts (stubs until merged). `validateLevel` | Deterministic test (same seed + inputs ⇒ identical state hash after 3600 steps); win and lose scenario tests using hand-built levels; idle input ⇒ enemies eventually reach the fort ⇒ `lost` |
| **T4** | Muse | `src/render/scene.js`, `src/render/world.js`, `src/render/gates.js` | WebGLRenderer, `setPixelRatio(min(devicePixelRatio, 2))`, camera, hemisphere + directional light (no shadow maps; use blob shadow quads), resize, lane/fort/keep/props built from a level, gate panels with number labels (canvas texture) and wear/recharge rings | `/?debug=world&level=1` shows the lane, fort, keep, props and gates; ≤ 25 draw calls (`renderer.info.render.calls`) |
| **T5** | Muse | `src/render/crowd.js`, `src/render/giants.js` | One InstancedMesh per (team, GRUNT) with capacity MAX_UNITS. Each frame: `count = n`, write matrices from SoA (no allocations), y-bob `abs(sin(t*10 + id))*0.15`, lean forward. `frustumCulled = false`. Giants: up to 6 cloned skinned Knights (SkeletonUtils.clone) playing `Running_A`, keyed by unit id | `/?debug=crowd` with 3000 fake moving units holds 60 fps on desktop; giants animate |
| **T6** | Qwen4 | `src/input/pointer.js` | Pointer events on the canvas, `setPointerCapture`, `touch-action: none`; screen x → world aimX via raycast onto the plane y=0; firing while pointer down; keyboard fallback (←/→, space, S for surge); `getInput()` returns InputState | Manual: drag aims, hold fires, works with mouse and touch emulation in DevTools |
| **T7** | Qwen4 | `src/ui/hud.js`, `src/ui/hud.css`, `index.html` (overlay markup only) | DOM overlay: player count, fort/keep HP bars, surge meter + button, pause, level select grid (10), end screen (stars, coins, retry/next). Inline SVG icons (star, coin, heart). API: `createHud(root)`, `hud.update(state)`, `hud.on(event, fn)` for `play(levelId)`, `retry`, `next`, `surge`, `pause` | `/?debug=hud` renders all screens with fake state; buttons ≥ 44px; readable at 375px width |
| **T8** | Qwen4 | `src/fx/audio.js`, `src/fx/particles.js`, `src/fx/floaters.js` | Audio: WebAudio synth for fire (short pop), gate (rising blip, pitch by delta), clash (noise burst, rate-limited), keep hit, win, lose; `unlockAudio()` on first pointerdown (iOS). Particles: pooled additive sprites from the particle pack (≤ 200). Floaters: pooled canvas-texture sprites "+10" / "×2", rise and fade 0.8 s | `/?debug=fx` buttons trigger each effect; no allocations per effect after warm-up (pools) |
| **T9** | Qwen4 | `src/levels/*.json`, `tests/levels.test.js` | 10 levels following §1's introduction order, each validated by `validateLevel`, plus a design note per level (JSON `"note"` field) | All 10 validate; a headless bot (fire constantly, sweep aim) can win levels 1–3 in the sim test |

**Dependencies:** T1 + T2 + T3 can run in parallel: they share only `units.js`/`rng.js` (real, from M0) and each other's stubs. T9's bot test needs T3 merged (mark it `test.skip` until then). The debug pages (`?debug=…`) let render and UI tasks run without `main.js`. They live in `src/debug/<task>.js`, owned by the same task.

**Merge order:** T1, T2 → T3 → T9 → T4 → T5 → T6, T7, T8 (any order) → M2.

---

## 6. Swarm workflow

**Routing**
- **Muse Spark Contributor (non-web variant, see D9):** M0, T3, T4, T5, M2. These have the most judgment calls and the most three.js API surface. If a three.js question comes up, a read-only `swarm-research` agent looks it up and the builder gets the answer as text.
- **Qwen4 (Mac mini):** T1, T2, T6, T7, T8, T9. These are tightly specified, mostly pure logic. Run **one Qwen worker at a time**: the Mac mini's server refuses a second concurrent session. Muse runs in parallel with it.
- **Grok (`grok_swarm` session):** reviews every branch (checklist §9) before merge. Rejections go back to the same worker session (`swarm.py run --session`) with Grok's comments.

**Per task** (the orchestrator runs these; see `/data/python/agent-swarm/SKILL.md`)
1. `swarm.py --config /data/python/game/swarmgate-ops/swarm.toml wt m1 t1-gates --model qwen4` (worktree under `swarmgate-wt`), then `npm ci` in it.
2. `swarm.py ... run m1 t1-gates qwen4 --dir <worktree> --prompt-file prompts/t1.md`. Prompt = the task card + "Read PLAN.md §2, §4, §5 and AGENTS.md first. Do not list or read anything outside the working directory."
3. The worker finishes with `npm test && npm run build` green. **Workers do not commit**; the orchestrator checks the result and commits on the task branch.
4. `grok_swarm` reviews `git diff main...<branch>` against §9 → approve, or send back.
5. Merge to `main` in the merge order. Rerun tests on `main`.

---

## 7. Asset manifest (M0 copies these; names flattened, no spaces)

Source root: `knowledge/assets/`. **Kenney GLBs reference `Textures/colormap.png`**, so copy each kit's `Textures/` folder next to its models.

| Dest (`public/assets/…`) | Source |
|---|---|
| `td/weapon-cannon.glb`, `td/weapon-ammo-cannonball.glb`, `td/tile.glb`, `td/tile-straight.glb`, `td/detail-tree.glb`, `td/detail-tree-large.glb`, `td/tower-round-base.glb`, `td/tower-round-top-a.glb`, `td/Textures/colormap.png` | `kenney-tower-defense-kit/Models/GLB format/` |
| `castle/gate.glb`, `castle/wall.glb`, `castle/wall-corner.glb`, `castle/tower-square-base.glb`, `castle/tower-square-mid.glb`, `castle/tower-square-top-roof.glb`, `castle/rocks-small.glb`, `castle/rocks-large.glb`, `castle/tree-small.glb`, `castle/Textures/` | `kenney-castle-kit/Models/GLB format/` |
| `units/grunt.glb` + `units/Textures/colormap.png` | `kenney-mini-characters/Models/GLB format/character-male-a.glb` (or another `character-*.glb`; M0 records which) |
| `units/knight.glb` | `kaykit-adventurers/…/Characters/gltf/Knight.glb` (texture embedded; 76 clips incl. `Running_A`) |
| `fx/*.png` (smoke, spark, star, circle; ≤ 8 files) | `kenney-particle-pack/PNG (Transparent)/` |
| `fonts/` | `kenney-ui-pack/Font/` |
| `CREDITS.md` | list each pack + "CC0, by Kenney / Kay Lousberg" |

Grunt fallback: if the mini-character has too many triangles for 3000 instances (> 500 tris), T5 uses a procedural capsule-and-sphere "sprout" mesh instead.

---

## 8. Performance budget

- ≤ 60 draw calls, ≤ 300k triangles on screen, pixel ratio ≤ 2, no shadow maps, no post-processing in v1.
- Sim step (3000 units) ≤ 3 ms on desktop node. Zero allocations per frame in `sim/`, `crowd.js` and fx pools.
- Check on a real phone at the end of M1 (T5 debug page). If below 50 fps at 600 units, lower `MAX_UNITS` and grunt triangle count before M2.

---

## 9. Grok review checklist (paste into the review prompt)

1. Only owned files changed. `contracts.js`, `main.js` and `package.json` untouched unless the task card says otherwise.
2. Follows §4 signatures and event names exactly. No new globals.
3. `src/sim/**` imports nothing from `three`, `window` or `document`. Uses the seeded rng, never `Math.random`.
4. Tests exist, are meaningful (not just "runs"), and pass. `npm run build` passes.
5. No per-frame allocations in hot paths (`new`, array literals, closures inside step/sync loops).
6. No code copied from unlicensed repos (`zombie-gate-runner`, `CrowdRunner`, etc.). If anything is adapted from `knowledge/code/crowd-cannon` (MIT), its notice is kept in a comment and in `CREDITS.md`.
7. Original identity: no "Mob Control" / Voodoo names, art or level layouts. Assets only from `public/assets/` (CC0).
8. Readability: small functions, JSDoc on exports, no dead code.

---

## 10. Risks

| Risk | Mitigation |
|---|---|
| Local model writes code that doesn't follow the contracts | Stubs + frozen contracts + tests in each card; Grok checks item 2 |
| Merge conflicts | Strict file ownership; only M2 touches `main.js` |
| Gate multiplication explodes unit count | `MAX_UNITS`, `MAX_SPAWN_PER_GATE_PASS`, gate masks |
| Mobile perf | Instancing, no shadows, phone check at end of M1 before integration |
| Skinned crowds look stiff without animation | Bob + lean in v1; VAT animation in M4 |

---

## 11. Decisions (answered 2026-12-05)

1. **Git:** yes. The first commit was rewritten to hold only `knowledge/*.md` + docs; `knowledge/assets/` and `knowledge/code/` are gitignored. The old history is kept in `/data/python/game/swarmgate-backup/pre-rewrite-1d55f97.bundle`.
2. **Grok:** a separate Claude session, `grok_swarm`, reviews on request (cross-session messages).
3. **Muse:** `openrouter/meta/muse-spark-1.3-contributor`, the newest Contributor version (see D9).
4. **Dispatch:** Claude is the orchestrator and starts opencode workers through `/data/python/agent-swarm` (`swarm.py`).
5. **Target:** desktop web browser; the orchestrator runs the dev/preview server and the user connects to it (D5).
6. **Mac mini:** serves Qwen4 only, over the ssh tunnel at `127.0.0.1:18080`.

Note: the project folder was renamed from `mobcontrol` to `swarmgate` on 2026-12-05.
