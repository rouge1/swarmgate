/**
 * Pooled billboard particle sprites (smoke, spark, star).
 * Owner: T8.
 *
 * One THREE.Points system per kind (one texture each) keeps particle draw
 * calls at exactly 3. All particle state lives in preallocated
 * Float32Arrays; burst() and update() allocate nothing after creation.
 * Math.random is used here on purpose: this is fx, not sim.
 */
import * as THREE from 'three';

/** Per-kind slot counts: 80 + 60 + 60 = 200 total (cap is <= 200). */
const KIND_CAPS = { smoke: 80, spark: 60, star: 60 };

/** Per-kind particle lifetime in seconds. */
const KIND_LIFE = { smoke: 0.8, spark: 0.4, star: 0.7 };

/** One Kenney particle texture per kind, each loaded once at creation. */
const KIND_TEXTURE = {
  smoke: '/assets/fx/smoke_01.png',
  spark: '/assets/fx/spark_01.png',
  star: '/assets/fx/star_01.png',
};

/** Vertical acceleration per kind (world units / s^2). */
const KIND_GRAVITY = { smoke: 0.6, spark: -9.0, star: -3.0 };

/** Linear drag per kind (1/s). */
const KIND_DRAG = { smoke: 1.2, spark: 0.6, star: 1.0 };

/** Small integer id per kind so update() avoids string compares. */
const KIND_ID = { smoke: 0, spark: 1, star: 2 };

/** Creation order; pools[0..2] map to smoke/spark/star. */
const KINDS = ['smoke', 'spark', 'star'];

/** Approximate pixels of world-size 1 at distance 1 (tuned by eye). */
const POINT_SCALE = 300;

/** Clamp for near-camera points (avoids huge/NaN point sizes). */
const MAX_POINT_PX = 220;

const PARTICLE_VERT = `
attribute float aSize;
attribute float aAlpha;
attribute float aAngle;
varying float vAlpha;
varying float vAngle;
void main() {
  vAlpha = aAlpha;
  vAngle = aAngle;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float dist = max(-mv.z, 0.1);
  gl_PointSize = min(aSize * (${POINT_SCALE}.0 / dist), ${MAX_POINT_PX}.0);
  gl_Position = projectionMatrix * mv;
}
`;

const PARTICLE_FRAG = `
uniform sampler2D uMap;
varying float vAlpha;
varying float vAngle;
void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float c = cos(vAngle);
  float s = sin(vAngle);
  uv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y) + vec2(0.5);
  vec4 tex = texture2D(uMap, uv);
  float a = tex.a * vAlpha;
  if (a <= 0.003) discard;
  gl_FragColor = vec4(tex.rgb, a);
}
`;

/**
 * Build one kind pool: typed arrays, one Points, one material, one texture.
 *
 * @param {object} scene three.js scene to add the points to.
 * @param {THREE.TextureLoader} loader Shared texture loader.
 * @param {string} kind One of smoke/spark/star.
 * @returns {object} Pool record (internal).
 */
function makePool(scene, loader, kind) {
  const cap = KIND_CAPS[kind];
  const pos = new Float32Array(cap * 3);
  const vel = new Float32Array(cap * 3);
  const size = new Float32Array(cap);
  const alpha = new Float32Array(cap);
  const angle = new Float32Array(cap);
  const life = new Float32Array(cap);
  const maxLife = new Float32Array(cap);
  const size0 = new Float32Array(cap);
  const spin = new Float32Array(cap);
  const peak = new Float32Array(cap);

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  const sizeAttr = new THREE.BufferAttribute(size, 1);
  const alphaAttr = new THREE.BufferAttribute(alpha, 1);
  const angleAttr = new THREE.BufferAttribute(angle, 1);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  sizeAttr.setUsage(THREE.DynamicDrawUsage);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);
  angleAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('aSize', sizeAttr);
  geometry.setAttribute('aAlpha', alphaAttr);
  geometry.setAttribute('aAngle', angleAttr);

  const texture = loader.load(KIND_TEXTURE[kind]);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: texture } },
    vertexShader: PARTICLE_VERT,
    fragmentShader: PARTICLE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  points.renderOrder = 10;
  scene.add(points);

  return {
    kind,
    kindId: KIND_ID[kind],
    cap,
    grav: KIND_GRAVITY[kind],
    drag: KIND_DRAG[kind],
    live: 0,
    pos,
    vel,
    size,
    alpha,
    angle,
    life,
    maxLife,
    size0,
    spin,
    peak,
    geometry,
    material,
    texture,
    points,
    posAttr,
    sizeAttr,
    alphaAttr,
    angleAttr,
    cursor: 0,
  };
}

/**
 * Find a dead slot, scanning forward from the pool cursor (round-robin, so
 * the oldest particles are reused first). Updates the cursor past the slot.
 *
 * @param {object} P Pool record.
 * @returns {number} Slot index, or -1 when the pool is exhausted.
 */
function takeFree(P) {
  for (let s = 0; s < P.cap; s++) {
    const i = (P.cursor + s) % P.cap;
    if (P.life[i] <= 0) {
      P.cursor = (i + 1) % P.cap;
      return i;
    }
  }
  return -1;
}

/**
 * Initialize one particle at (x, y, z) with per-kind random velocity.
 *
 * @param {object} P Pool record.
 * @param {number} i Slot index.
 * @param {number} x World x.
 * @param {number} y World y.
 * @param {number} z World z.
 */
function spawnParticle(P, i, x, y, z) {
  const i3 = i * 3;
  P.pos[i3] = x + (Math.random() - 0.5) * 0.6;
  P.pos[i3 + 1] = y + Math.random() * 0.4;
  P.pos[i3 + 2] = z + (Math.random() - 0.5) * 0.6;
  P.maxLife[i] = KIND_LIFE[P.kind];
  if (P.kindId === 0) {
    // Smoke: slow up-drift, grows, fades over 0.8 s.
    P.vel[i3] = (Math.random() - 0.5) * 1.4;
    P.vel[i3 + 1] = 1.0 + Math.random() * 1.4;
    P.vel[i3 + 2] = (Math.random() - 0.5) * 1.4;
    P.size0[i] = 1.1 + Math.random() * 0.9;
    P.peak[i] = 0.5;
    P.spin[i] = 0;
    P.angle[i] = Math.random() * Math.PI * 2;
  } else if (P.kindId === 1) {
    // Spark: fast outward + gravity, 0.4 s.
    const a = Math.random() * Math.PI * 2;
    const sp = 4 + Math.random() * 6;
    P.vel[i3] = Math.cos(a) * sp;
    P.vel[i3 + 1] = 1.5 + Math.random() * 3.5;
    P.vel[i3 + 2] = Math.sin(a) * sp;
    P.size0[i] = 0.35 + Math.random() * 0.3;
    P.peak[i] = 0.9;
    P.spin[i] = 0;
    P.angle[i] = 0;
  } else {
    // Star: pop outward, spin, 0.7 s.
    const a = Math.random() * Math.PI * 2;
    const sp = 2 + Math.random() * 3;
    P.vel[i3] = Math.cos(a) * sp;
    P.vel[i3 + 1] = 1.5 + Math.random() * 2;
    P.vel[i3 + 2] = Math.sin(a) * sp;
    P.size0[i] = 0.5 + Math.random() * 0.35;
    P.peak[i] = 1;
    P.spin[i] = (Math.random() - 0.5) * 10;
    P.angle[i] = Math.random() * Math.PI * 2;
  }
  P.life[i] = P.maxLife[i];
  P.size[i] = P.size0[i];
  P.alpha[i] = P.peak[i];
}

/**
 * Integrate one pool forward: velocity, gravity, drag, growth, fade.
 *
 * @param {object} P Pool record.
 * @param {number} dt Clamped timestep in seconds.
 */
function updatePool(P, dt) {
  if (P.live <= 0) {
    P.points.visible = false;
    return;
  }
  const grav = P.grav;
  for (let i = 0; i < P.cap; i++) {
    if (P.life[i] <= 0) {
      continue;
    }
    P.life[i] -= dt;
    if (P.life[i] <= 0) {
      P.life[i] = 0;
      P.alpha[i] = 0;
      P.size[i] = 0;
      P.live -= 1;
      continue;
    }
    const i3 = i * 3;
    const damp = 1 - P.drag * dt;
    P.vel[i3] *= damp;
    P.vel[i3 + 1] = P.vel[i3 + 1] * damp + grav * dt;
    P.vel[i3 + 2] *= damp;
    P.pos[i3] += P.vel[i3] * dt;
    P.pos[i3 + 1] += P.vel[i3 + 1] * dt;
    P.pos[i3 + 2] += P.vel[i3 + 2] * dt;
    const t = 1 - P.life[i] / P.maxLife[i];
    if (P.kindId === 0) {
      P.size[i] = P.size0[i] * (0.6 + 1.8 * t);
      const fadeIn = t * 6 > 1 ? 1 : t * 6;
      P.alpha[i] = P.peak[i] * (1 - t) * fadeIn;
    } else if (P.kindId === 1) {
      P.size[i] = P.size0[i] * (1 - 0.5 * t);
      P.alpha[i] = P.peak[i] * (1 - t);
    } else {
      P.angle[i] += P.spin[i] * dt;
      P.size[i] = P.size0[i] * (1 - 0.35 * t);
      P.alpha[i] = P.peak[i] * (1 - t);
    }
  }
  if (P.live <= 0) {
    // Last particle died: hide the pool and skip the attribute uploads so
    // idle particles cost 0 draw calls.
    P.live = 0;
    P.points.visible = false;
    return;
  }
  P.posAttr.needsUpdate = true;
  P.sizeAttr.needsUpdate = true;
  P.alphaAttr.needsUpdate = true;
  P.angleAttr.needsUpdate = true;
}

/**
 * Create the particle pool.
 *
 * @param {object} scene three.js scene to add sprites to.
 * @param {Map<string, object>} assets Preloaded textures/models by url
 *   (unused: fx textures load via TextureLoader, but the parameter is kept
 *   per the contract).
 * @returns {{ burst(kind: 'smoke'|'spark'|'star', x: number, y: number, z: number, n: number): void,
 *   update(dt: number): void, dispose(): void }} Particles handle.
 */
export function createParticles(scene, assets) {
  void assets;
  const loader = new THREE.TextureLoader();
  const pools = [];
  for (let k = 0; k < KINDS.length; k++) {
    pools.push(makePool(scene, loader, KINDS[k]));
  }
  let disposed = false;

  return {
    /**
     * Emit up to n particles of a kind at (x, y, z). Skips when the kind
     * pool is exhausted. Unknown kinds are ignored.
     *
     * @param {'smoke'|'spark'|'star'} kind Particle kind.
     * @param {number} x World x.
     * @param {number} y World y.
     * @param {number} z World z.
     * @param {number} n Particles requested.
     */
    burst(kind, x, y, z, n) {
      if (disposed) {
        return;
      }
      let P = null;
      for (let k = 0; k < pools.length; k++) {
        if (pools[k].kind === kind) {
          P = pools[k];
          break;
        }
      }
      if (P === null) {
        return;
      }
      let count = n | 0;
      if (count <= 0) {
        return;
      }
      if (count > P.cap) {
        count = P.cap;
      }
      for (let k = 0; k < count; k++) {
        const i = takeFree(P);
        if (i < 0) {
          return;
        }
        spawnParticle(P, i, x, y, z);
        P.live += 1;
      }
      P.points.visible = true;
    },

    /**
     * Integrate all pools forward, fade and recycle.
     *
     * @param {number} dt Timestep in seconds.
     */
    update(dt) {
      if (disposed || !(dt > 0)) {
        return;
      }
      const step = dt > 0.05 ? 0.05 : dt;
      for (let k = 0; k < pools.length; k++) {
        updatePool(pools[k], step);
      }
    },

    /** Remove the points from the scene and free GPU resources. */
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      for (let k = 0; k < pools.length; k++) {
        const P = pools[k];
        scene.remove(P.points);
        P.geometry.dispose();
        P.material.dispose();
        P.texture.dispose();
      }
    },
  };
}
