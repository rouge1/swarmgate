/**
 * Lane, fort, keep and props built from a level definition.
 * Owner: T4.
 *
 * Draw-call budget: static castle pieces are baked into a single merged mesh
 * per group (fort, keep), the cannon is one merged mesh, lane + grass + the
 * fort accent share one vertex-colored mesh, props are baked into one static
 * mesh per texture map, and each gate is a panel + a ring. The whole debug
 * world is ~15 draw calls, well under the 25 budget.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CANNON_Z, LANE_HALF_WIDTH, LANE_LENGTH } from '../contracts.js';
import { ASSET_URLS } from './assets.js';

/** Teal accent color for the player fort. */
const TEAL = 0x2ec4b6;
/** Orange-red accent color for the enemy keep. */
const EMBER = 0xe4572e;
/** Light path surface for the lane. */
const LANE_COLOR = 0xdcc08a;
/** Grass green beside the lane. */
const GRASS_COLOR = 0x71b356;

/** Reused dummy for composing instance matrices (no per-frame allocation). */
const dummy = new THREE.Object3D();

/** Scratch matrix for build-time geometry placement (build-time only). */
const scratchMat = new THREE.Matrix4();
/** Scratch color for vertex-color fills (build-time only). */
const scratchColor = new THREE.Color();

/**
 * Grouping key for a merged material map: props whose maps share the same
 * image file merge into one mesh. Falls back to a unique key per call when
 * the image source is unavailable (keeps rendering correct, just unmerged).
 *
 * @param {object|null} map Texture map or null.
 * @param {string} fallback Unique fallback key.
 * @returns {string} Group key.
 */
function mapKey(map, fallback) {
  try {
    const img = map && map.image ? map.image : null;
    const src = img && (img.currentSrc || img.src) ? img.currentSrc || img.src : null;
    if (typeof src === 'string' && src.length > 0) return `img:${src}`;
  } catch (err) {
    // Fall through to the fallback key.
  }
  return `unique:${fallback}`;
}

/**
 * Flatten a geometry to non-indexed position/normal/uv plus a solid vertex
 * color, transformed by matrix. For merging untextured statics (lane, grass,
 * accent bars) into one vertex-colored mesh.
 *
 * @param {import('three').BufferGeometry} geo Source geometry (not modified).
 * @param {number} hex Fill color.
 * @param {import('three').Matrix4} matrix Placement transform.
 * @returns {import('three').BufferGeometry} New owned geometry.
 */
function paintGeometry(geo, hex, matrix) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(matrix);
  const names = Object.keys(g.attributes);
  for (const name of names) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      g.deleteAttribute(name);
    }
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const n = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  }
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  scratchColor.setHex(hex);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = scratchColor.r;
    colors[i * 3 + 1] = scratchColor.g;
    colors[i * 3 + 2] = scratchColor.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/**
 * File stem (no directory, no .glb) for an asset url.
 *
 * @param {string} url Asset url from ASSET_URLS.
 * @returns {string} Stem, e.g. `tree-small`.
 */
function stemOf(url) {
  const base = String(url).split('/').pop() || '';
  return base.endsWith('.glb') ? base.slice(0, -4) : base;
}

/**
 * Map every known kebab-case stem to its asset url.
 *
 * @returns {Map<string, string>} stem -> url.
 */
function buildStemMap() {
  const map = new Map();
  for (const url of Object.values(ASSET_URLS)) {
    const stem = stemOf(url);
    if (!map.has(stem)) map.set(stem, url);
  }
  return map;
}

/**
 * Collect world-space, merge-ready geometries from a model root.
 * The root is never modified: geometries are cloned first.
 *
 * @param {import('three').Object3D} root Model root (already transformed).
 * @returns {{ geometries: import('three').BufferGeometry[], map: object|null }}
 *   Normalized non-indexed geometries plus the first material map found.
 */
function collectGeometries(root) {
  root.updateMatrixWorld(true);
  const geometries = [];
  let map = null;
  let mapSeen = false;
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    let g = obj.geometry.clone();
    g.applyMatrix4(obj.matrixWorld);
    if (g.index) {
      const flat = g.toNonIndexed();
      g.dispose();
      g = flat;
    }
    const names = Object.keys(g.attributes);
    for (const name of names) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') {
        g.deleteAttribute(name);
      }
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const n = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    }
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (!mapSeen) {
      mapSeen = true;
      map = mat && mat.map ? mat.map : null;
    }
    geometries.push(g);
  });
  return { geometries, map };
}

/**
 * Merge collected geometries into one mesh. Returns null when there is
 * nothing to merge (caller falls back to plain clones/boxes).
 *
 * @param {import('three').BufferGeometry[]} geometries Normalized geometries.
 * @param {object|null} map Texture map to use for the merged material.
 * @param {number} [color] Flat tint when no map is available.
 * @returns {import('three').Mesh|null} Owned mesh (caller disposes it).
 */
function mergeIntoMesh(geometries, map, color = 0xffffff) {
  if (geometries.length === 0) return null;
  const merged = mergeGeometries(geometries, false);
  for (const g of geometries) g.dispose();
  if (!merged) return null;
  const material =
    map != null
      ? new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0 })
      : new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0 });
  const mesh = new THREE.Mesh(merged, material);
  mesh.userData.owned = true;
  return mesh;
}

/**
 * Get a clone of a preloaded model, or null (with a warning) when missing.
 *
 * @param {Map<string, object>} assets Preloaded models by url.
 * @param {string} url Asset url.
 * @param {string} what Human-readable label for the warning.
 * @returns {import('three').Object3D|null} Clone ready to place, or null.
 */
function cloneAsset(assets, url, what) {
  const gltf = assets ? assets.get(url) : null;
  const root = gltf && gltf.scene ? gltf.scene : null;
  if (!root) {
    console.warn(`[world] missing model for ${what}: ${url}; using fallback`);
    return null;
  }
  return root.clone(true);
}

/**
 * Simple fallback box (owned) used when a model fails to load.
 *
 * @param {number} w Width.
 * @param {number} h Height.
 * @param {number} d Depth.
 * @param {number} color Flat color.
 * @returns {import('three').Mesh} Owned box mesh.
 */
function fallbackBox(w, h, d, color) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0 }),
  );
  mesh.userData.owned = true;
  return mesh;
}

/**
 * Build the static world for a level.
 *
 * @param {import('three').Scene} scene three.js scene to add meshes to.
 * @param {import('../contracts.js').Level} level Level definition.
 * @param {Map<string, object>} assets Preloaded models by url.
 * @returns {{ update(state: import('../contracts.js').SimState, t: number): void,
 *   dispose(): void }} World handle.
 */
export function buildWorld(scene, level, assets) {
  const group = new THREE.Group();
  scene.add(group);
  /** Owned geometries/materials created here (clones of cached assets excluded). */
  const owned = [];
  /** Track an owned object for disposal. */
  function own(obj) {
    owned.push(obj);
    return obj;
  }

  // -- Terrain parts (lane + grass + fort cap rail) merge into ONE --------
  // vertex-colored mesh after the fort extents are measured below.
  /** @type {import('three').BufferGeometry[]} */
  const terrainGeos = [];
  scratchMat.makeRotationX(-Math.PI / 2);
  scratchMat.setPosition(0, 0, LANE_LENGTH / 2 - 1);
  terrainGeos.push(
    paintGeometry(
      new THREE.PlaneGeometry(LANE_HALF_WIDTH * 2, LANE_LENGTH + 4),
      LANE_COLOR,
      scratchMat,
    ),
  );
  scratchMat.makeRotationX(-Math.PI / 2);
  scratchMat.setPosition(0, -0.05, LANE_LENGTH / 2);
  terrainGeos.push(paintGeometry(new THREE.PlaneGeometry(70, 90), GRASS_COLOR, scratchMat));

  // -- Player fort at z ~ -0.5: two wall segments flanking the lane -------
  // plus one corner tower per side. The lane centre (|x| < 4.5) stays open
  // so fired units never walk out through a wall. Both sides merge into one
  // mesh as before.
  const fortGroup = new THREE.Group();
  fortGroup.position.set(0, 0, -0.5);
  group.add(fortGroup);
  // Wall segment centres: each wall spans roughly |x| 4.5..7 (the lane edge,
  // slightly outside it). Towers sit just outside the walls.
  const WALL_CX = 5.75;
  const TOWER_CX = 7.9;
  const fortPieces = [
    { url: ASSET_URLS.wall, what: 'fort wall left', side: -1, kind: 'wall', atX: -WALL_CX },
    { url: ASSET_URLS.wallCorner, what: 'fort tower left', side: -1, kind: 'tower', atX: -TOWER_CX },
    { url: ASSET_URLS.wall, what: 'fort wall right', side: 1, kind: 'wall', atX: WALL_CX },
    { url: ASSET_URLS.wallCorner, what: 'fort tower right', side: 1, kind: 'tower', atX: TOWER_CX },
  ];
  const fortClones = [];
  for (const piece of fortPieces) {
    const clone = cloneAsset(assets, piece.url, piece.what);
    if (clone) {
      clone.userData.atX = piece.atX;
      clone.userData.kind = piece.kind;
      fortClones.push(clone);
    }
  }
  // Measured extents; defaults match the fallback boxes below.
  let fortH = 2;
  let fortD = 1.2;
  let wallW = 2.5;
  if (fortClones.length > 0) {
    // Measure each piece (robust to unknown authoring sizes), resting on y = 0
    // at its fixed lane-flanking x. Nothing is placed near the lane centre.
    const measured = fortClones.map((c) => {
      const box = new THREE.Box3().setFromObject(c);
      const size = new THREE.Vector3();
      box.getSize(size);
      return {
        w: Math.max(size.x, 0.5),
        h: Math.max(size.y, 0.5),
        d: Math.max(size.z, 0.5),
        minY: box.min.y,
      };
    });
    fortH = measured.reduce((m, e) => Math.max(m, e.h), 0.5);
    fortD = measured.reduce((m, e) => Math.max(m, e.d), 0.5);
    wallW = measured.reduce(
      (m, e, i) => (fortClones[i].userData.kind === 'wall' ? Math.max(m, e.w) : m),
      0.5,
    );
    const parts = [];
    let fortMap = null;
    for (let i = 0; i < fortClones.length; i++) {
      const c = fortClones[i];
      c.position.set(c.userData.atX, -measured[i].minY, 0);
      const collected = collectGeometries(c);
      if (fortMap === null) fortMap = collected.map;
      for (const g of collected.geometries) parts.push(g);
    }
    const fortMesh = mergeIntoMesh(parts, fortMap, 0xcfc4ae);
    if (fortMesh) {
      fortMesh.name = 'fort';
      fortGroup.add(fortMesh);
      own(fortMesh.geometry);
      own(fortMesh.material);
    } else {
      for (const c of fortClones) fortGroup.add(c);
      console.warn('[world] fort merge failed; added clones directly');
    }
  } else {
    for (const side of [-1, 1]) {
      const fallback = fallbackBox(2.5, 2, 1.2, 0xcfc4ae);
      fallback.position.set(side * WALL_CX, 1, 0);
      fortGroup.add(fallback);
      own(fallback.geometry);
      own(fallback.material);
    }
  }
  // Teal cap rail above each measured wall segment, baked into the terrain
  // mesh (world z = fortGroup z). One per side; nothing floats: rails rest on
  // fortH.
  for (const side of [-1, 1]) {
    scratchMat.makeTranslation(side * WALL_CX, fortH + 0.11, -0.5);
    terrainGeos.push(
      paintGeometry(new THREE.BoxGeometry(wallW + 0.15, 0.22, fortD), TEAL, scratchMat),
    );
  }
  const terrainMerged = mergeGeometries(terrainGeos, false);
  for (const g of terrainGeos) g.dispose();
  if (terrainMerged) {
    const terrain = new THREE.Mesh(
      terrainMerged,
      own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 })),
    );
    terrain.name = 'terrain';
    own(terrainMerged);
    group.add(terrain);
  } else {
    console.warn('[world] terrain merge failed; adding lane and grass separately');
    const laneMesh = new THREE.Mesh(
      own(new THREE.PlaneGeometry(LANE_HALF_WIDTH * 2, LANE_LENGTH + 4)),
      own(new THREE.MeshStandardMaterial({ color: LANE_COLOR, roughness: 1, metalness: 0 })),
    );
    laneMesh.rotation.x = -Math.PI / 2;
    laneMesh.position.set(0, 0, LANE_LENGTH / 2 - 1);
    group.add(laneMesh);
    const grassMesh = new THREE.Mesh(
      own(new THREE.PlaneGeometry(70, 90)),
      own(new THREE.MeshStandardMaterial({ color: GRASS_COLOR, roughness: 1, metalness: 0 })),
    );
    grassMesh.rotation.x = -Math.PI / 2;
    grassMesh.position.set(0, -0.05, LANE_LENGTH / 2);
    group.add(grassMesh);
  }

  // -- Cannon, moved to state.cannonX every frame. Scale the whole root ~2x
  // so it reads clearly at the bottom of the screen; the root sits on y = 0
  // so the scaled model stays planted on the ground.
  const cannonRoot = new THREE.Group();
  cannonRoot.position.set(0, 0, CANNON_Z);
  cannonRoot.scale.setScalar(2);
  group.add(cannonRoot);
  let cannonBody;
  const cannonClone = cloneAsset(assets, ASSET_URLS.cannon, 'cannon');
  if (!cannonClone) {
    cannonBody = fallbackBox(1.4, 1.2, 1.8, TEAL);
    cannonBody.position.y = 0.6;
    own(cannonBody.geometry);
    own(cannonBody.material);
  } else {
    // No rotation: the barrel's long end (local +Z, the muzzle) already
    // aims up the lane (+Z).
    const collected = collectGeometries(cannonClone);
    const merged = mergeIntoMesh(collected.geometries, collected.map, TEAL);
    if (merged) {
      merged.name = 'cannon';
      cannonBody = merged;
      own(cannonBody.geometry);
      own(cannonBody.material);
    } else {
      console.warn('[world] cannon merge failed; added clone directly');
      cannonBody = cannonClone;
    }
  }
  cannonRoot.add(cannonBody);
  const cannonBobBase = cannonBody.position.y;
  const cannonBaseY = cannonRoot.position.y;

  // -- Enemy keep at z = LANE_LENGTH: stacked base + mid + roof, one mesh. --
  const keepGroup = new THREE.Group();
  keepGroup.position.set(0, 0, LANE_LENGTH);
  // Scale the whole keep up ~3x so it reads as the enemy fortress from the
  // camera (authoring is ~1 unit per piece; the band scales along).
  keepGroup.scale.setScalar(3);
  group.add(keepGroup);
  const KEEP_SCALE = 1.6;
  const keepUrls = [
    { url: ASSET_URLS.keepBase, what: 'keep base' },
    { url: ASSET_URLS.keepMid, what: 'keep mid' },
    { url: ASSET_URLS.keepRoof, what: 'keep roof' },
  ];
  const keepClones = [];
  for (const part of keepUrls) {
    const clone = cloneAsset(assets, part.url, part.what);
    if (clone) {
      clone.scale.setScalar(KEEP_SCALE);
      keepClones.push(clone);
    }
  }
  if (keepClones.length > 0) {
    // Stack pieces using bounding heights so any authoring size lines up.
    const keepParts = [];
    let keepMap = null;
    let stackY = 0;
    let keepW = KEEP_SCALE;
    for (const c of keepClones) {
      c.position.set(0, 0, 0);
      c.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(c);
      const size = new THREE.Vector3();
      box.getSize(size);
      keepW = Math.max(keepW, size.x, size.z);
      c.position.y = stackY - box.min.y;
      const collected = collectGeometries(c);
      if (keepMap === null) keepMap = collected.map;
      for (const g of collected.geometries) keepParts.push(g);
      stackY += box.max.y - box.min.y;
    }
    const keepMesh = mergeIntoMesh(keepParts, keepMap, 0xd8cfc0);
    if (keepMesh) {
      keepMesh.name = 'keep';
      keepGroup.add(keepMesh);
      own(keepMesh.geometry);
      own(keepMesh.material);
    } else {
      for (const c of keepClones) keepGroup.add(c);
      console.warn('[world] keep merge failed; added clones directly');
    }
    // Single ember band hugging the measured tower cross-section.
    const bandGeo = own(new THREE.BoxGeometry(keepW + 0.12, 0.4, keepW + 0.12));
    const band = new THREE.Mesh(
      bandGeo,
      own(new THREE.MeshStandardMaterial({ color: EMBER, roughness: 0.7, metalness: 0 })),
    );
    band.name = 'keep-band';
    band.position.y = Math.max(stackY * 0.55, 1.5);
    keepGroup.add(band);
  } else {
    const fallback = fallbackBox(4, 6, 4, EMBER);
    fallback.position.y = 3;
    keepGroup.add(fallback);
    own(fallback.geometry);
    own(fallback.material);
  }

  // -- Props: baked into one static mesh per texture map. -------------------
  // Props never move, so merging is cheaper than instancing (2 draw calls for
  // the whole sample level: castle-kit map + tower-defense-kit map). Stems
  // whose map image can't be identified stay in their own group.
  const stemMap = buildStemMap();
  const defs = (level && level.props) || [];
  /** mapKey -> { map, geos: BufferGeometry[] } */
  const propGroups = new Map();
  /** stem -> { geos: BufferGeometry[] (model-local), map } cache */
  const stemCache = new Map();
  /** Collect validated prop placements first. */
  const placements = [];
  for (const prop of defs) {
    const stem = prop.model;
    const url = stemMap.get(stem);
    if (!url) {
      console.warn(`[world] unknown prop model "${stem}"; skipping`);
      continue;
    }
    let x = prop.x;
    if (Math.abs(x) <= LANE_HALF_WIDTH + 0.5) {
      const side = x >= 0 ? 1 : -1;
      console.warn(`[world] prop "${stem}" inside lane; pushing outside`);
      x = side * (LANE_HALF_WIDTH + 0.5);
    }
    placements.push({ stem, url, x, z: prop.z });
  }
  for (let pi = 0; pi < placements.length; pi++) {
    const p = placements[pi];
    let cached = stemCache.get(p.stem);
    if (!cached) {
      const gltf = assets ? assets.get(p.url) : null;
      if (!gltf || !gltf.scene) {
        console.warn(`[world] missing model for prop "${p.stem}"; skipping`);
        continue;
      }
      cached = collectGeometries(gltf.scene);
      stemCache.set(p.stem, cached);
    }
    // Deterministic yaw/scale variation per placement (build-time only).
    const idx = pi;
    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.set(0, ((idx * 2.39996) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2), 0);
    const s = 0.9 + 0.05 * (idx % 5);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    const key = mapKey(cached.map, p.stem);
    let grp = propGroups.get(key);
    if (!grp) {
      grp = { map: cached.map, geos: [] };
      propGroups.set(key, grp);
    }
    for (const g of cached.geometries) {
      const placed = g.clone();
      placed.applyMatrix4(dummy.matrix);
      grp.geos.push(placed);
    }
  }
  let propGroupIndex = 0;
  for (const [key, grp] of propGroups) {
    const merged = mergeGeometries(grp.geos, false);
    for (const g of grp.geos) g.dispose();
    grp.geos.length = 0;
    if (!merged) {
      console.warn(`[world] prop merge failed for group "${key}"; skipping`);
      continue;
    }
    const material =
      grp.map != null
        ? new THREE.MeshStandardMaterial({ map: grp.map, roughness: 1, metalness: 0 })
        : new THREE.MeshStandardMaterial({ color: 0x4d7c4d, roughness: 1, metalness: 0 });
    own(material);
    own(merged);
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = `props-${propGroupIndex++}`;
    group.add(mesh);
  }

  // -- Per-frame state ---------------------------------------------------------
  let lastKeepHp = null;
  let shakeUntil = -1;

  return {
    /**
     * Mirror sim state into the world: cannon follows cannonX, the keep
     * shakes briefly whenever keepHp drops.
     *
     * @param {import('../contracts.js').SimState} state Sim state (read-only).
     * @param {number} t Render time in seconds.
     */
    update(state, t) {
      if (state) {
        if (typeof state.cannonX === 'number') {
          cannonRoot.position.x = Math.max(
            -LANE_HALF_WIDTH,
            Math.min(LANE_HALF_WIDTH, state.cannonX),
          );
        }
        if (typeof state.keepHp === 'number') {
          if (lastKeepHp === null) lastKeepHp = state.keepHp;
          if (state.keepHp < lastKeepHp) {
            shakeUntil = t + 0.45;
            lastKeepHp = state.keepHp;
          } else if (state.keepHp > lastKeepHp) {
            lastKeepHp = state.keepHp;
          }
        }
      }
      // Gentle idle bob for the cannon (recoil feel without events).
      cannonBody.position.y = cannonBobBase + Math.abs(Math.sin(t * 5)) * 0.05;
      cannonRoot.position.y = cannonBaseY;
      if (t < shakeUntil) {
        const k = (shakeUntil - t) / 0.45;
        keepGroup.position.x = Math.sin(t * 55) * 0.2 * k;
      } else {
        keepGroup.position.x = 0;
      }
    },
    dispose() {
      scene.remove(group);
      for (const obj of owned) {
        if (obj && obj.dispose) obj.dispose();
      }
    },
  };
}
