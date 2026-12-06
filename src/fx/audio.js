/**
 * WebAudio synthesized SFX with iOS unlock.
 * Owner: T8.
 *
 * All sounds are synthesized with oscillators plus one pre-built noise
 * buffer; no audio files are loaded. The AudioContext is created lazily in
 * unlock() (call it from a user gesture so mobile Safari allows playback).
 * Before unlock(), play() silently does nothing.
 */

/** Maximum concurrently playing voices; new sounds past this are dropped. */
const MAX_VOICES = 24;

/** Master output level (setMuted(false) restores this). */
const MASTER_GAIN = 0.5;

/** Minimum seconds between clash sounds (rate limit ~15 per second). */
const CLASH_MIN_INTERVAL = 1 / 15;

/**
 * Create the audio synth.
 *
 * @returns {{ unlock(): void, play(name: string, opts?: object): void,
 *   setMuted(muted: boolean): void }} Audio handle.
 */
export function createAudio() {
  /** @type {AudioContext | null} Lazily created in unlock(). */
  let ctx = null;
  /** @type {GainNode | null} Single master gain. */
  let master = null;
  /** @type {AudioBuffer | null} Pre-built white-noise buffer. */
  let noiseBuf = null;
  let muted = false;
  let activeVoices = 0;
  let lastClashAt = -Infinity;

  /**
   * Build a 1 s white-noise buffer once at unlock.
   *
   * @param {AudioContext} ac Live audio context.
   * @returns {AudioBuffer} Noise buffer.
   */
  function buildNoise(ac) {
    const len = Math.floor(ac.sampleRate);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  /**
   * Detach a finished voice and free its slot.
   *
   * @param {AudioNode[]} nodes Nodes to disconnect.
   */
  function release(nodes) {
    activeVoices = Math.max(0, activeVoices - 1);
    for (let i = 0; i < nodes.length; i++) {
      try {
        nodes[i].disconnect();
      } catch (err) {
        void err;
      }
    }
  }

  /**
   * Play one enveloped oscillator tone. Drops the tone when the voice cap
   * is reached.
   *
   * @param {OscillatorType} type Oscillator shape.
   * @param {number} f0 Frequency at attack (Hz).
   * @param {number} f1 Frequency at release (Hz).
   * @param {number} delay Seconds from now to start.
   * @param {number} dur Audible duration in seconds.
   * @param {number} peak Peak linear gain.
   */
  function tone(type, f0, f1, delay, dur, peak) {
    if (activeVoices >= MAX_VOICES) {
      return;
    }
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(f0, 1), t0);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    activeVoices++;
    osc.onended = () => release([osc, g]);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /**
   * Play one enveloped filtered-noise burst. Drops the burst when the
   * voice cap is reached.
   *
   * @param {number} dur Audible duration in seconds.
   * @param {number} peak Peak linear gain.
   * @param {number} filterFreq Bandpass center frequency (Hz).
   * @param {number} delay Seconds from now to start.
   * @returns {boolean} True when the burst was accepted (voice started).
   */
  function noise(dur, peak, filterFreq, delay) {
    if (noiseBuf === null || activeVoices >= MAX_VOICES) {
      return false;
    }
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = filterFreq;
    flt.Q.value = 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(master);
    activeVoices++;
    src.onended = () => release([src, flt, g]);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
    return true;
  }

  return {
    /**
     * Create (or resume) the AudioContext. Must run inside a user gesture
     * on iOS. Safe to call repeatedly.
     */
    unlock() {
      if (ctx !== null) {
        try {
          const p = ctx.resume();
          if (p !== null && typeof p.catch === 'function') {
            p.catch(() => {});
          }
        } catch (err) {
          void err;
        }
        return;
      }
      if (typeof window === 'undefined') {
        return;
      }
      const AC =
        window.AudioContext ||
        window.webkitAudioContext ||
        null;
      if (AC === null) {
        return;
      }
      try {
        ctx = new AC();
      } catch (err) {
        void err;
        ctx = null;
        return;
      }
      master = ctx.createGain();
      master.gain.value = muted ? 0 : MASTER_GAIN;
      master.connect(ctx.destination);
      noiseBuf = buildNoise(ctx);
      try {
        const p = ctx.resume();
        if (p !== null && typeof p.catch === 'function') {
          p.catch(() => {});
        }
      } catch (err) {
        void err;
      }
    },

    /**
     * Play a named sound. No-op before unlock(). Names: fire, gate, clash,
     * keepHit, win, lose. Unknown names are ignored.
     *
     * @param {string} name Sound name.
     * @param {object} [opts] Per-sound options (gate uses `delta`).
     */
    play(name, opts) {
      if (ctx === null || master === null) {
        return;
      }
      if (name === 'fire') {
        // Short soft pop: triangle pitch drop over ~60 ms.
        tone('triangle', 620, 180, 0, 0.07, 0.3);
      } else if (name === 'gate') {
        // Rising blip; pitch rises with delta. Negative delta is a
        // falling "bonk" instead.
        const raw =
          opts !== null && typeof opts === 'object' && opts !== undefined
            ? Number(opts.delta)
            : 1;
        const delta = Math.max(
          -30,
          Math.min(30, Number.isFinite(raw) ? raw : 1),
        );
        if (delta < 0) {
          const depth = Math.min(-delta, 20);
          tone('square', 300, 300 - 8 * depth - 20, 0, 0.18, 0.2);
        } else {
          tone('sine', 520, 520 + 26 * Math.min(delta, 24), 0, 0.12, 0.32);
        }
      } else if (name === 'clash') {
        // Short filtered noise burst, rate-limited to ~15 per second. The
        // timestamp advances only when the voice cap accepts the burst, so
        // a full voice pool cannot starve later clashes.
        const now = ctx.currentTime;
        if (now - lastClashAt < CLASH_MIN_INTERVAL) {
          return;
        }
        if (noise(0.12, 0.3, 2400, 0)) {
          lastClashAt = now;
        }
      } else if (name === 'keepHit') {
        // Low thump.
        tone('sine', 130, 42, 0, 0.25, 0.55);
      } else if (name === 'win') {
        // Major arpeggio: C5 E5 G5 C6.
        const seq = [523.25, 659.25, 783.99, 1046.5];
        for (let i = 0; i < seq.length; i++) {
          tone('triangle', seq[i], seq[i], i * 0.11, 0.18, 0.28);
        }
      } else if (name === 'lose') {
        // Descending minor phrase: G4 E4 C4 G3.
        const seq = [392.0, 329.63, 261.63, 196.0];
        for (let i = 0; i < seq.length; i++) {
          tone('sine', seq[i], seq[i] * 0.995, i * 0.16, 0.24, 0.32);
        }
      }
    },

    /**
     * Mute or unmute the master gain.
     *
     * @param {boolean} b True to mute, false to restore volume.
     */
    setMuted(b) {
      muted = !!b;
      if (master !== null && ctx !== null) {
        master.gain.setTargetAtTime(
          muted ? 0 : MASTER_GAIN,
          ctx.currentTime,
          0.01,
        );
      }
    },
  };
}
