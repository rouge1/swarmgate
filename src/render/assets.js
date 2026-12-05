/**
 * Renderer, camera, lights, resize and pixel-ratio cap.
 * Owner: T4. TODO(T4): implement WebGLRenderer setup from a canvas.
 */

import * as THREE from 'three';

/**
 * Model paths keyed by short asset name. URLs are served from public/.
 */
export const ASSET_URLS = Object.freeze({
  cannon: '/assets/td/weapon-cannon.glb',
  cannonball: '/assets/td/weapon-ammo-cannonball.glb',
  tile: '/assets/td/tile.glb',
  tileStraight: '/assets/td/tile-straight.glb',
  tree: '/assets/td/detail-tree.glb',
  treeLarge: '/assets/td/detail-tree-large.glb',
  towerBase: '/assets/td/tower-round-base.glb',
  towerTop: '/assets/td/tower-round-top-a.glb',
  castleGate: '/assets/castle/gate.glb',
  wall: '/assets/castle/wall.glb',
  wallCorner: '/assets/castle/wall-corner.glb',
  keepBase: '/assets/castle/tower-square-base.glb',
  keepMid: '/assets/castle/tower-square-mid.glb',
  keepRoof: '/assets/castle/tower-square-top-roof.glb',
  rocksSmall: '/assets/castle/rocks-small.glb',
  rocksLarge: '/assets/castle/rocks-large.glb',
  treeSmall: '/assets/castle/tree-small.glb',
  grunt: '/assets/units/grunt.glb',
  knight: '/assets/units/knight.glb',
});

/** @type {Map<string, Promise<import('three').GLTF>>} Pending/completed loads by url. */
const cache = new Map();

/** @type {import('three/addons/loaders/GLTFLoader.js').GLTFLoader | null} */
let sharedLoader = null;

/**
 * Shared GLTFLoader (one is enough; loads are queued internally).
 *
 * @returns {import('three/addons/loaders/GLTFLoader.js').GLTFLoader} The loader.
 */
async function getLoader() {
  if (sharedLoader === null) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    sharedLoader = new GLTFLoader();
  }
  return sharedLoader;
}

/**
 * Fetch a GLTF once per url. Concurrent callers share the same load.
 *
 * @param {string} url Model URL.
 * @returns {Promise<import('three').GLTF>} The loaded GLTF.
 */
function loadGltf(url) {
  let pending = cache.get(url);
  if (pending === undefined) {
    pending = getLoader().then((loader) => loader.loadAsync(url));
    cache.set(url, pending);
  }
  return pending;
}

/**
 * Load a model, cached by url so concurrent calls share one load.
 * Resolves to the cached `gltf.scene`; callers must clone it before
 * inserting it into the scene (SkeletonUtils.clone for skinned models).
 *
 * @param {string} url Model URL.
 * @returns {Promise<THREE.Group>} The cached scene root (clone before use).
 */
export async function loadModel(url) {
  const gltf = await loadGltf(url);
  return gltf.scene;
}

/**
 * Preload a list of model urls.
 *
 * @param {string[]} urls Model URLs.
 * @returns {Promise<Map<string, import('three').GLTF>>} Map from url to gltf.
 */
export async function preloadAll(urls) {
  const result = new Map();
  await Promise.all(
    urls.map(async (url) => {
      result.set(url, await loadGltf(url));
    }),
  );
  return result;
}
