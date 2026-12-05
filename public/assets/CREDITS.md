# Asset credits

Every file in `public/assets/` is **CC0 1.0 Universal** (public domain). No attribution is required; credit is given with thanks.

| Folder | Pack | Author | Source |
|---|---|---|---|
| `td/` | Tower Defense Kit | Kenney | https://kenney.nl/assets/tower-defense-kit |
| `castle/` | Castle Kit | Kenney | https://kenney.nl/assets/castle-kit |
| `units/grunt.glb` (= `character-male-a.glb`), `units/Textures/` | Mini Characters | Kenney | https://kenney.nl/assets/mini-characters |
| `units/knight.glb` (= `Knight.glb`) | KayKit Character Pack: Adventurers | Kay Lousberg | https://kaylousberg.itch.io/kaykit-adventurers |
| `fx/` | Particle Pack | Kenney | https://kenney.nl/assets/particle-pack |
| `fonts/` (Kenney Future, Kenney Future Narrow) | UI Pack | Kenney | https://kenney.nl/assets/ui-pack |

## Notes for builders
- Kenney GLBs load their texture from `Textures/colormap.png` next to the model, so keep each folder's `Textures/` with its models.
- `units/knight.glb` has its texture embedded, 6,952 triangles, one skin and 76 clips (including `Running_A`).
- `units/grunt.glb` is 771 triangles (skinned, 32 clips), which is over the 500-triangle budget in PLAN §7. T5 should use the procedural "sprout" fallback mesh for crowds; the GLB stays available for M4.
