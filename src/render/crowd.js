/**
 * Grunt crowd: one InstancedMesh per team, synced from the SoA each frame.
 * Owner: T5.
 *
 * The grunt GLB is over the triangle budget (see public/assets/CREDITS.md),
 * so grunts are a procedural "sprout": a squashed-sphere body, a head sphere
 * and a small tilted leaf/cone tuft, merged into ONE BufferGeometry.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAX_UNITS, TEAM, UTYPE } from '../contracts.js';

/** Forward lean applied to every grunt, in radians. */
const LEAN = 0.15;

/** Peak hop height of the run bob, in world units. */
const BOB_HEIGHT = 0.15;

/** Bob oscillation speed multiplier (bob = |sin(t * BOB_SPEED + id)| * height). */
const BOB_SPEED = 10;

const PLAYER_COLOR = 0x19c3b3;
const ENEMY_COLOR = 0xe23a1a;

/** Uniform sprout scale-up for far-end readability (feet stay on y = 0). */
const SPROUT_SCALE = 1.3;

/**
 * Build the shared sprout geometry: body + head + leaf tuft merged into one
 * BufferGeometry with feet at y = 0. Total is ~100 triangles (budget: 300).
 *
 * @returns {THREE.BufferGeometry} Merged sprout geometry.
 */
function buildSproutGeometry() {
  // Rounded body: squashed sphere, bottom just above y = 0.
  const body = new THREE.SphereGeometry(0.25, 7, 5);
  body.scale(1, 1.25, 1);
  body.translate(0, 0.32, 0);

  // Head sphere sitting on the body.
  const head = new THREE.SphereGeometry(0.17, 6, 4);
  head.translate(0, 0.7, 0);

  // Little leaf/tuft: a small cone tilted to one side on top.
  const leaf = new THREE.ConeGeometry(0.09, 0.28, 5);
  leaf.rotateZ(0.5);
  leaf.translate(0.09, 0.95, 0);

  const merged = mergeGeometries([body, head, leaf]);
  body.dispose();
  head.dispose();
  leaf.dispose();
  // Scale up ~1.3x about the origin: feet are at y = 0 so they stay planted.
  merged.scale(SPROUT_SCALE, SPROUT_SCALE, SPROUT_SCALE);
  return merged;
}

/**
 * Create the grunt crowd renderer.
 *
 * @param {object} scene three.js scene to add meshes to.
 * @param {Map<string, object>} assets Preloaded models by url (unused; the
 *   crowd is fully procedural, but the parameter is kept per the contract).
 * @returns {{ sync(units: import('../contracts.js').Units, t: number): void,
 *   dispose(): void }} Crowd handle.
 */
export function createCrowd(scene, assets) {
  void assets;

  const geometry = buildSproutGeometry();

  const playerMaterial = new THREE.MeshStandardMaterial({
    color: PLAYER_COLOR,
    roughness: 0.85,
    metalness: 0,
    flatShading: true,
  });
  const enemyMaterial = new THREE.MeshStandardMaterial({
    color: ENEMY_COLOR,
    roughness: 0.85,
    metalness: 0,
    flatShading: true,
  });

  const playerMesh = new THREE.InstancedMesh(
    geometry,
    playerMaterial,
    MAX_UNITS,
  );
  const enemyMesh = new THREE.InstancedMesh(
    geometry,
    enemyMaterial,
    MAX_UNITS,
  );
  for (const mesh of [playerMesh, enemyMesh]) {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    scene.add(mesh);
  }

  // Preallocated scratch objects: zero allocations inside sync().
  const mtx = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  // YXZ order: yaw (Y) outermost, so the X lean tilts toward the facing
  // direction for both teams (enemies yaw by PI).
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');

  return {
    /**
     * Rewrite both instance buffers from the unit store.
     *
     * @param {import('../contracts.js').Units} units Live unit store.
     * @param {number} t Render clock time in seconds (drives the hop bob).
     */
    sync(units, t) {
      let p = 0;
      let e = 0;
      const n = units.count;
      for (let i = 0; i < n; i++) {
        if (units.hp[i] <= 0) {
          continue;
        }
        if (units.type[i] === UTYPE.GIANT) {
          continue;
        }
        const isPlayer = units.team[i] === TEAM.PLAYER;
        const bob = Math.abs(Math.sin(t * BOB_SPEED + units.id[i])) * BOB_HEIGHT;
        // Yaw to face the march direction, plus a forward lean about local X
        // (order YXZ folds the lean into the facing direction for enemies).
        euler.set(LEAN, isPlayer ? 0 : Math.PI, 0);
        quat.setFromEuler(euler);
        pos.set(units.x[i], bob, units.z[i]);
        // Slight squash-and-stretch tied to the bob phase (0 at rest, 1 peak).
        const s = bob / BOB_HEIGHT;
        scl.set(1 + 0.06 * s, 1 - 0.1 * s, 1 + 0.06 * s);
        mtx.compose(pos, quat, scl);
        if (isPlayer) {
          playerMesh.setMatrixAt(p, mtx);
          p++;
        } else {
          enemyMesh.setMatrixAt(e, mtx);
          e++;
        }
      }
      playerMesh.count = p;
      enemyMesh.count = e;
      playerMesh.instanceMatrix.needsUpdate = true;
      enemyMesh.instanceMatrix.needsUpdate = true;
    },

    /** Remove both meshes from the scene and free GPU resources. */
    dispose() {
      scene.remove(playerMesh);
      scene.remove(enemyMesh);
      geometry.dispose();
      playerMaterial.dispose();
      enemyMaterial.dispose();
    },
  };
}
