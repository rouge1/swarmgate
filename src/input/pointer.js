/**
 * Drag-to-aim, hold-to-fire and surge button input.
 * Owner: T6.
 */
import * as THREE from 'three';

/** Keyboard aim speed in world units per second. */
const KEYBOARD_SPEED = 8;

/** Keyboard-only clamp for aimX (pointer aim is unclamped; the sim clamps). */
const KEYBOARD_LIMIT = 6;

/** Upper bound on the keyboard dt so a background tab cannot teleport aim. */
const MAX_DT = 0.25;

/**
 * Create pointer input for a canvas.
 * Owner: T6.
 *
 * Pointer: press/drag on the canvas aims (raycast onto y = 0) and fires.
 * Keyboard: ArrowLeft/ArrowRight (or A/D) moves aim, Space fires, S surges.
 *
 * @param {HTMLCanvasElement} canvas Canvas receiving pointer events.
 * @param {object} camera three.js camera used for the aim raycast.
 * @returns {{ getInput(): import('../contracts.js').InputState,
 *   onFirstGesture(fn: () => void): void, requestSurge(): void,
 *   dispose(): void }} Input handle.
 */
export function createPointerInput(canvas, camera) {
  // Reused every frame / event: no allocation in getInput() or pointermove.
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ndc = new THREE.Vector2();
  const hit = new THREE.Vector3();

  // The single object getInput() mutates and returns.
  const state = { aimX: 0, firing: false, surge: false };

  let aimX = 0;
  let pointerDown = false;
  /** @type {number|null} */
  let activePointerId = null;
  let arrowLeftHeld = false;
  let keyAHeld = false;
  let arrowRightHeld = false;
  let keyDHeld = false;
  let spaceHeld = false;
  let surgePending = false;
  // Cached canvas rect numbers (no DOMRect allocation in pointermove).
  let rectLeft = 0;
  let rectTop = 0;
  let rectWidth = 0;
  let rectHeight = 0;
  let gestureDone = false;
  /** @type {Array<() => void>} */
  let gestureFns = [];
  /** @type {number|null} */
  let lastTimeMs = null;
  let disposed = false;
  const prevTouchAction = canvas.style ? canvas.style.touchAction : '';

  if (canvas.style) {
    canvas.style.touchAction = 'none';
  }

  /**
   * Run each registered first-gesture callback exactly once.
   */
  function fireFirstGesture() {
    if (gestureDone) {
      return;
    }
    gestureDone = true;
    const fns = gestureFns;
    gestureFns = [];
    for (let i = 0; i < fns.length; i++) {
      try {
        fns[i]();
      } catch (err) {
        // One failing listener must not block audio unlock for the rest.
        void err;
      }
    }
  }

  /**
   * Refresh the cached canvas rect numbers. Called on creation,
   * pointerdown and window resize so pointermove never allocates.
   */
  function refreshRectCache() {
    if (typeof canvas.getBoundingClientRect !== 'function') {
      rectWidth = 0;
      rectHeight = 0;
      return;
    }
    try {
      const rect = canvas.getBoundingClientRect();
      rectLeft = rect.left;
      rectTop = rect.top;
      rectWidth = rect.width;
      rectHeight = rect.height;
    } catch (err) {
      void err;
      rectWidth = 0;
      rectHeight = 0;
    }
  }

  refreshRectCache();

  /**
   * Convert a pointer event's screen position to world aimX.
   * Keeps the previous aimX when the ray misses the ground plane.
   * Uses only cached numbers (no allocation here).
   *
   * @param {PointerEvent} e Pointer event with clientX/clientY.
   */
  function updateAimFromEvent(e) {
    let nx = 0;
    let ny = 0;
    if (rectWidth > 0 && rectHeight > 0) {
      nx = ((e.clientX - rectLeft) / rectWidth) * 2 - 1;
      ny = -((e.clientY - rectTop) / rectHeight) * 2 + 1;
    } else if (
      typeof window !== 'undefined' &&
      window.innerWidth > 0 &&
      window.innerHeight > 0
    ) {
      // Fallback for canvases without layout (headless tests).
      nx = (e.clientX / window.innerWidth) * 2 - 1;
      ny = -(e.clientY / window.innerHeight) * 2 + 1;
    } else {
      return;
    }
    ndc.set(nx, ny);
    if (camera && typeof camera.updateMatrixWorld === 'function') {
      camera.updateMatrixWorld();
    }
    raycaster.setFromCamera(ndc, camera);
    const p = raycaster.ray.intersectPlane(groundPlane, hit);
    if (p) {
      aimX = p.x;
    }
  }

  /**
   * @param {PointerEvent} e Pointer-down event.
   */
  function onPointerDown(e) {
    fireFirstGesture();
    if (disposed || activePointerId !== null) {
      return;
    }
    refreshRectCache();
    activePointerId = e.pointerId;
    pointerDown = true;
    if (typeof canvas.setPointerCapture === 'function') {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) {
        void err;
      }
    }
    updateAimFromEvent(e);
  }

  /**
   * @param {PointerEvent} e Pointer-move event.
   */
  function onPointerMove(e) {
    if (disposed || e.pointerId !== activePointerId) {
      return;
    }
    updateAimFromEvent(e);
  }

  /**
   * @param {PointerEvent} e Pointer-up or pointer-cancel event.
   */
  function onPointerEnd(e) {
    if (disposed || e.pointerId !== activePointerId) {
      return;
    }
    activePointerId = null;
    pointerDown = false;
    if (
      typeof canvas.hasPointerCapture === 'function' &&
      typeof canvas.releasePointerCapture === 'function'
    ) {
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch (err) {
        void err;
      }
    }
  }

  /**
   * @param {PointerEvent} e Lost-capture event: capture vanished without
   *   pointerup, so stop firing instead of sticking.
   */
  function onLostPointerCapture(e) {
    if (disposed || e.pointerId !== activePointerId) {
      return;
    }
    activePointerId = null;
    pointerDown = false;
  }

  /**
   * Clear held state when the window loses focus.
   */
  function onBlur() {
    activePointerId = null;
    pointerDown = false;
    arrowLeftHeld = false;
    keyAHeld = false;
    arrowRightHeld = false;
    keyDHeld = false;
    spaceHeld = false;
  }

  /**
   * Refresh the cached canvas rect on layout changes.
   */
  function onWindowResize() {
    if (disposed) {
      return;
    }
    refreshRectCache();
  }

  /**
   * Set one of the four directional key flags.
   *
   * @param {KeyboardEvent} e Key event.
   * @param {boolean} down True for keydown, false for keyup.
   * @returns {boolean} True when the event matched a directional key.
   */
  function setDirectionalKey(e, down) {
    const code = e.code || '';
    if (code === 'ArrowLeft') {
      arrowLeftHeld = down;
      return true;
    }
    if (code === 'KeyA') {
      keyAHeld = down;
      return true;
    }
    if (code === 'ArrowRight') {
      arrowRightHeld = down;
      return true;
    }
    if (code === 'KeyD') {
      keyDHeld = down;
      return true;
    }
    // Fallback for synthetic events that only carry e.key.
    const key = e.key || '';
    if (key === 'ArrowLeft') {
      arrowLeftHeld = down;
      return true;
    }
    if (key === 'a' || key === 'A') {
      keyAHeld = down;
      return true;
    }
    if (key === 'ArrowRight') {
      arrowRightHeld = down;
      return true;
    }
    if (key === 'd' || key === 'D') {
      keyDHeld = down;
      return true;
    }
    return false;
  }

  /**
   * @param {KeyboardEvent} e Key-down event.
   */
  function onKeyDown(e) {
    fireFirstGesture();
    if (disposed) {
      return;
    }
    if (setDirectionalKey(e, true)) {
      if (typeof e.preventDefault === 'function') {
        e.preventDefault();
      }
      return;
    }
    const code = e.code || '';
    const key = e.key || '';
    if (code === 'Space' || key === ' ' || key === 'Spacebar') {
      spaceHeld = true;
      if (typeof e.preventDefault === 'function') {
        e.preventDefault();
      }
    } else if (code === 'KeyS' || key === 's' || key === 'S') {
      if (!e.repeat) {
        surgePending = true;
      }
    }
  }

  /**
   * @param {KeyboardEvent} e Key-up event.
   */
  function onKeyUp(e) {
    if (disposed) {
      return;
    }
    if (setDirectionalKey(e, false)) {
      return;
    }
    const code = e.code || '';
    const key = e.key || '';
    if (code === 'Space' || key === ' ' || key === 'Spacebar') {
      spaceHeld = false;
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerEnd);
  canvas.addEventListener('lostpointercapture', onLostPointerCapture);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('resize', onWindowResize);

  return {
    getInput() {
      const now =
        typeof performance !== 'undefined' && performance.now
          ? performance.now()
          : 0;
      let dt = 0;
      if (lastTimeMs !== null) {
        dt = (now - lastTimeMs) / 1000;
        if (!(dt >= 0)) {
          dt = 0;
        } else if (dt > MAX_DT) {
          dt = MAX_DT;
        }
      }
      lastTimeMs = now;

      // The camera looks up the lane (+Z), so world +X is screen-LEFT:
      // the left key increases aimX, the right key decreases it.
      const dir =
        (arrowLeftHeld || keyAHeld ? 1 : 0) -
        (arrowRightHeld || keyDHeld ? 1 : 0);
      if (dir !== 0 && dt > 0) {
        aimX += dir * KEYBOARD_SPEED * dt;
        if (aimX > KEYBOARD_LIMIT) {
          aimX = KEYBOARD_LIMIT;
        } else if (aimX < -KEYBOARD_LIMIT) {
          aimX = -KEYBOARD_LIMIT;
        }
      }

      state.aimX = aimX;
      state.firing = pointerDown || spaceHeld;
      state.surge = surgePending;
      surgePending = false;
      return state;
    },
    onFirstGesture(fn) {
      if (typeof fn !== 'function') {
        return;
      }
      if (gestureDone) {
        try {
          fn();
        } catch (err) {
          void err;
        }
        return;
      }
      gestureFns.push(fn);
    },
    requestSurge() {
      surgePending = true;
    },
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerEnd);
      canvas.removeEventListener('pointercancel', onPointerEnd);
      canvas.removeEventListener('lostpointercapture', onLostPointerCapture);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onWindowResize);
      gestureFns = [];
      if (activePointerId !== null) {
        if (
          typeof canvas.hasPointerCapture === 'function' &&
          typeof canvas.releasePointerCapture === 'function'
        ) {
          try {
            if (canvas.hasPointerCapture(activePointerId)) {
              canvas.releasePointerCapture(activePointerId);
            }
          } catch (err) {
            void err;
          }
        }
        activePointerId = null;
        pointerDown = false;
      }
      if (canvas.style) {
        canvas.style.touchAction = prevTouchAction;
      }
    },
  };
}
