/**
 * WebAudio synthesized SFX with iOS unlock.
 * Owner: T8. TODO(T8): implement fire/gate/clash/keepHit/win/lose synths.
 */

/**
 * Create the audio synth.
 * Owner: T8. TODO(T8): lazy AudioContext, rate limiting, mute flag.
 *
 * @returns {{ unlock(): void, play(name: string, opts?: object): void,
 *   setMuted(muted: boolean): void }} Audio handle.
 */
export function createAudio() {
  return {
    unlock() {},
    play(name, opts) {
      void name;
      void opts;
    },
    setMuted(muted) {
      void muted;
    },
  };
}
