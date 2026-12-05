# 02 - Open-source code for a Mob Control / crowd-runner clone (three.js)

Research date: 2026-12-05. Method: `gh search repos` (12 + 8 queries), `gh repo view` on every repo named below, WebSearch (4 queries), WebFetch on the three.js forum post and the boids demo repo.

Verification key: **verified** = seen via `gh repo view` or WebFetch this session. **search-only** = seen only in search result snippets (none listed as recommendations below).

Licence key: **MIT** = reusable with attribution. **none** = no LICENSE in GitHub metadata, so NOT reusable (read for ideas only, do not copy code or assets).

## Bottom line

- There is **no permissively licensed three.js Mob Control or Count Masters clone** in the search results. Every three.js crowd/gate-runner repo found has no licence.
- The best mechanics reference is **pippopoppi/crowd-cannon** (MIT, vanilla JS canvas, ×2/×3/×4 gates, walls with gaps, enemy bases). It is not three.js, but its game logic maps directly onto Mob Control.
- For crowd rendering in three.js, the usable sources are the forum post (technique, no code) and the MIT boids demo. The unlicensed three.js repos are useful only to see what others attempted.

## Ranked table

| Rank | Repo | Lang / engine | Licence | Stars | Last push | Verified | Cloned |
|---|---|---|---|---|---|---|---|
| 1 | [pippopoppi/crowd-cannon](https://github.com/pippopoppi/crowd-cannon) | JavaScript, HTML5 canvas | MIT | 0 | 2026-10-14 | verified (gh) | yes |
| 2 | [pippopoppi/crowd-cannon-lanes](https://github.com/pippopoppi/crowd-cannon-lanes) | JavaScript | MIT | 0 | 2026-10-14 | verified (gh) | no |
| 3 | [EnsarBalik/CountMaster-EnsarBalik](https://github.com/EnsarBalik/CountMaster-EnsarBalik) | Unity C# | MIT | 1 | 2022-08-19 | verified (gh) | yes |
| 4 | [LuluDavid/THREE.js-Crowd-Animation](https://github.com/LuluDavid/THREE.js-Crowd-Animation) | three.js, plain JS | MIT | 12 | 2020-06-02 | verified (gh, WebFetch) | yes |
| 5 | [Insality/crowd-runner-defold](https://github.com/Insality/crowd-runner-defold) | Defold, Lua | MIT | 22 | 2024-07-30 | verified (gh) | no (about 20 MB) |
| 6 | [satas20/MobControl-Clone](https://github.com/satas20/MobControl-Clone) | Unity C# | MIT | 14 | 2023-05-08 | verified (gh) | no (about 93 MB) |
| 7 | [5ubh4d45/CountMasters_Prototype](https://github.com/5ubh4d45/CountMasters_Prototype) | Unity | MIT | 4 | 2022-03-15 | verified (gh) | no (about 9 MB) |
| 8 | [Mahsum-Altun/Mob-control-clone](https://github.com/Mahsum-Altun/Mob-control-clone) | Unity C# | MIT | 0 | 2024-09-12 | verified (gh) | no (about 168 MB) |
| 9 | [Frank-Sip/RallyRush](https://github.com/Frank-Sip/RallyRush) | Unity C# ("Crowd Runner") | MIT | 0 | 2026-10-22 | verified (gh) | no (about 84 MB) |
| 10 | [crowdedjs/examples](https://github.com/crowdedjs/examples) | JavaScript, crowd sim engine | MIT | 2 | 2022-05-12 | verified (gh) | no (about 332 MB) |
| 11 | [Kyree-Yang/zombie-gate-runner](https://github.com/Kyree-Yang/zombie-gate-runner) | three.js + TypeScript, VAT crowd | **none** | 2 | 2026-08-30 | verified (gh) | no (not reusable) |
| 12 | [Coderx838/CrowdRunner](https://github.com/Coderx838/CrowdRunner) | three.js, JavaScript, instancing | **none** | 0 | 2026-08-30 | verified (gh) | no (not reusable) |
| 13 | [onur-kantar/Count-Master-Clone-Game](https://github.com/onur-kantar/Count-Master-Clone-Game) | Unity C# | **none** | 23 | 2021-08-26 | verified (gh) | no (not reusable) |
| 14 | [lambtoken/mobs](https://github.com/lambtoken/mobs) | three.js, JavaScript | **none** | 0 | 2025-07-13 | verified (gh) | no (not reusable) |
| 15 | [mnursey/Boids-ThreeJS](https://github.com/mnursey/Boids-ThreeJS) | three.js, JavaScript | **none** | 0 | 2023-04-28 | verified (gh) | no (not reusable) |
| 16 | [Leroks/mob-control-clone](https://github.com/Leroks/mob-control-clone) | Unity C# | **none** | 1 | 2025-04-28 | verified (gh) | no (not reusable) |
| 17 | [VedatTaskin/MobControl](https://github.com/VedatTaskin/MobControl) | Unity C# | **none** | 0 | 2021-11-15 | verified (gh) | no (not reusable) |

Ranking rule: relevance to Mob Control mechanics first, then three.js relevance, then licence. Unlicensed repos rank below licensed ones even when they are closer to three.js.

## Per-repo notes

**1. pippopoppi/crowd-cannon (MIT, JS).** Best match for the genre. A tiny mobile-first canvas game: drag a cannon, fire a stream of soldiers, route them through ×2/×3/×4 gates and red ÷2 gates, fight enemy soldiers, destroy enemy bases. Also has walls with narrow gaps, moving gates, trap gates, timed waves, champions, and a shop. Single `game.js` (about 857 lines) plus `index.html`, no build step. Reusable: gate and multiplier layout generator (`makeLevel`), crowd collision via a spatial grid (`buildGrid`/`forNear`), touch-drag cannon, procedural levels. Not three.js, so port the logic and the rendering separately.

**2. pippopoppi/crowd-cannon-lanes (MIT, JS).** Sibling project: a lane-based crowd battler with multiplier cards and prize crates. Useful for a lane-select variant of the mechanic. Not cloned (cap of three).

**3. EnsarBalik/CountMaster-EnsarBalik (MIT, Unity C#).** Count Masters clone, a 2022 prototype with 1 star. Scripts include `Player/PlayerController.cs`, `PlayerCreator.cs`, `PlayerWall.cs`, `Obstacle.cs`, `Enemy/Enemy.cs`, `EnemyCreator.cs`, `Finish.cs`, `GameManager.cs`, `Camera/CameraKontroller.cs`. Reusable: the core loop of a crowd that spawns, merges with gates, and fights an enemy group at a finish line. Read for logic only.

**4. LuluDavid/THREE.js-Crowd-Animation (MIT, three.js).** A flocking (boids) demo: moths steer to chase a light, with priorities for avoidance, pursuit, separation, alignment, and cohesion. Files: `main.html`, `helperFns.js`, bundled `three.min.js`. Reusable: the boid steering code as a starting point for crowd spread or follow behaviour, and as a three.js reference. It is an old 2020 build (three.js bundled), so port rather than drop in.

**5. Insality/crowd-runner-defold (MIT, Defold/Lua).** A crowd runner with 22 stars, updated 2024. Not three.js and not cloned: at about 20 MB it fails the "small" rule. Good reference for runner-specific design (lane runs, crowd count scaling).

**6. satas20/MobControl-Clone (MIT, Unity C#).** The most-starred Mob Control clone with a licence, but about 93 MB. Not cloned. Read via GitHub browsing if you need Mob Control rules (gate types and crowd counts).

**7-9.** Unity Count Masters / Mob Control clones with MIT licences (5ubh4d45, Mahsum-Altun, Frank-Sip). All too large to clone; useful only by browsing on GitHub.

**10. crowdedjs/examples (MIT, JS).** A threaded browser crowd-simulation engine. About 332 MB of examples, so not cloned. Useful as a reference for large-crowd simulation, not for a game.

**11-17. Unlicensed (none).** Do NOT copy code or assets from these. Reading them for ideas is fine.
- **Kyree-Yang/zombie-gate-runner**: closest three.js gate-runner (crowd gates plus VAT vertex-animation for hundreds of characters on a few draw calls). Strongest three.js reference of the unlicensed group; ask the author about a licence before any reuse.
- **Coderx838/CrowdRunner**: three.js, built to test large crowds with instancing and procedural audio.
- **lambtoken/mobs**: a three.js exercise, mob selection and movement. Little game logic.
- **onur-kantar/Count-Master-Clone-Game** (23 stars, Unity), **Leroks/mob-control-clone**, **VedatTaskin/MobControl**: Unity Mob Control / Count Masters clones with no licence.

## Web and forum findings (no reusable code)

- **three.js forum: "One Draw Call, Massive Crowd - Performance Engineering in Three.js"** (https://discourse.threejs.org/t/one-draw-call-massive-crowd-performance-engineering-in-three-js/89928). Verified via WebFetch. Technique: one merged geometry in a single InstancedMesh, colours and flags packed into instance attributes, distance-based LOD in the vertex shader, update work spread across frames, procedural details in the shader. The author reports 240 FPS at up to 100k characters. The post links only a CodePen demo (https://codepen.io/the-red-reddington/full/xbONrJX), which I did NOT fetch, so it is unverified and its licence is unknown. This is the best source for the crowd-rendering approach.
- **Animated instanced skinned crowds**: the forum and a DEV Community article say standard InstancedMesh does not support animated skeletons. The usual workaround is an instanced skinned mesh or baked vertex animation (VAT, as in Kyree-Yang's repo). Search-only; no repo verified here.
- **Itch.io and CodePen**: no itch.io page with mob control, gates, and downloadable source was found. The Mob Control web version (agame.com) and Mob Rush (CrazyGames) are playable only, with no source. No CodePen Count Masters clone was found. These are search-only and not recommended.
- **Mob Control three.js search** (WebSearch): no three.js clone with gates or multipliers turned up. The closest was lambtoken/mobs, which is unlicensed.

## Cloned locally

All under `/data/python/game/swarmgate/knowledge/code/`. Shallow clone (`--depth 1`), `.git` removed, LICENSE file present in each and confirmed MIT. Read only: nothing was run, built, or installed.

| Folder | Source | Licence | Size on disk | Why |
|---|---|---|---|---|
| `code/crowd-cannon/` | https://github.com/pippopoppi/crowd-cannon | MIT (Pippo Poppi Games, 2026) | 160 KB | Gate and crowd mechanics in JS |
| `code/THREE.js-Crowd-Animation/` | https://github.com/LuluDavid/THREE.js-Crowd-Animation | MIT (Lucien David, 2020) | 2.2 MB | three.js boids / crowd steering |
| `code/CountMaster-EnsarBalik/` | https://github.com/EnsarBalik/CountMaster-EnsarBalik | MIT (Ensar Balik, 2022) | 26 MB | Count Masters crowd logic (Unity C#) |

Note on the third clone: the GitHub API listed it at about 6 MB, but it has Unity project settings and scene files, so it is 26 MB on disk. It is the largest of the three, and a candidate for removal if disk space matters. Only the `Assets/Scripts/` folder is needed.

## Failures and gaps

- `gh search repos` with `--json primaryLanguage` failed (that field is not supported). I re-ran with `--json language`, and all searches then worked.
- Nothing in the GitHub or web searches was an open, licensed three.js Mob Control or Count Masters clone. This is a real gap: the mechanics must come from the MIT JavaScript (crowd-cannon) and the three.js rendering technique, not from a ready three.js project.
- The CodePen demo linked from the forum post was not fetched, so it is unverified.
