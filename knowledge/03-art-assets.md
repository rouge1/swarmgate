# 03 - Art Assets (downloaded free packs)

Downloaded 2026-12-05 into `knowledge/assets/<pack>/`. Each pack folder has its own `SOURCE.md` (source page, download link, license, author, contents). All downloaded packs are CC0 (public domain); no attribution is required, though crediting the authors is appreciated.

Total on disk: about 104 MB (8 packs). Zips were deleted after unzip.

## 1. Downloaded packs

| Folder | Contents | Format | License | Source URL | Size |
|---|---|---|---|---|---|
| `kenney-tower-defense-kit/` | ~160 low-poly tower defense models: tiles, paths, slopes, rivers, spawn tiles, trees, rocks, crystals, turrets/cannon weapons, cannonball ammo, round and square tower parts | GLB, FBX, OBJ+MTL, PNG textures | CC0 1.0 | https://kenney.nl/assets/tower-defense-kit | 18 MB |
| `kenney-castle-kit/` | ~76 castle models: square and hex towers, walls, wall corners, gates (`gate`, `metal-gate`, `wall-narrow-gate`), doorways, bridges, stairs, siege engines (ballista, catapult, ram, trebuchet, siege tower), banners, rocks, trees | GLB, FBX, OBJ+MTL, PNG textures | CC0 1.0 | https://kenney.nl/assets/castle-kit | 7.6 MB |
| `kenney-blaster-kit/` | ~40 low-poly sci-fi blaster weapons, scopes, clips, grenades, bullets, crates, target dummies, smoke puff | GLB, FBX, OBJ+MTL, PNG textures | CC0 1.0 | https://kenney.nl/assets/blaster-kit | 4.9 MB |
| `kenney-particle-pack/` | ~190 PNG particle sprites: smoke, spark, flame/fire, muzzle flash, star, flare, dirt, trace, magic, scorch (transparent and black-background variants) | PNG (plus a Unity sample, not used) | CC0 1.0 | https://kenney.nl/assets/particle-pack | 15 MB |
| `kenney-ui-pack/` | ~870 PNG + ~430 SVG UI elements (buttons, panels, bars, arrows, checkboxes, sliders, star icons), 6 OGG UI click/tap sounds, 2 TTF fonts (Kenney Future, Kenney Future Narrow) | PNG, SVG, OGG, TTF | CC0 1.0 | https://kenney.nl/assets/ui-pack | 5.5 MB |
| `kenney-mini-characters/` | ~43 low-poly humanoids (male a-g, female a-f, soldier, knight, raider, zombie, robot, alien, worker) plus weapons and shields. STATIC, no rig, no animations | GLB, FBX, OBJ+MTL, PNG textures | CC0 1.0 | https://kenney.nl/assets/mini-characters | 23 MB |
| `kaykit-adventurers/` | 5 rigged, textured fantasy characters: Barbarian, Knight, Mage, Rogue, Rogue_Hooded | GLB, GLTF+BIN, PNG textures | CC0 1.0 | https://kaylousberg.itch.io/kaykit-adventurers (files from GitHub mirror https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0) | 19 MB |
| `kaykit-character-animations/` | Shared animation library for the KayKit rig (`KayKit_AnimatedCharacter_v1.2.glb` plus FBX/GLTF): Idle, Walk, Run, Jump, Roll, Dash, Attack(1h), AttackCombo, HeavyAttack, Block, Shoot, Throw, Cheer, Defeat, and more. Also a few prop models | GLB, GLTF, FBX | CC0 1.0 | https://opengameart.org/content/kaykit-character-animations (also https://kaylousberg.itch.io/kaykit-character-animations) | 12 MB |

Gaps still open after this batch:
- No coin, gem, or heart icons (the UI pack has only star and generic shapes).
- No gunfire, explosion, or crowd sound effects (the UI pack has 6 UI click/tap sounds only).
- No dedicated giant or champion model (scale up a KayKit character, or source one from the candidates below).

## 2. Candidates found but NOT downloaded

| Candidate | What it offers | License | URL | Status / note |
|---|---|---|---|---|
| Quaternius animated character packs (Animated Men, Animated Man, Animated Woman, Animated Robot, Animated Mech, Animated Tanks, Animated Zombie, Animated Monster) | Rigged, animated low-poly characters and mechs (FBX, OBJ, Blend). Good for a bigger or champion unit | CC0 (stated on each pack page) | https://quaternius.com/packs/animatedmen.html | Download is a Google Drive folder, not curl-able. Page fetched and license confirmed. Other pages: https://quaternius.com/packs/animatedman.html, https://quaternius.com/packs/animatedwoman.html, https://quaternius.com/packs/animatedmech.html |
| Quaternius Medieval Village / Modular Castle / Buildings packs | Castle, base, and village building kit (alternative to Kenney Castle) | CC0 (per Quaternius site) | https://quaternius.com/packs/medievalvillagemegakit.html, https://quaternius.com/packs/modularmedievalbuildings.html | Not fetched past the index; same Google Drive download issue expected |
| KayKit Skeletons | Rigged skeleton characters (enemy or unit variety) | Not verified this session (KayKit packs are CC0; check the itch page) | https://kaylousberg.itch.io/kaykit-skeletons | Listed on the KayKit itch index only |
| KayKit Medieval Builder Pack | Medieval building and prop kit | Not verified this session | https://kaylousberg.itch.io/kaykit-medieval-builder-pack | Listed on the KayKit itch index only |
| three.js examples glTF models (Soldier.glb, RobotExpressive/) | Rigged, animated test characters (run, attack-like clips) | Per-file license NOT verified; check each model before use (MIT applies to the repo code, not necessarily the assets) | https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf | Directory confirmed reachable this session. Not downloaded |
| Kenney Audio category | Free CC0 sound effects (for SFX such as gunfire, explosions, coins) | CC0 (Kenney standard) | https://kenney.nl/assets/category:Audio | Category page reachable; individual packs not downloaded or checked |

## 3. Fit by game role

- **Unit (small crowd soldier):** `kaykit-character-animations/Animations/gltf/KayKit_AnimatedCharacter_v1.2.glb` is a simple 6-bone, rigid-part character (Body, Head, arms, hand slots) with 30 clips (Run, Walk, Attack(1h), Shoot, Idle, Defeat, Cheer…). Cheap enough for crowds. Tint per gate tier. `kenney-mini-characters` is a static fallback (fake run and attack in code). *(Corrected after the agent's run: verified by parsing the GLB.)*
- **Giant / champion:** `kaykit-adventurers` Characters/gltf/{Knight,Barbarian,Mage,Rogue,Rogue_Hooded}.glb. Each has a 41-bone rig with 76 embedded clips (Running_A/B, 1H/2H melee, Death_A/B, Cheer…). Scale one up for a giant. **Different skeleton** from the animations pack, so the clips don't transfer between them. *(Corrected: verified by parsing the GLB.)* Quaternius Animated Man/Robot remains a candidate.
- **Cannon / turret:** `kenney-tower-defense-kit` has `weapon-cannon`, `weapon-turret`, and `weapon-ammo-cannonball`, which map directly to the cannon and its ammunition. `kenney-blaster-kit` has barrels, scopes, and grenades for extra detail.
- **Enemy base / tower:** `kenney-castle-kit` (`tower-square-*`, `tower-hexagon-*`, `tower-top`) and `kenney-tower-defense-kit` (`tower-round-*`, `tower-square-*`) for the enemy tower or base.
- **Walls:** `kenney-castle-kit` (`wall`, `wall-half`, `wall-corner`, `wall-narrow`). Tower Defense Kit also has wall-like path tiles.
- **Gates (multiplier gates):** `kenney-castle-kit` has `gate`, `metal-gate`, `wall-narrow-gate`, and `wall-doorway` as physical frames. Put the multiplier label on top with `kenney-ui-pack` text or a canvas sprite (the UI pack has no label art).
- **Environment (ground, trees, rocks, fences):** `kenney-tower-defense-kit` (ground tiles, `detail-tree`, `detail-rocks`, `detail-crystal`, snow variants) and `kenney-castle-kit` (`ground`, `ground-hills`, `tree-*`, `rocks-*`). No fence model found yet.
- **UI (buttons, panels, bars, icons):** `kenney-ui-pack` (PNG/SVG buttons, panels, progress bars, star icons). Coins, gems, and hearts must come from another source.
- **VFX (smoke, sparks, explosion, muzzle):** `kenney-particle-pack` (smoke, spark, flame, muzzle, star, flare sprites). Use as billboard sprites in three.js.
- **Fonts:** `kenney-ui-pack/Font/` (Kenney Future, Kenney Future Narrow), both CC0.
- **Sound:** `kenney-ui-pack/Sounds/` (6 click and tap OGG files) for UI feedback only. Gunfire, explosion, and coin sounds still need a pack (see Kenney Audio candidate).

## 4. Failed downloads and dead ends

- **Quaternius packs (all):** the download is a Google Drive folder (`https://drive.google.com/drive/folders/17LibivOaUidsQhSkcxP3YYvDr0n7wIwu`), which curl cannot download reliably. Not downloaded.
- **Kenney `animated-characters-1`:** Kenney download resolver returned "not found" (`https://kenney.nl/assets/animated-characters-1`). Not downloaded. Other guessed slugs (`mini-characters-1`, `mini-characters-2`, `animated-characters`, `animated-characters-2`/`-3`) were also not found by the resolver.
- **Kenney direct curl without a browser user agent:** returned 403. Worked with a browser user agent and the page's own download-link resolver, which requires the asset-page cookies and Referer.
- **KayKit direct itch download:** not attempted. Itch's free download needs JS-rendered upload ids; the GitHub mirror and the OpenGameArt zip were used instead.
- **Zip cleanup:** the `rm` on `pack.zip` was blocked once by a safety check because of a shell-variable path. Re-run with literal paths; all zips are now removed.
