/**
 * Giants: up to MAX_GIANTS cloned skinned Knights keyed by unit id.
 * Owner: T5.
 *
 * The knight GLTF is cloned once per pool slot with SkeletonUtils.clone so
 * each giant gets an independent skeleton and AnimationMixer. Materials are
 * cloned once per slot at creation (never per frame); per-frame sync only
 * writes positions, orientations, visibility and the emissive tint.
 */
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MAX_GIANTS, TEAM, UTYPE } from '../contracts.js';
import { ASSET_URLS } from './assets.js';

/** Target giant height in world units. */
const GIANT_HEIGHT = 2.2;

/** Clip name to play; falls back to the first clip containing "run". */
const RUN_CLIP_NAME = 'Running_A';

/** Emissive team tints applied to the per-slot cloned materials. */
const PLAYER_TINT = 0x19c3b3;
const ENEMY_TINT = 0xff5a36;

/** Emissive strength of the team tint (keeps the knight texture readable). */
const TINT_INTENSITY = 0.35;

/**
 * KayKit attachment meshes the giant does not carry. The Knight keeps its
 * helmet, cape and the two-handed sword; spare weapons and shields go.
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
 * Remove the dropped attachment meshes from a cloned knight (creation time only).
 *
 * @param {THREE.Object3D} root Cloned knight scene.
 */
function stripAttachments(root) {
  for (let i = 0; i < DROPPED_ATTACHMENTS.length; i++) {
    const node = root.getObjectByName(DROPPED_ATTACHMENTS[i]);
    if (node && node.parent) node.parent.remove(node);
  }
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
      // Scale so a giant stands ~GIANT_HEIGHT units tall. Measured once on a
      // stripped clone (no spare weapons/shields, so sword tips don't count);
      // every pool entry shares the factor.
      const probe = SkeletonUtils.clone(gltf.scene);
      stripAttachments(probe);
      const bbox = new THREE.Box3().setFromObject(probe);
      const srcHeight = Math.max(
        bbox.max.y - bbox.min.y,
        0.001,
      );
      const scaleFactor = GIANT_HEIGHT / srcHeight;

      for (let k = 0; k < MAX_GIANTS; k++) {
        const root = SkeletonUtils.clone(gltf.scene);
        stripAttachments(root);
        root.scale.setScalar(scaleFactor);
        root.visible = false;
        scene.add(root);

        /** @type {THREE.Material[]} */
        const mats = [];
        root.traverse((obj) => {
          if (obj.isMesh) {
            const cloned = obj.material.clone();
            obj.material = cloned;
            mats.push(cloned);
            if (
              cloned.emissive !== undefined &&
              cloned.emissiveIntensity !== undefined
            ) {
              cloned.emissiveIntensity = TINT_INTENSITY;
            }
          }
        });

        const mixer = new THREE.AnimationMixer(root);
        const action = mixer.clipAction(clip);
        action.play();

        roots.push(root);
        mixers.push(mixer);
        slotMats.push(mats);
        slotIds[k] = 0;
        slotTeams[k] = -1;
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
          const mats = slotMats[slot];
          for (let m = 0; m < mats.length; m++) {
            if (mats[m].emissive !== undefined) {
              mats[m].emissive.setHex(tint);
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

    /** Remove every clone from the scene and free mixers + cloned materials. */
    dispose() {
      for (let k = 0; k < poolSize; k++) {
        mixers[k].stopAllAction();
        scene.remove(roots[k]);
        const mats = slotMats[k];
        for (let m = 0; m < mats.length; m++) {
          mats[m].dispose();
        }
        // Note: geometries stay shared with the cached knight glb and are
        // intentionally NOT disposed here.
      }
      roots.length = 0;
      mixers.length = 0;
      slotMats.length = 0;
    },
  };
}
