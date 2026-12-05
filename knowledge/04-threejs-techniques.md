# Three.js Techniques for an Original Crowd/Cannon Mobile Game

Scope: a lane-based shooter where a cannon fires hundreds to thousands of small units forward, gates multiply the crowd (x2, x3, +10), units fight enemy units, and the crowd attacks an enemy base. Target: mobile web (iOS Safari, mid-range Android).

Source legend used below:
- **[verified]**: fetched during this session, content returned.
- **[fetched, no content]**: fetched during this session, but the server returned only navigation or a non-content page. Treat as unconfirmed.
- **[search-only]**: appeared in search results this session; the page itself was not fetched.
- **[general knowledge]**: not checked against a source this session. Verify before relying on it.

---

## 0. Version and baseline

- Latest three.js release is **r187** (published 2026-10-30). Previous: r186 (2026-09-24), r185 (2026-07-01). Checked with `gh release list -R mrdoob/three.js --limit 3`. **[verified]**
- Pin an exact minor version (for example `three@0.187.x` or `"three": "~0.187.0"`) and read the migration notes before upgrading. r187 notes say code deprecated in r177 was removed, and some `setAnimationLoop` and pixel-ratio behaviour changed. **[verified: https://github.com/mrdoob/three.js/releases/tag/r187]**

r187 release-note items relevant to this project **[verified: same URL]**:
- InstancedMesh: instanced meshes can share node builds via `referenceAttribute()`; shader reuse and colour-change detection were fixed.
- BatchedMesh: sort corruption, draw ranges after `setGeometrySize()`, and a previous-matrix memory leak were fixed.
- Renderer: the internal animation loop now starts on first use, and `setAnimationLoop(null)` no longer starts it. Pixel ratio is applied to the canvas only in `setViewport()` and `setScissor()`. Check the 186→187 migration guide linked from the release page.
- `WebGPURenderer` throws if `count` and `dispatchSize` are used together.

---

## 1. Rendering hundreds to thousands of units

### 1.1 Recommended default: one InstancedMesh per unit type

A single `InstancedMesh` draws N copies of one geometry with one material in one draw call. For a crowd where every unit shares a mesh, this is the baseline to beat.

Facts from the three.js docs/forum (search-only for the exact text; the docs page itself returned only navigation **[fetched, no content]**: https://threejs.org/docs/#api/en/objects/InstancedMesh):
- Constructor: `new THREE.InstancedMesh(geometry, material, count)`.
- Per-instance transforms via `setMatrixAt(i, matrix)`; per-instance colour via `setColorAt(i, color)` (creates `instanceColor` on first call).
- After changing data: `mesh.instanceMatrix.needsUpdate = true`, and `instanceColor.needsUpdate = true` if used.
- Set `mesh.count` to the number of live instances; you can keep a larger allocated capacity and draw only the live prefix.

Also from the three.js manual **[fetched, no content]**: https://threejs.org/manual/#en/optimize-lots-of-objects. The same guidance (merge static geometry, prefer InstancedMesh for repeated geometry+material, draw calls are the cost) is general knowledge and is the reason this approach is standard.

### 1.2 Frustum culling caveat (important)

- `InstancedMesh` culls against a single bounding sphere for the whole mesh, not per instance. If that sphere is stale or unset, the whole crowd can disappear or be culled wrongly. **[search-only: https://discourse.threejs.org/t/how-to-do-frustum-culling-with-instancedmesh/22633]**
- Recommended handling per search results: call `mesh.computeBoundingSphere()` after updating instance matrices, or set `mesh.frustumCulled = false` (simplest, costs some draw work). A forum thread also reports the constructor no longer forces `frustumCulled = false`, so recomputing matters. **[search-only: https://discourse.threejs.org/t/how-to-do-frustum-culling-with-instancedmesh/22633/6, and the related "instance-mesh-culling" thread]**
- Per-instance culling is not in core three.js as far as these sources show. Third-party `@three.ez/instanced-mesh` (InstancedMesh2) provides per-instance culling, LOD, optional BVH, and per-instance visibility. **[verified: https://github.com/agargaro/instanced-mesh]** Its README says per-instance culling is on by default and linear culling works best when geometry is centred. Its compatible three.js versions were not stated on the page (not verified).

For a lane game the crowd is usually inside a narrow, camera-facing region. Setting `frustumCulled = false` on the crowd mesh is often the pragmatic answer; measure first.

### 1.3 BatchedMesh

`BatchedMesh` lets you put many different geometries in one batch, each with per-instance matrices/colours/visibility, and draw them in one call. Useful for mixed unit types (infantry, shielded, archer) sharing a material.

- API shape (from the three.js docs, **[fetched, no content]**: https://threejs.org/docs/#api/en/objects/BatchedMesh; method names from general knowledge, verify): `new BatchedMesh(maxGeometryCount, maxVertexCount, maxIndexCount, material)`, `addGeometry(geometry)`, `addInstance(geometryId)`, `setMatrixAt`, `setColorAt`, `setVisibleAt`.
- Capacity is fixed at construction, so size it up front.
- r187 fixed several BatchedMesh bugs (sort corruption, draw ranges after `setGeometrySize()`, a matrix memory leak). **[verified: r187 release notes]**
- Use it when you need several unit *meshes* in one draw; otherwise a plain InstancedMesh per type is simpler.

### 1.4 Animated instancing

Three approaches, cheapest first.

**a) Procedural animation in the vertex shader or on the CPU (recommended for v1).** Bob, squash, and stride can be driven by a per-instance phase value and time. No skeleton, no per-unit bone updates. Options:
- CPU: update each instance's scale/position from `phase` each frame (costly at 2k+ units, but cheap enough at a few thousand with typed arrays).
- GPU: store `phase` in an `InstancedBufferAttribute` and use `onBeforeCompile` to add `sin(time*freq + phase)` to the vertex position. Shader-side is faster for thousands of units.

Stylised "blob" units (a capsule or low-poly body with bob and squash) look good and avoid skinning entirely.

**b) Vertex Animation Textures (VAT).** Bake per-frame vertex positions (or bone matrices) of a baked clip into a float texture; the vertex shader samples it by frame index, and each instance carries a frame offset. This is the standard way to get skeletal-looking crowd animation at large counts. Three.js has no official VAT helper; the forum shows it is done by hand. **[search-only: https://discourse.threejs.org/t/instancedmesh-animations-like-with-skinnedmesh/12388 (InstancedMesh does not do skeletal animation natively; suggests baking frames to a texture); https://discourse.threejs.org/t/instancedmesh-animations-like-with-skinnedmesh/12388/18]** Search results for a maintained three.js VAT library returned nothing current; I did not confirm one exists. Treat VAT as a custom build. Mentioned tool for baking from Blender/UE: none verified.

**c) Instanced skinned meshes.** InstancedMesh2 has `initSkeleton(skeleton)` and `setBonesAt(index)` for per-instance skeletal animation. **[verified: https://github.com/agargaro/instanced-mesh]** Costs CPU per instance per frame; fine for a few hundred animated units, not for thousands.

**Reference for scale:** a three.js forum post reports a single-draw-call crowd with sub-2 ms GPU time up to 100k "people", using a merged geometry, per-vertex part IDs, packed instance attributes, procedural eyes/stripes, shader-side LOD, and caching trig work. Numbers are from one author's machine, not a benchmark. **[verified: https://discourse.threejs.org/t/one-draw-call-massive-crowd-performance-engineering-in-three-js/89928]** Useful pattern for us: put part/limb variation into shader logic, not separate meshes.

Recommendation for this game: **procedural bob/squash in a custom shader on one InstancedMesh per unit type**. Add VAT only if the art needs real walk cycles.

### 1.5 LOD and impostors

- **LOD:** At this game's scale the cheapest win is a lower-poly geometry for far or off-screen units, or dropping the body detail entirely in the shader. InstancedMesh2 has `addLOD(geometry, material, distance)` and shadow LOD. **[verified: InstancedMesh2 README]** Core three.js `THREE.LOD` works per object, not per instance.
- **Impostors / sprites:** Camera-facing quads (billboards) with a texture atlas, or a point/sprite-based crowd, are the cheapest per-unit option. Use them for distant or tiny units. A forum thread covers billboarding instanced meshes **[search-only: https://discourse.threejs.org/t/instancedmesh-implement-billboard/29354]**.
- A top-down or fixed-angle lane camera means the visible side of a unit barely changes, so a sprite or quad impostor is viable for most units. Verify the look on device first.

### 1.6 Typed arrays and instance writes

Write per-instance matrices directly into `mesh.instanceMatrix.array` for speed, or use a dummy `Object3D` and `setMatrixAt` for readability. Direct writes skip per-instance object work.

---

## 2. Crowd movement, collision, and combat

### 2.1 Lane-based movement (default)

Units do not need a physics engine. Model each unit as a point with a lane `x` and a forward `z` position. Movement is `z += speed * dt`, with `x` nudged toward a target lane offset. Spread units across a lane width with a small random offset per unit, then add a separation force to avoid overlap.

### 2.2 Separation / boids

Keep the boids part minimal: separation only (push units apart when within a radius), plus a clamp to the lane width. Alignment and cohesion add cost and rarely read well for a lane shooter. Use the spatial hash (2.3) to make neighbour queries O(n) per frame instead of O(n²).

### 2.3 Spatial hash grid

A uniform grid keyed by cell coordinates. Rebuild each frame (cheap for a few thousand units) rather than maintaining it incrementally.

```ts
// Spatial hash over (x, z). Rebuilt each frame from SoA arrays.
export class SpatialHash {
  cell: number;
  buckets = new Map<number, number[]>(); // key -> unit indices

  constructor(cellSize: number) { this.cell = cellSize; }

  private key(cx: number, cz: number): number {
    // pack two signed cell coords into one number (safe up to 2^26 cells per axis)
    return (cx + 0x2000000) * 0x4000000 + (cz + 0x2000000);
  }

  clear() { this.buckets.clear(); }

  insert(i: number, x: number, z: number) {
    const k = this.key(Math.floor(x / this.cell), Math.floor(z / this.cell));
    let b = this.buckets.get(k);
    if (!b) this.buckets.set(k, (b = []));
    b.push(i);
  }

  // Visit every unit index in the 3x3 cell neighbourhood of (x, z).
  query(x: number, z: number, cb: (i: number) => void) {
    const cx = Math.floor(x / this.cell), cz = Math.floor(z / this.cell);
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const b = this.buckets.get(this.key(cx + dx, cz + dz));
        if (b) for (const i of b) cb(i);
      }
  }
}
```

Notes: pick `cellSize` >= the largest interaction radius so a 3x3 query is sufficient. Allocating arrays per cell per frame creates GC churn; for a tight loop, use a counting-sort style grid (`cellStart` Int32Array + `sorted` Int32Array) instead. General knowledge; the Map version above is for clarity.

### 2.4 Unit-vs-unit combat (pairwise annihilation)

A 1-for-1 model: when an enemy pair is within `hitRadius`, both die. This avoids HP bookkeeping and reads clearly on screen.

```ts
// Each frame, after movement and rebuilding the hash.
// Units are in SoA arrays; alive[i] = 0 means dead (swap-removed later).
function resolveCombat(u: Units, hash: SpatialHash, hitR: number) {
  const r2 = hitR * hitR;
  for (let i = 0; i < u.count; i++) {
    if (!u.alive[i]) continue;
    hash.query(u.x[i], u.z[i], (j) => {
      if (j <= i || !u.alive[i] || !u.alive[j]) return;
      if (u.team[j] === u.team[i]) return;
      const dx = u.x[i] - u.x[j], dz = u.z[i] - u.z[j];
      if (dx * dx + dz * dz <= r2) { u.alive[i] = 0; u.alive[j] = 0; }
    });
  }
}
```

Sanity-check the rules with the designer: pure 1-for-1 means a 500-unit army and a 480-unit army leave 20 units. That is clean and easy to read; a damage/HP variant needs a per-unit `hp` array instead of `alive`.

### 2.5 Gate collision (AABB crossing)

Gates are thin axis-aligned boxes across the lane. A unit crosses a gate if its `z` went from below the gate plane to at or above it this frame, and its `x` is inside the gate's x range. Test the crossing, not containment, so fast units do not tunnel through a thin gate.

Per-unit `lastGate` prevents a unit from triggering the same gate twice (for example after being pushed back).

### 2.6 Physics engine: when needed

- **Not needed** for lane movement, separation, pairwise combat, or gate crossing. A physics engine adds cost and nondeterminism for no gameplay gain.
- **Useful for** debris, ragdolls, the cannonball, or the enemy base if it is a destructible physics object. Keep it to a handful of bodies.
- **Options:** cannon-es is a maintained fork of cannon.js; its README says it is maintained, but the releases section was empty on the page, so check the last release date before choosing it. **[verified: https://github.com/pmndrs/cannon-es (fetched; release date not confirmed)]**. Rapier (WASM) is the faster and more capable option; its JS repo is archived and merged into the main Rapier repo's `typescript` directory **[verified: https://github.com/dimforge/rapier.js (archived note)]**. Use the main Rapier repo for current packages. Install and API names are general knowledge; verify.

---

## 3. Game architecture

### 3.1 Fixed-timestep loop

Simulate at a fixed step (60 Hz or 30 Hz), render every frame with interpolation or none. This keeps gate and combat outcomes identical across devices.

```ts
const STEP = 1 / 60;
let acc = 0;
let last = performance.now();

function frame(now: number) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;        // clamp after tab switch / hitch (spiral-of-death guard)
  acc += dt;
  while (acc >= STEP) { simulate(STEP); acc -= STEP; }
  render(acc / STEP);              // alpha, for interpolation (optional)
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

The timestep pattern is general knowledge (Glenn Fiedler, "Fix Your Timestep" style). Not fetched this session.

### 3.2 ECS vs plain arrays

- **Plain structure-of-arrays (SoA) with typed arrays** is the right default for a few thousand homogeneous units: cache-friendly, zero allocation, trivial to write to `instanceMatrix`.
- **ECS libraries** (bitecs, miniplex) are worth it if there are many distinct entity types with varying components (gates, projectiles, towers, buffs, enemy AI). Bitecs is the performance-focused choice; miniplex is more ergonomic over plain objects. Both are general knowledge (not fetched this session); check current APIs.
- Hybrid works well: units in SoA, everything else as small objects or an ECS.

### 3.3 SoA layout for units

```ts
export class Units {
  readonly cap: number;
  count = 0;                              // live prefix length
  x: Float32Array; z: Float32Array;       // position on lane plane
  vz: Float32Array;                       // forward speed
  phase: Float32Array;                    // animation phase
  team: Uint8Array;                       // 0 = player, 1 = enemy
  alive: Uint8Array;                      // 0/1
  lastGate: Int16Array;                   // gate id last triggered (-1 none)
  constructor(cap: number) {
    this.cap = cap;
    this.x = new Float32Array(cap); this.z = new Float32Array(cap);
    this.vz = new Float32Array(cap); this.phase = new Float32Array(cap);
    this.team = new Uint8Array(cap); this.alive = new Uint8Array(cap);
    this.lastGate = new Int16Array(cap).fill(-1);
  }
  // Swap-remove: keeps 0..count-1 dense so the InstancedMesh draws only live units.
  remove(i: number) {
    const last = --this.count;
    if (i !== last) {
      this.x[i] = this.x[last]; this.z[i] = this.z[last];
      this.vz[i] = this.vz[last]; this.phase[i] = this.phase[last];
      this.team[i] = this.team[last]; this.alive[i] = this.alive[last];
      this.lastGate[i] = this.lastGate[last];
    }
  }
}
```

### 3.4 InstancedMesh update with SoA arrays

Write only live units each frame, then set `mesh.count`. Compose each instance matrix from position and a bob scale.

```ts
import { InstancedMesh, Object3D } from 'three';

const dummy = new Object3D();

export function syncCrowdMesh(mesh: InstancedMesh, u: Units, time: number) {
  for (let i = 0; i < u.count; i++) {
    const bob = Math.sin(time * 9 + u.phase[i]);         // procedural bob
    const squash = 1 + 0.08 * bob;
    dummy.position.set(u.x[i], 0.5 + 0.1 * Math.abs(bob), u.z[i]);
    dummy.scale.set(1 / squash, squash, 1 / squash);     // squash & stretch
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.count = u.count;
  mesh.instanceMatrix.needsUpdate = true;
  // Keep culling correct if you do not disable it:
  // mesh.computeBoundingSphere();
}
```

Notes:
- The procedural bob here is CPU-side. For thousands of units, move it into a vertex shader (1.4a).
- `mesh.count` must not exceed the `count` the mesh was constructed with (the allocated capacity); allocate `new InstancedMesh(geo, mat, u.cap)`.
- `Object3D` per-instance allocation is avoided because `dummy` is reused.

### 3.5 Object pooling

Preallocate `Units` at a capacity (for example 4096) and reuse slots: spawns take the first free slot at index `count++`; deaths use swap-remove (3.3). For particles and floating text, keep a pool of pre-created sprites or text meshes and recycle them, rather than creating and disposing objects during play.

---

## 4. Gate multiplication

Gates apply operations to the crowd: multiply (x2, x3) and add (+10). Two design choices matter:
- **Multiplicative gate:** each unit that crosses spawns `factor - 1` new units. Crowd growth is proportional, so 500 units through x2 becomes 1000 quickly.
- **Additive gate:** the gate adds a fixed count once, however many units cross. Implement it as a one-shot per gate, not per unit.

```ts
export interface Gate {
  id: number;
  minX: number; maxX: number; z: number;  // AABB across the lane at plane z
  kind: 'mul' | 'add';
  value: number;                           // factor for mul, count for add
  consumed: boolean;                       // used by 'add' (one-shot)
}

// Spawn at the crossing point with a small jitter so units do not stack.
function spawnNear(u: Units, x: number, z: number, n: number, gateId: number) {
  for (let k = 0; k < n && u.count < u.cap; k++) {
    const i = u.count++;
    u.x[i] = x + (Math.random() - 0.5) * 0.6;
    u.z[i] = z + Math.random() * 0.2;
    u.vz[i] = 0; u.phase[i] = Math.random() * Math.PI * 2;
    u.team[i] = 0; u.alive[i] = 1; u.lastGate[i] = gateId;
  }
}

export function applyGates(u: Units, prevZ: Float32Array, gates: Gate[]) {
  // prevZ holds each unit's z at the start of this simulation step.
  const n = u.count;                       // only units alive at step start can cross
  for (const g of gates) {
    for (let i = 0; i < n; i++) {
      if (!u.alive[i] || u.team[i] !== 0) continue;   // player units only
      if (u.lastGate[i] === g.id) continue;           // already triggered this gate
      const crossed = prevZ[i] < g.z && u.z[i] >= g.z;
      const inX = u.x[i] >= g.minX && u.x[i] <= g.maxX;
      if (!crossed || !inX) continue;
      u.lastGate[i] = g.id;

      if (g.kind === 'mul') {
        spawnNear(u, u.x[i], g.z, g.value - 1, g.id); // x2 -> +1 per crossing unit
      } else if (!g.consumed) {
        g.consumed = true;                              // +N once, from the first unit
        spawnNear(u, u.x[i], g.z, g.value, g.id);
      }
    }
  }
}
```

Caveats:
- Spawned units must be excluded from the crossing check for this step (the loop uses `n`, captured before spawning). Their `lastGate` is already set, so they do not retrigger.
- Capture `prevZ` before movement each step: `prevZ.set(u.z.subarray(0, u.count))`.
- For x2 with many units, the spawn count is `count * (factor - 1)`; cap it with a global unit limit (`u.cap`) so the frame budget holds.
- Gate placement and width should be authored in lane units. Use the same AABB for the visual and the logic.

---

## 5. Input: pointer drag aiming

Use Pointer Events for mouse, pen, and touch in one code path. Disable native touch panning on the canvas, and capture the pointer so a drag that leaves the canvas keeps working.

```ts
// CSS: canvas { touch-action: none; }  (prevents scroll/zoom stealing the gesture)

const AIM_SENS = 0.012;      // radians (or lane units) per pixel
const AIM_MAX = 0.6;
let aiming = false, lastX = 0, aim = 0;

canvas.addEventListener('pointerdown', (e) => {
  aiming = true;
  lastX = e.clientX;
  canvas.setPointerCapture(e.pointerId);  // keep receiving moves off-canvas
  ensureAudioUnlocked();                  // see section 6 (user gesture)
});

canvas.addEventListener('pointermove', (e) => {
  if (!aiming) return;
  aim = Math.min(AIM_MAX, Math.max(-AIM_MAX, aim + (e.clientX - lastX) * AIM_SENS));
  lastX = e.clientX;
});

const endAim = (e: PointerEvent) => {
  aiming = false;
  if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
};
canvas.addEventListener('pointerup', endAim);
canvas.addEventListener('pointercancel', endAim);
```

Notes (verified semantics from MDN pointer events: https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events; fetched this session):
- `setPointerCapture` retargets events to the element even if the pointer leaves it; it releases automatically on `pointerup` or `pointercancel`.
- `touch-action: none` on the canvas stops the browser from scrolling or zooming during a drag. Without it, iOS and Android often fire `pointercancel` mid-drag.
- Pair this with a fixed-step simulation: read `aim` once per tick, do not compute from event timestamps.

---

## 6. Mobile web performance

### 6.1 Draw-call and triangle budgets (general knowledge; targets to verify on device)

- Aim for well under 100 draw calls per frame on mid-range Android and iPhone. One InstancedMesh per unit type plus a handful of others is typical.
- Keep total triangles in the low hundreds of thousands per frame. Use low-poly unit geometry (around 100–300 triangles per unit is a reasonable starting point).
- Measure with the Chrome DevTools MCP performance tools or `renderer.info` (`info.render.calls`, `info.render.triangles`).

### 6.2 Pixel ratio

```ts
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isLowEnd ? 1 : 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
```

Cap at 2 (or 1.5 on low-end). Pixel ratio drives fill cost, the largest cost for many translucent or full-screen effects. Note r187 changed how pixel ratio is applied in `setViewport()`/`setScissor()`; test after upgrading. **[verified: r187 release notes]**

### 6.3 Shadows

- Prefer **blob shadows**: a flat, transparent quad (or a single shared shadow sprite instanced per unit, or one shadow InstancedMesh) under each unit. No shadow maps, no per-unit shadow casting. General knowledge.
- Full shadow maps for thousands of units cost too much on mobile. Restrict to the cannon or the base if needed, with a small shadow map.

### 6.4 WebGPU vs WebGL

- `WebGPURenderer` is in three.js and tries WebGPU first, falling back to WebGL 2. Set `forceWebGL: true` to always use the WebGL 2 backend. **[verified: https://threejs.org/docs/pages/WebGPURenderer.html]**
- Initialise asynchronously: `await renderer.init()` **[fetched, content partial; the page did not state import path or init pattern; `three/webgpu` import and `await renderer.init()` are general knowledge, verify]**.
- Browser support: MDN lists WebGPU as "Limited availability", not Baseline, and only available in secure contexts (HTTPS). **[verified: https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API]** The MDN fetch did not include the per-browser table, so iOS Safari status is **unverified** here. Check caniuse or MDN before relying on it.
- Recommendation: ship on **WebGL 2** (`WebGLRenderer`, or `WebGPURenderer` with `forceWebGL`) for mobile stability. Add WebGPU only as an optional path behind a feature check if needed.
- The WebGPU compute path (for example a GPU-driven crowd sim) is not needed for thousands of units; CPU SoA is enough.

### 6.5 Audio unlock on iOS Safari

Autoplay rules: audible audio can start only after user activation (tap or click), and `play()` or Web Audio `start()` outside a user input handler is blocked. **[verified: https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay]**

Practical pattern (general knowledge, widely used on iOS):
- Create or resume the `AudioContext` inside the first `pointerdown` or `touchend` handler.
- Play a short silent buffer to fully unlock on iOS.
- Respect the iOS hardware mute switch: Web Audio output is silenced by it; mention to players or use an `<audio>`-based fallback (general knowledge).

```ts
let ctx: AudioContext | null = null;
export function ensureAudioUnlocked() {
  ctx ??= new AudioContext();
  if (ctx.state !== 'running') ctx.resume();
  // play one silent frame to unlock on older iOS
  const buf = ctx.createBuffer(1, 1, 22050);
  const src = ctx.createBufferSource();
  src.buffer = buf; src.connect(ctx.destination); src.start(0);
}
```

Call it from a gesture handler only; a call from `requestAnimationFrame` or a timer will not unlock audio.

### 6.6 PWA and fullscreen

- Fullscreen: `element.requestFullscreen()` works on Android Chrome; iOS Safari does not allow arbitrary element fullscreen, so the usual iPhone path is an installed web app (home-screen) with a `viewport-fit=cover` meta tag and safe-area CSS. General knowledge.
- PWA: a web app manifest (`display: "standalone"`) plus a service worker caches assets for offline play. Keep the cache versioned.
- Use `100dvh` or `visualViewport` for the canvas size on iOS, since the URL bar moves the viewport.

---

## 7. Tooling

### 7.1 Vite

Vite with the TypeScript template is the usual setup: `npm create vite@latest mobcontrol -- --template vanilla-ts`, then `npm i three` and `npm i -D @types/three`. Vite is general knowledge (not fetched this session); check the Vite docs for the current template name.

### 7.2 Loading GLTF and compressing assets

- Load with `GLTFLoader` (three/examples/jsm/loaders/GLTFLoader.js). Decoders for compressed geometry: `DRACOLoader` (Draco) and `MeshoptDecoder` (meshopt), attached to the loader. General knowledge; confirm paths for r187.
- Use **gltf-transform** to optimise assets. **[verified: https://gltf-transform.dev/cli]**. Relevant commands:
  - `optimize`: runs all methods; compression flags such as `--compress draco` or `--compress meshopt` and `--texture-compress webp` (verify flag names with `gltf-transform optimize -h`).
  - `draco` and `meshopt`: geometry compression.
  - `webp` and `etc1s` / `uastc` (KTX2 + Basis): texture compression.
  - `resize`: downscale textures, which is often the biggest mobile memory win.
  - `prune` and `dedup`: strip unused data and deduplicate.
  - `inspect`: run first to see whether geometry or textures dominate the file.
- For a crowd unit, keep the mesh tiny (a few hundred triangles) and the texture small or a flat colour. Textures are rarely needed for low-poly units.

---

## 8. Juice: feedback, particles, camera, post-processing

### 8.1 Floating numbers (gate values, kill counts)

- **troika-three-text** renders SDF text with antialiasing; font parsing, SDF generation, and layout run in a web worker. Preload fonts and pre-generate glyphs to avoid first-display stalls. Call `text.sync()` after setting properties. **[search-only: https://www.npmjs.com/package/troika-three-text; https://protectwise.github.io/troika/troika-3d/text (the GitHub URL 404'd this session and was not fetched); https://cdn.jsdelivr.net/npm/troika-three-text@0.52.4/README.md]**. Last changelog entry seen is 0.45.0 (2022), so check the current release before adoption.
- **CSS2DRenderer** (three/examples/jsm/renderers/CSS2DRenderer.js) puts HTML labels on the 3D scene. Easy to style; can get expensive with many labels. General knowledge.
- **Sprites with a canvas texture** are the cheapest option for a few floating numbers; pool them.
- Recommendation: pool 20–30 sprite labels with canvas textures for numbers; use troika only if you need crisp text at many sizes.

### 8.2 Particles

- Use `Points` with a `BufferGeometry` and a custom shader, or a pool of small instanced quads (one InstancedMesh with a fade by per-instance age). Both are one draw call. General knowledge.
- Limit burst particles (e.g. 30 per death event; cap total live particles).

### 8.3 Camera shake

Offset the camera by a decaying random amount, computed per frame from a trauma value. Keep it on the render side, not the simulation. General knowledge.

### 8.4 Post-processing cost on mobile

- Each full-screen pass costs fill rate; on mobile, bloom and SSAO are the usual performance killers. Prefer a single cheap pass (colour grade) or none. Keep the pixel ratio cap (6.2) in place when adding passes. General knowledge.

---

## 9. Recommended starter stack

- three.js r187 (pinned), WebGL 2 renderer, pixel ratio capped at 2 (1 on low-end).
- Units: SoA typed arrays + one InstancedMesh per unit type, procedural bob in shader, frustum culling disabled or bounding sphere recomputed.
- Logic: fixed 60 Hz step, spatial hash for unit-vs-unit combat, AABB crossing for gates, no physics engine in v1.
- Input: Pointer Events with `setPointerCapture`, `touch-action: none`.
- Audio: unlock in the first pointer handler.
- Juice: pooled canvas-texture sprites for numbers, a `Points` or InstancedMesh particle pool, trauma-based camera shake.
- Assets: gltf-transform (draco or meshopt, webp, resize) and `GLTFLoader`.

## 10. Source list

Verified this session (content returned):
- https://github.com/mrdoob/three.js/releases/tag/r187 (release notes)
- https://threejs.org/docs/pages/WebGPURenderer.html
- https://discourse.threejs.org/t/one-draw-call-massive-crowd-performance-engineering-in-three-js/89928
- https://github.com/agargaro/instanced-mesh (InstancedMesh2)
- https://github.com/gkjohnson/three-mesh-bvh
- https://github.com/dimforge/rapier.js (archived note)
- https://github.com/pmndrs/cannon-es
- https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events
- https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API (partial: status only)
- https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay
- https://gltf-transform.dev/cli

Fetched, no usable content (navigation only or partial):
- https://threejs.org/docs/#api/en/objects/InstancedMesh
- https://threejs.org/docs/#api/en/objects/BatchedMesh
- https://threejs.org/examples/?q=instanc
- https://threejs.org/manual/#en/optimize-lots-of-objects

Fetch failed (404 this session):
- https://github.com/pmndrs/troika-three-text (troika lives at protectwise; the protectwise GitHub URL also 404'd)
- https://github.com/pmndrs/rapier.js (correct repo is dimforge/rapier.js)
- https://webkit.org/blog/7736/ (did not confirm Safari WebGPU status)

Search-only (search results this session, not fetched):
- https://discourse.threejs.org/t/how-to-do-frustum-culling-with-instancedmesh/22633
- https://discourse.threejs.org/t/instancedmesh-animations-like-with-skinnedmesh/12388
- https://discourse.threejs.org/t/instancedmesh-implement-billboard/29354
- https://discourse.threejs.org/t/instance-mesh-culling/25307
- https://www.npmjs.com/package/troika-three-text
- https://cdn.jsdelivr.net/npm/troika-three-text@0.52.4/README.md
- https://apps.apple.com/us/app/id1562817072 (Mob Control App Store listing; genre and mechanics summary only)

General knowledge, not verified this session: the three.js API details marked above, WebGPU iOS status, bitecs/miniplex APIs, Vite template names, GLTFLoader/DRACOLoader paths for r187, the fixed-timestep pattern, iOS audio unlock details, PWA/fullscreen behaviour, and all budget numbers. Verify each against current sources before use.

## 11. Open items

- Confirm InstancedMesh and BatchedMesh method signatures for r187 from the live docs (the fetch returned navigation only).
- Confirm iOS Safari WebGPU status before deciding whether to offer it.
- Find a current troika-three-text release and confirm it works with r187.
- Benchmark a prototype on a real low-end Android and an iPhone: unit count vs frame time with frustum culling on and off.
- Decide between procedural bob and VAT after the art pipeline is known.
