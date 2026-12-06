/**
 * Gate panels with number labels plus wear and recharge rings.
 * Owner: T4.
 *
 * One view per gate: a glowing translucent panel (canvas texture with the
 * op/value label baked in, redrawn only when op/value changes) and a flat
 * progress ring whose draw range tracks wear-out or add-recharge. No
 * allocations happen in sync().
 */
import * as THREE from 'three';
import { ADD_RECHARGE } from '../contracts.js';

/** Panel height in world units. */
const PANEL_HEIGHT = 3.2;
/** Panel center height (bottom edge rests on the ground). */
const PANEL_Y = 1.65;
/** Ring segments for the progress ring. */
const RING_SEGMENTS = 40;
/** Label canvas height in pixels; width follows each panel's aspect. */
const LABEL_H = 384;

/** Palette for good gates (mul/add): bright cyan-green. */
const GOOD = Object.freeze({
  top: 'rgba(46, 220, 190, 0.85)',
  bottom: 'rgba(16, 120, 130, 0.55)',
  edge: '#8ffcef',
  text: '#f2fffd',
});
/** Palette for bad gates (sub/div): red. */
const BAD = Object.freeze({
  top: 'rgba(235, 84, 66, 0.85)',
  bottom: 'rgba(130, 30, 26, 0.55)',
  edge: '#ffb3a3',
  text: '#fff4f0',
});

/**
 * Short label for a gate op/value pair.
 *
 * @param {string} op Gate op.
 * @param {number} value Gate value.
 * @returns {string} e.g. `×2`, `+10`, `−5`, `÷2`.
 */
function opText(op, value) {
  switch (op) {
    case 'mul':
      return `×${value}`;
    case 'add':
      return `+${value}`;
    case 'sub':
      return `−${value}`;
    case 'div':
      return `÷${value}`;
    default:
      return `${value}`;
  }
}

/**
 * Palette category for an op.
 *
 * @param {string} op Gate op.
 * @returns {boolean} True for good (cyan-green), false for bad (red).
 */
function isGood(op) {
  return op === 'mul' || op === 'add';
}

/**
 * Clamp a number to [0, 1].
 *
 * @param {number} v Value.
 * @returns {number} Clamped value.
 */
function clamp01(v) {
  if (!(v >= 0)) return 0;
  if (v > 1) return 1;
  return v;
}

/**
 * Paint a gate label onto a canvas 2d context. The label fills most of the
 * panel with a big glyph plus soft vertical glow strips on both edges (drawn
 * into the same texture so no extra quads or draw calls are needed).
 *
 * @param {CanvasRenderingContext2D} ctx 2d context; its canvas matches the
 *   panel's aspect so the glyphs are not stretched.
 * @param {string} text Label text.
 * @param {boolean} good Palette category.
 */
function paintLabel(ctx, text, good) {
  const pal = good ? GOOD : BAD;
  const LABEL_W = ctx.canvas.width;
  ctx.clearRect(0, 0, LABEL_W, LABEL_H);
  const grad = ctx.createLinearGradient(0, 0, 0, LABEL_H);
  grad.addColorStop(0, pal.top);
  grad.addColorStop(1, pal.bottom);
  const r = 40;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(8, 8, LABEL_W - 16, LABEL_H - 16, r);
  } else {
    ctx.rect(8, 8, LABEL_W - 16, LABEL_H - 16);
  }
  ctx.fillStyle = grad;
  ctx.fill();
  // Soft vertical glow strips on both panel edges: gradient from the bright
  // edge color (outer) to transparent (inner) so the gate reads as a gateway.
  const glowW = 44;
  let glow = ctx.createLinearGradient(0, 0, glowW, 0);
  glow.addColorStop(0, pal.edge);
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(8, 8, glowW, LABEL_H - 16);
  glow = ctx.createLinearGradient(LABEL_W, 0, LABEL_W - glowW, 0);
  glow.addColorStop(0, pal.edge);
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(LABEL_W - 8 - glowW, 8, glowW, LABEL_H - 16);
  ctx.lineWidth = 10;
  ctx.strokeStyle = pal.edge;
  ctx.stroke();
  // Biggest font that fits 88% of the panel width, capped by its height.
  let px = Math.round(LABEL_H * 0.66);
  ctx.font = `900 ${px}px "Kenney Future", "Arial Black", sans-serif`;
  const fit = (LABEL_W * 0.88) / Math.max(1, ctx.measureText(text).width);
  if (fit < 1) {
    px = Math.floor(px * fit);
    ctx.font = `900 ${px}px "Kenney Future", "Arial Black", sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Thick dark outline so the glyph reads at the far end of the lane.
  ctx.lineWidth = 18;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(8, 26, 30, 0.95)';
  ctx.strokeText(text, LABEL_W / 2, LABEL_H / 2 + 8);
  ctx.fillStyle = pal.text;
  ctx.fillText(text, LABEL_W / 2, LABEL_H / 2 + 8);
}

/**
 * Create gate views for a level's gates.
 *
 * @param {import('three').Scene} scene three.js scene to add meshes to.
 * @param {import('../contracts.js').Gate[]} gates Runtime gates to mirror.
 * @returns {{ sync(gates: import('../contracts.js').Gate[], t: number): void,
 *   dispose(): void }} Gate views handle.
 */
export function createGateViews(scene, gates) {
  const initial = gates || [];
  /** @type {{ group, panel, panelMat, labelCanvas, labelCtx, labelTex,
   *   ring, ringMat, fullTris, lastText: string|null, lastGood: boolean|null,
   *   fade: number, phase: number }[]} */
  const views = [];

  for (let i = 0; i < initial.length; i++) {
    const g = initial[i];
    const width = typeof g.width === 'number' && g.width > 0 ? g.width : 2.5;
    const group = new THREE.Group();
    group.name = `gate-${i}`;
    group.position.set(g.x || 0, 0, g.z || 0);

    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = Math.round((LABEL_H * width) / PANEL_HEIGHT);
    labelCanvas.height = LABEL_H;
    const labelCtx = labelCanvas.getContext('2d');
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    labelTex.anisotropy = 4;

    const panelMat = new THREE.MeshBasicMaterial({
      map: labelTex,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, PANEL_HEIGHT), panelMat);
    panel.name = `gate-${i}-panel`;
    panel.position.y = PANEL_Y;
    // The camera sits behind the cannon (low z) looking up the lane (+Z), so
    // it sees the -Z side of an unrotated plane (mirrored text). Turn the
    // panel to face the camera so labels read correctly.
    panel.rotation.y = Math.PI;
    panel.renderOrder = 2;
    group.add(panel);

    const ringGeo = new THREE.RingGeometry(0.45, 0.62, RING_SEGMENTS);
    const good = isGood(g.op);
    const ringMat = new THREE.MeshBasicMaterial({
      color: good ? 0x54f0d4 : 0xff7a5c,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.name = `gate-${i}-ring`;
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    const ringScale = width / 2 + 0.4;
    ring.scale.set(ringScale, ringScale, 1);
    ring.renderOrder = 1;
    group.add(ring);

    const fullTris = RING_SEGMENTS * 2;
    const view = {
      group,
      panel,
      panelMat,
      labelCanvas,
      labelCtx,
      labelTex,
      ring,
      ringMat,
      fullTris,
      lastOp: null,
      lastValue: null,
      lastGood: null,
      fade: 1,
      phase: i * 1.7,
    };
    paintInitial(view, g);
    scene.add(group);
    views.push(view);
  }

  // Load the Kenney display font when available, then repaint labels once.
  // Fully defensive: any failure keeps the sans-serif fallback.
  (function loadFont() {
    try {
      if (typeof FontFace === 'undefined' || typeof document === 'undefined') return;
      const face = new FontFace('Kenney Future', "url('/assets/fonts/kenney-future.ttf')");
      face
        .load()
        .then((loaded) => {
          try {
            document.fonts.add(loaded);
          } catch (addErr) {
            return;
          }
          for (const view of views) {
            if (view.lastOp !== null && view.lastValue !== null && view.lastGood !== null) {
              paintLabel(view.labelCtx, opText(view.lastOp, view.lastValue), view.lastGood);
              view.labelTex.needsUpdate = true;
            }
          }
        })
        .catch(() => {});
    } catch (err) {
      // Keep the fallback font.
    }
  })();

  /**
   * Paint the label when op/value (or palette) changed.
   *
   * @param {{}} view Gate view.
   * @param {import('../contracts.js').Gate} g Runtime gate.
   */
  function paintInitial(view, g) {
    const good = isGood(g.op);
    paintLabel(view.labelCtx, opText(g.op, g.value), good);
    view.labelTex.needsUpdate = true;
    view.lastOp = g.op;
    view.lastValue = g.value;
    view.lastGood = good;
  }

  let lastT = 0;
  let firstSync = true;

  return {
    /**
     * Mirror runtime gates into the views. No allocations per call.
     *
     * @param {import('../contracts.js').Gate[]} gatesToSync Runtime gates.
     * @param {number} t Render time in seconds.
     */
    sync(gatesToSync, t) {
      const dt = firstSync ? 0 : Math.max(0, t - lastT);
      firstSync = false;
      lastT = t;
      const n = Math.min(views.length, gatesToSync ? gatesToSync.length : 0);
      for (let i = 0; i < views.length; i++) {
        const view = views[i];
        if (i >= n) {
          view.group.visible = false;
          continue;
        }
        const g = gatesToSync[i];
        // Follow moving gates.
        view.group.position.x = g.x;
        view.group.position.z = g.z;

        // Redraw the label only when op or value changed (no string built
        // or compared otherwise).
        if (g.op !== view.lastOp || g.value !== view.lastValue) {
          const good = isGood(g.op);
          paintLabel(view.labelCtx, opText(g.op, g.value), good);
          view.labelTex.needsUpdate = true;
          view.lastOp = g.op;
          view.lastValue = g.value;
          view.lastGood = good;
        }

        // Progress fraction: wear-out for gates with uses, recharge for add.
        let frac;
        if (typeof g.uses === 'number' && g.uses > 0) {
          frac = clamp01(1 - g.processed / g.uses);
        } else if (g.op === 'add') {
          frac = clamp01(1 - g.recharge / ADD_RECHARGE);
        } else {
          frac = 1;
        }
        const shown = Math.floor(frac * view.fullTris);
        view.ring.geometry.setDrawRange(0, shown * 3);

        // Fade out dead gates, then hide.
        if (!g.alive) {
          view.fade = Math.max(0, view.fade - dt * 1.8);
        } else {
          view.fade = 1;
        }
        view.group.visible = view.fade > 0;
        if (!view.group.visible) continue;

        // Gentle pulse; scaled by fade so dead gates dissolve smoothly.
        const pulse = 0.88 + 0.12 * Math.sin(t * 3 + view.phase);
        view.panelMat.opacity = 0.96 * pulse * view.fade;
        view.ringMat.opacity = 0.9 * pulse * view.fade;
      }
    },
    dispose() {
      for (const view of views) {
        scene.remove(view.group);
        view.panel.geometry.dispose();
        view.panelMat.dispose();
        view.labelTex.dispose();
        view.ring.geometry.dispose();
        view.ringMat.dispose();
      }
      views.length = 0;
    },
  };
}
