/**
 * DOM overlay: counts, HP bars, surge meter, menus and end screen.
 * Owner: T7. TODO(T7): implement menu/play/pause/end screens and buttons.
 */

/**
 * Create the HUD inside a root element.
 * Owner: T7. TODO(T7): inline SVG icons, level grid, end screen stars/coins.
 *
 * @param {HTMLElement} root Overlay container.
 * @returns {{ update(state: import('../contracts.js').SimState): void,
 *   show(screen: 'menu'|'play'|'pause'|'end', data?: object): void,
 *   on(evt: 'play'|'retry'|'next'|'surge'|'pause'|'resume', fn: (arg?: number) => void): void,
 *   dispose(): void }} HUD handle.
 */
export function createHud(root) {
  void root;
  return {
    update(state) {
      void state;
    },
    show(screen, data) {
      void screen;
      void data;
    },
    on(evt, fn) {
      void evt;
      void fn;
    },
    dispose() {},
  };
}
