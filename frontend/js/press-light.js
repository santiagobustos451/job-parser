/*
 * Liquid look: pressed glass lights up from the point you touched, and the light spreads across the key (Apple: the
 * glow starts right under the fingertip). This only records where the key was touched, as --tx and --ty on it;
 * glass.css draws the light.
 */
export function startPressLight() {
  document.addEventListener(
    'pointerdown',
    (event) => {
      const key = event.target instanceof Element ? event.target.closest('button, .btn') : null;
      if (!key) return;
      const box = key.getBoundingClientRect();
      key.style.setProperty('--tx', `${Math.round(event.clientX - box.left)}px`);
      key.style.setProperty('--ty', `${Math.round(event.clientY - box.top)}px`);
    },
    { capture: true, passive: true },
  );
}
