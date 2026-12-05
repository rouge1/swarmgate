# Knowledge base: crowd/cannon game for the web (three.js)

Research gathered on 2026-12-05 for an **original** web game in the same genre as Mob Control: fire a crowd through multiplier gates and overwhelm an enemy base. This is research only. We are not recreating Mob Control's name, art, levels or look.

## Files

| File | What's in it |
|---|---|
| [01-genre-and-mechanics.md](01-genre-and-mechanics.md) | How Mob Control works (loop, gates, units, giants and champions, meta, monetization), about 9 comparable games, gate math, difficulty and session length, ideas for standing out |
| [02-open-source-code.md](02-open-source-code.md) | 17 repos ranked, with licenses, plus forum and web findings |
| [03-art-assets.md](03-art-assets.md) | Asset packs that were downloaded, candidates that weren't, which asset fits which game role, failed downloads |
| [04-threejs-techniques.md](04-threejs-techniques.md) | InstancedMesh crowds, spatial hash, 1-for-1 combat, gate crossing, fixed-step loop, structure-of-arrays (SoA) data layout, pointer aiming, mobile performance (with code snippets) |
| `code/` | 3 shallow-cloned repos, all MIT, read-only reference (see below) |
| `assets/` | 8 CC0 packs, about 104 MB, each with a `SOURCE.md` |

Each research file marks its sources as **verified** (opened during research), **search-only**, or **general knowledge**. Treat search-only and general-knowledge claims as unconfirmed.

## Key takeaways

**Mechanics to borrow (as genre conventions)**
- Core loop: move the cannon to line up with gates, fire units, units multiply through gates, fight enemy mobs, hit the enemy base a set number of times (verified). 1-for-1 combat is our implementation choice, not a sourced rule.
- Gates: multiplicative (x2/x3/x4) and additive (+1/+2/+4), moving gates, speed pads (verified). Order matters: +2 then x3 turns 10 into 60. Subtractive gates in Mob Control are **unconfirmed**; Count Masters uses red gates.
- Special units: tougher "knight" mobs, giants fired from the cannon, champions with abilities that break through to the base (verified). How they are charged or triggered was not found.
- Classic gate-runner levels last about 30 s (verified, PocketGamer). Mob Control's own level length is unconfirmed. Supersonic's guidance: challenge rises linearly, rewards grow exponentially.
- See section 4 of `01-…` for ways to stand out: visible gate math, a different finale, units that react to gate types, shareable seeds.

**Is there code online?**
- **None of these searches found a permissively licensed three.js clone.** The closest three.js repos (e.g. `Kyree-Yang/zombie-gate-runner`, which uses vertex animation textures (VAT), and `Coderx838/CrowdRunner`) have no code license in their repo, README or package.json, so look but don't copy.
- Worth reading, all MIT, in `code/`:
  - `crowd-cannon/`: vanilla JS canvas, single `game.js`, 160 KB. **The best logic reference.** It has gates, walls, enemy bases with HP, a champion, cannon types and an upgrade shop, and maps directly onto our design.
  - `THREE.js-Crowd-Animation/`: three.js boids crowd demo (2020, old three.js build).
  - `CountMaster-EnsarBalik/`: Unity C# Count Masters-style prototype (26 MB). Useful for gate and crowd-formation logic. Delete it if you don't need it.
- Larger MIT Unity clones are listed but not cloned (e.g. `satas20/MobControl-Clone`).

**Art (all CC0, no attribution needed)**

| Role | Pack |
|---|---|
| Crowd unit (cheap, animated) | `kaykit-character-animations`: a 6-bone, rigid-part character with 30 clips (Run, Walk, Attack(1h), Shoot, Defeat, Cheer…). Ideal for crowds |
| Crowd unit (cheap, static) | `kenney-mini-characters`, animated in code with bob and lean |
| Giant / champion / boss | `kaykit-adventurers`: Knight, Barbarian, Mage, Rogue. Full rig with **76 embedded clips** (Running_A, 1H/2H melee attacks, Death, Cheer…). Scale up for a giant. This is a **different skeleton** from the animations pack, so the clips don't transfer between them |
| Cannon | `kenney-tower-defense-kit` (`weapon-cannon`, `weapon-turret`, cannonball) |
| Enemy base, walls, gate frames | `kenney-castle-kit`, `kenney-tower-defense-kit` |
| Environment | Tower defense and castle kits (ground, trees, rocks) |
| VFX | `kenney-particle-pack` (smoke, spark, flame, muzzle) |
| UI + fonts | `kenney-ui-pack` (buttons, panels, bars, Kenney Future font, click sounds) |

Gaps: no coin, gem or heart icons, no gameplay sound effects, no dedicated giant model. The Quaternius packs (good animated characters) are hosted on Google Drive and must be downloaded by hand. Kenney "Audio" packs are a good next download.

**Recommended tech approach** (from `04-…`)
- three.js **r187** (latest, 2026-10-30) with Vite. WebGLRenderer by default; WebGPURenderer is optional and falls back to WebGL 2.
- One `InstancedMesh` per unit type, unit state in typed arrays (SoA), bob or squash done in the shader instead of skinned animation. Use VAT or baked animation only if real animation is needed for hundreds of units.
- No physics engine. Lane movement, a spatial hash for neighbours, 1-for-1 annihilation, and gate crossing tests that compare a unit's position in the previous and current frame.
- Fixed 60 Hz simulation step, object pools, blob shadows, pixel ratio capped at 2, pointer capture plus `touch-action: none` for drag-to-aim, audio unlocked on the first tap (iOS).
- Watch out: frustum culling on an `InstancedMesh` needs `computeBoundingSphere()` after moving instances, or set `frustumCulled = false`.

## Caveats
- Some three.js API details and Mob Control's exact controls and gate rules came from search snippets or general knowledge, not from opened pages. Each file flags these.
- Downloaded assets and cloned code are untrusted third-party files. Nothing from them has been run or built.
