/**
 * Giants: up to MAX_GIANTS merged skinned Knights keyed by unit id.
 * Owner: T5.
 *
 * The knight GLTF is cloned once per pool slot with SkeletonUtils.clone so
 * each giant gets an independent skeleton and AnimationMixer. At creation
 * each clone's ~15 draw meshes (6 skinned body parts sharing one skeleton
 * and material, plus rigid bone attachments like sword/shield/helmet/cape)
 * are merged into ONE SkinnedMesh: skinned parts already share the identity
 * bind matrix GLTFLoader uses, and rigid parts get their bone attachment
 * baked (geometry transformed into the attach bone's bind space with full
 * weight on that joint). Materials are cloned once per slot at creation
 * (never per frame); per-frame sync only writes positions, orientations,
 * visibility and the team tint (diffuse lerped toward the team color plus a
 * modest emissive, applied once per slot when its team changes).
 */
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAX_GIANTS, TEAM, UTYPE } from '../contracts.js';
import { ASSET_URLS } from './assets.js';

/** Target giant height in world units. */
const GIANT_HEIGHT = 2.2;

/** Clip name to play; falls back to the first clip containing "run". */
const RUN_CLIP_NAME = 'Running_A';

/** Emissive team tints applied to the per-slot cloned materials. */
const PLAYER_TINT = 0x19c3b3;
const ENEMY_TINT = 0xff5a36;

/** How far (0-1) the cloned material color lerps toward the team color. */
const COLOR_LERP = 0.45;

/** Emissive strength of the team tint (keeps the knight texture readable). */
const TINT_INTENSITY = 0.25;

/** Preallocated team colors for the diffuse lerp (no per-frame allocation). */
const PLAYER_COLOR = new THREE.Color(PLAYER_TINT);
const ENEMY_COLOR = new THREE.Color(ENEMY_TINT);

/**
 * KayKit attachment meshes the giant does not carry (creation time only).
 * The Knight keeps its helmet, cape and two-handed sword.
 */
const DROPPED_ATTACHMENTS = Object.freeze([
  '1H_Sword_Offhand',
  'Badge_Shield',
  'Rectangle_Shield',
  'Round_Shield',
  'Spike_Shield',
  '1H_Sword',
]);

/**
 * Merge one knight clone's meshes into a single SkinnedMesh bound to the
 * clone's own skeleton. Skinned parts merge as-is (GLTFLoader binds every
 * skinned mesh with the identity matrix, so they already share bind space);
 * rigid bone attachments are baked into skinned vertices by transforming
 * their geometry into world space at bind pose (mesh.matrixWorld before any
 * animation or pool scaling) and giving every vertex full weight on the
 * nearest ancestor joint. At runtime the joint's motion
 * (boneWorld * inverseBind) carries the baked vertices exactly as the rigid
 * mesh's own matrixWorld would, so attachments follow their bones.
 *
 * @param {THREE.Object3D} root Clone root from SkeletonUtils.clone.
 * @returns {{ mesh: THREE.SkinnedMesh, material: THREE.Material } | null}
 *   The merged mesh (already added to root, originals detached) plus its
 *   tintable material, or null when there is nothing skinnable / merge fails.
 */
function mergeCloneParts(root) {
  root.updateMatrixWorld(true);

  /** @type {THREE.SkinnedMesh[]} */
  const skinned = [];
  /** @type {THREE.Mesh[]} */
  const rigid = [];
  root.traverse((obj) => {
    if (obj.isSkinnedMesh) {
      skinned.push(obj);
    } else if (obj.isMesh) {
      rigid.push(obj);
    }
  });
  if (skinned.length === 0) {
    return null;
  }

  const skeleton = skinned[0].skeleton;
  const jointIndex = new Map();
  for (let i = 0; i < skeleton.bones.length; i++) {
    jointIndex.set(skeleton.bones[i], i);
  }

  /** @type {THREE.BufferGeometry[]} */
  let geos = [];
  // Skinned parts: identity bind, so geometries merge with no transform.
  // (Read-only use; the source geometries stay shared with the GLB cache.)
  for (let i = 0; i < skinned.length; i++) {
    geos.push(skinned[i].geometry);
  }

  // Rigid attachments: bake the bind-pose world transform into the geometry
  // and pin every vertex to the nearest ancestor joint with weight 1.
  // Runtime rendering is boneWorld * inverseBind * baked, which equals the
  // rigid mesh's own animated matrixWorld (see the function docstring).
  // The new skin attributes reuse the source parts' array types (and
  // itemSize 4) so mergeGeometries accepts them.
  const skinIndexArrayType =
    skinned[0].geometry.getAttribute('skinIndex').array.constructor;
  const skinWeightArrayType =
    skinned[0].geometry.getAttribute('skinWeight').array.constructor;
  for (let i = 0; i < rigid.length; i++) {
    const mesh = rigid[i];
    if (DROPPED_ATTACHMENTS.includes(mesh.name)) {
      continue; // spare weapons/shields: the giant keeps helmet, cape, 2H sword
    }
    let attach = mesh.parent;
    while (attach !== null && !jointIndex.has(attach)) {
      attach = attach.parent;
    }
    if (attach === null) {
      console.warn(
        '[giants] dropping attachment with no skeleton bone ancestor:',
        mesh.name,
      );
      continue;
    }
    const baked = mesh.geometry.clone();
    // Bind-pose world transform: at runtime, boneWorld * inverseBind applied
    // to this baked vertex reproduces the rigid mesh's animated matrixWorld.
    baked.applyMatrix4(mesh.matrixWorld);
    const count = baked.getAttribute('position').count;
    const joints = new skinIndexArrayType(count * 4);
    const weights = new skinWeightArrayType(count * 4);
    const ji = jointIndex.get(attach);
    for (let v = 0; v < count; v++) {
      joints[v * 4] = ji;
      weights[v * 4] = 1;
    }
    baked.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4));
    baked.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
    geos.push(baked);
  }

  // mergeGeometries needs all-indexed or all-non-indexed input.
  if (geos.some((g) => g.index === null)) {
    geos = geos.map((g) => (g.index === null ? g : g.toNonIndexed()));
  }

  const mergedGeo = mergeGeometries(geos, false);
  if (mergedGeo === null) {
    console.error('[giants] part merge failed; slot disabled.');
    return null;
  }

  const material = skinned[0].material.clone();
  if (material.emissiveIntensity !== undefined) {
    material.emissiveIntensity = TINT_INTENSITY;
  }
  const merged = new THREE.SkinnedMesh(mergedGeo, material);
  merged.name = 'giant-merged';
  merged.frustumCulled = false;
  merged.bind(skeleton, new THREE.Matrix4());

  // Verify the merged mesh rides this clone's own skeleton: same Skeleton
  // object, and every joint lives under this clone's root.
  let bound = merged.skeleton === skeleton;
  for (let i = 0; bound && i < skeleton.bones.length; i++) {
    let under = false;
    let p = skeleton.bones[i];
    while (p !== null) {
      if (p === root) {
        under = true;
        break;
      }
      p = p.parent;
    }
    bound = under;
  }
  if (!bound) {
    console.warn('[giants] merged mesh skeleton verification failed.');
    material.dispose();
    mergedGeo.dispose();
    return null;
  }

  for (let i = 0; i < skinned.length; i++) {
    if (skinned[i].parent !== null) {
      skinned[i].parent.remove(skinned[i]);
    }
  }
  for (let i = 0; i < rigid.length; i++) {
    if (rigid[i].parent !== null) {
      rigid[i].parent.remove(rigid[i]);
    }
  }
  root.add(merged);
  return { mesh: merged, material };
}

/**
 * Create the giant renderer.
 *
 * If the knight model or its run clip is missing, this logs a warning and
 * returns a live but empty handle (sync is a no-op) so the crowd still works.
 *
 * @param {object} scene three.js scene to add giants to.
 * @param {Map<string, object>} assets Preloaded models by url (from preloadAll).
 * @returns {{ sync(units: import('../contracts.js').Units, t: number, dt: number): void,
 *   dispose(): void }} Giants handle.
 */
export function createGiants(scene, assets) {
  const gltf =
    assets !== null &&
    assets !== undefined &&
    typeof assets.get === 'function'
      ? assets.get(ASSET_URLS.knight)
      : undefined;

  /** @type {THREE.Object3D[]} Pool roots, one per slot. */
  const roots = [];
  /** @type {THREE.AnimationMixer[]} Mixer per pool slot. */
  const mixers = [];
  /** @type {THREE.Material[][]} Cloned materials per pool slot. */
  const slotMats = [];
  /** @type {THREE.Color[][]} Original diffuse colors per slot material. */
  const slotBaseColors = [];
  /** @type {THREE.BufferGeometry[]} Owned merged geometries per slot. */
  const slotGeos = [];
  // Fixed-size id table: unit id occupying each pool slot, 0 = free.
  // (Unit ids start at 1, so 0 is never a live id.)
  const slotIds = new Uint32Array(MAX_GIANTS);
  // Last tinted team per slot (-1 = untinted).
  const slotTeams = new Int8Array(MAX_GIANTS);

  if (
    gltf === undefined ||
    gltf === null ||
    gltf.scene === undefined ||
    gltf.scene === null
  ) {
    console.warn(
      '[giants] knight model missing in assets; continuing with crowd only.',
    );
  } else {
    const clips = Array.isArray(gltf.animations) ? gltf.animations : [];
    let clip = THREE.AnimationClip.findByName(clips, RUN_CLIP_NAME);
    if (clip === null || clip === undefined) {
      clip = null;
      for (let i = 0; i < clips.length; i++) {
        if (/run/i.test(clips[i].name)) {
          clip = clips[i];
          break;
        }
      }
    }
    if (clip === null) {
      console.warn(
        '[giants] Running_A clip not found in knight glb; ' +
          'continuing with crowd only.',
      );
    } else {
      // Scale so a giant stands ~GIANT_HEIGHT units tall. Measured once from
      // the source scene; every clone shares the factor.
      const bbox = new THREE.Box3().setFromObject(gltf.scene);
      const srcHeight = Math.max(
        bbox.max.y - bbox.min.y,
        0.001,
      );
      const scaleFactor = GIANT_HEIGHT / srcHeight;

      for (let k = 0; k < MAX_GIANTS; k++) {
        const root = SkeletonUtils.clone(gltf.scene);
        const merged = mergeCloneParts(root);
        if (merged === null) {
          continue;
        }
        // Uniform root scale: SkinnedMesh uses AttachedBindMode, whose
        // bindMatrixInverse cancels the mesh's own world matrix, so ancestor
        // scale is applied exactly once (via the bones).
        root.scale.setScalar(scaleFactor);
        root.visible = false;
        scene.add(root);

        const mixer = new THREE.AnimationMixer(root);
        const action = mixer.clipAction(clip);
        action.play();

        roots.push(root);
        mixers.push(mixer);
        slotMats.push([merged.material]);
        slotBaseColors.push([merged.material.color.clone()]);
        slotGeos.push(merged.mesh.geometry);
        slotIds[roots.length - 1] = 0;
        slotTeams[roots.length - 1] = -1;
      }
      if (roots.length === 0) {
        console.warn('[giants] no giant slots built; continuing with crowd only.');
      }
    }
  }

  const poolSize = roots.length;

  return {
    /**
     * Assign live giant units to pool clones keyed by unit id.
     *
     * @param {import('../contracts.js').Units} units Live unit store.
     * @param {number} t Render clock time in seconds (unused; mixers run on dt).
     * @param {number} dt Seconds since the last frame (mixer advance).
     */
    sync(units, t, dt) {
      void t;
      if (poolSize === 0) {
        return;
      }
      const n = units.count;

      // Phase 1: free slots whose unit id is gone (dead or non-giant now).
      for (let k = 0; k < poolSize; k++) {
        const pid = slotIds[k];
        if (pid === 0) {
          continue;
        }
        let alive = false;
        for (let i = 0; i < n; i++) {
          if (
            units.id[i] === pid &&
            units.hp[i] > 0 &&
            units.type[i] === UTYPE.GIANT
          ) {
            alive = true;
            break;
          }
        }
        if (!alive) {
          slotIds[k] = 0;
          slotTeams[k] = -1;
          roots[k].visible = false;
        }
      }

      // Phase 2: claim a slot per live giant and pose it.
      for (let i = 0; i < n; i++) {
        if (units.type[i] !== UTYPE.GIANT || units.hp[i] <= 0) {
          continue;
        }
        const gid = units.id[i];
        let slot = -1;
        for (let k = 0; k < poolSize; k++) {
          if (slotIds[k] === gid) {
            slot = k;
            break;
          }
        }
        if (slot === -1) {
          for (let k = 0; k < poolSize; k++) {
            if (slotIds[k] === 0) {
              slotIds[k] = gid;
              slot = k;
              break;
            }
          }
        }
        if (slot === -1) {
          continue; // Pool full: extra giants stay invisible this frame.
        }
        const team = units.team[i];
        const root = roots[slot];
        root.visible = true;
        root.position.set(units.x[i], 0, units.z[i]);
        root.rotation.y = team === TEAM.PLAYER ? 0 : Math.PI;
        if (slotTeams[slot] !== team) {
          const tint = team === TEAM.PLAYER ? PLAYER_TINT : ENEMY_TINT;
          const teamColor = team === TEAM.PLAYER ? PLAYER_COLOR : ENEMY_COLOR;
          const mats = slotMats[slot];
          const bases = slotBaseColors[slot];
          for (let m = 0; m < mats.length; m++) {
            if (mats[m].color !== undefined) {
              mats[m].color.copy(bases[m]).lerp(teamColor, COLOR_LERP);
            }
            if (mats[m].emissive !== undefined) {
              mats[m].emissive.setHex(tint);
              if (mats[m].emissiveIntensity !== undefined) {
                mats[m].emissiveIntensity = TINT_INTENSITY;
              }
            }
          }
          slotTeams[slot] = team;
        }
      }

      // Phase 3: advance only the visible entries.
      if (Number.isFinite(dt) && dt > 0) {
        for (let k = 0; k < poolSize; k++) {
          if (slotIds[k] !== 0) {
            mixers[k].update(dt);
          }
        }
      }
    },

    /** Remove every clone from the scene and free mixers + owned resources. */
    dispose() {
      for (let k = 0; k < poolSize; k++) {
        mixers[k].stopAllAction();
        scene.remove(roots[k]);
        const mats = slotMats[k];
        for (let m = 0; m < mats.length; m++) {
          mats[m].dispose();
        }
        // Merged geometries are built per slot, so unlike the shared GLB
        // sources they are owned here and must be disposed.
        slotGeos[k].dispose();
      }
      roots.length = 0;
      mixers.length = 0;
      slotMats.length = 0;
      slotBaseColors.length = 0;
      slotGeos.length = 0;
    },
  };
}
