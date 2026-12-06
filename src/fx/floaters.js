/**
 * Floating combat numbers ("+10", "x2") as pooled canvas-texture sprites.
 * Owner: T8.
 *
 * Fixed pool of 32 sprites, each with its own 128x64 canvas texture,
 * preallocated at creation. spawn() round-robins (oldest first) and redraws
 * the canvas only when the text or color changed. update() animates rise +
 * fade + scale pop with no allocations after warm-up.
 */
import * as THREE from 'three';

/** Number of pooled floater sprites. */
const POOL_SIZE = 32;

/** Per-floater canvas size in pixels. */
const CANVAS_W = 128;
const CANVAS_H = 64;

/** Seconds a floater lives (rise + fade). */
const LIFE = 0.8;

/** World units a floater rises over its life. */
const RISE = 1.5;

/** Glyph height in canvas pixels. */
const GLYPH_PX = 32;

/** Base sprite size in world units (2:1 to match the canvas), ~1.6x bigger. */
const SPRITE_W = 3.52;
const SPRITE_H = 1.76;

/** Font stack: Kenney Future when loaded, bold sans-serif fallback. */
const FONT_STACK = '"Kenney Future", "Arial Black", "Helvetica Neue", sans-serif';

/**
 * Redraw a slot's canvas. Called only when text or color changed (or the
 * display font finished loading), never per frame.
 *
 * @param {object} s Slot record.
 */
function drawSlot(s) {
  const c = s.ctx2d;
  c.clearRect(0, 0, CANVAS_W, CANVAS_H);
  c.font = `900 ${GLYPH_PX}px ${FONT_STACK}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = 7;
  c.strokeStyle = 'rgba(8, 10, 16, 0.9)';
  c.strokeText(s.text, CANVAS_W / 2, CANVAS_H / 2 + 1);
  c.fillStyle = s.color;
  c.fillText(s.text, CANVAS_W / 2, CANVAS_H / 2 + 1);
  s.tex.needsUpdate = true;
}

/**
 * Create the floater pool.
 *
 * @param {object} scene three.js scene to add sprites to.
 * @returns {{ spawn(text: string, x: number, y: number, z: number, color: string): void,
 *   update(dt: number): void, dispose(): void }} Floaters handle.
 */
export function createFloaters(scene) {
  const slots = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx2d = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    sprite.scale.set(SPRITE_W, SPRITE_H, 1);
    sprite.renderOrder = 20;
    scene.add(sprite);
    slots.push({
      sprite,
      mat,
      tex,
      ctx2d,
      text: '',
      color: '',
      life: 0,
      baseY: 0,
      active: false,
    });
  }
  let cursor = 0;
  let disposed = false;

  // Try the Kenney Future display font; fall back to bold sans-serif when
  // it is missing. Active floaters are redrawn once it arrives.
  try {
    if (typeof FontFace !== 'undefined' && typeof document !== 'undefined') {
      const face = new FontFace(
        'Kenney Future',
        'url(/assets/fonts/kenney-future.ttf)',
      );
      face
        .load()
        .then((loaded) => {
          try {
            document.fonts.add(loaded);
          } catch (err) {
            void err;
          }
          for (let i = 0; i < slots.length; i++) {
            if (slots[i].active) {
              drawSlot(slots[i]);
            }
          }
        })
        .catch(() => {});
    }
  } catch (err) {
    void err;
  }

  return {
    /**
     * Show a floating number at (x, y, z). Takes the oldest slot and
     * redraws its canvas only when text or color changed.
     *
     * @param {string} text Text to display ("+10", "x2", ...).
     * @param {number} x World x.
     * @param {number} y World y.
     * @param {number} z World z.
     * @param {string} color CSS fill color.
     */
    spawn(text, x, y, z, color) {
      if (disposed) {
        return;
      }
      const s = slots[cursor];
      cursor = (cursor + 1) % POOL_SIZE;
      const str = String(text);
      const col = color || '#ffffff';
      if (s.text !== str || s.color !== col) {
        s.text = str;
        s.color = col;
        drawSlot(s);
      }
      s.baseY = y;
      s.life = LIFE;
      s.active = true;
      s.sprite.position.set(x, y, z);
      s.sprite.visible = true;
      s.mat.opacity = 1;
      s.mat.rotation = 0;
      s.sprite.scale.set(SPRITE_W * 0.55, SPRITE_H * 0.55, 1);
    },

    /**
     * Rise, fade and pop every live floater.
     *
     * @param {number} dt Timestep in seconds.
     */
    update(dt) {
      if (disposed || !(dt > 0)) {
        return;
      }
      const step = dt > 0.05 ? 0.05 : dt;
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        if (!s.active) {
          continue;
        }
        s.life -= step;
        if (s.life <= 0) {
          s.life = 0;
          s.active = false;
          s.sprite.visible = false;
          continue;
        }
        const t = 1 - s.life / LIFE;
        s.sprite.position.y = s.baseY + RISE * t;
        s.mat.opacity = 1 - t * t;
        // Scale pop at the start: 0.55 -> 1.2 in the first 18% of life,
        // then settle back to 1.0.
        let pop;
        if (t < 0.18) {
          pop = 0.55 + (t / 0.18) * 0.65;
        } else {
          const k = (t - 0.18) / 0.3;
          pop = 1.2 - 0.2 * (k > 1 ? 1 : k);
        }
        s.sprite.scale.set(SPRITE_W * pop, SPRITE_H * pop, 1);
      }
    },

    /** Remove the sprites from the scene and free GPU resources. */
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        scene.remove(s.sprite);
        s.mat.dispose();
        s.tex.dispose();
      }
    },
  };
}
