/**
 * Skiper26 theme transition — circle-blur variant, blur: on, top-right origin.
 * Uses View Transitions API with SVG mask + CSS filter blur.
 *
 * Inspired by Skiper UI (https://skiper-ui.com/v1/skiper26)
 * Original concept from rudrodip (https://github.com/rudrodip/theme-toggle-effect)
 */

const STYLE_ID = 'theme-transition-styles';

/** Inline SVG mask: blurred circle anchored at top-right (cx=40, cy=0) */
const CIRCLE_BLUR_SVG = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><defs><filter id="blur"><feGaussianBlur stdDeviation="2"/></filter></defs><circle cx="40" cy="0" r="18" fill="white" filter="url(%23blur)"/></svg>`;

/** CSS injected into <head> before each view transition */
const TRANSITION_CSS = `
::view-transition-group(root) {
  animation-timing-function: var(--expo-out, cubic-bezier(0.16, 1, 0.3, 1));
}

::view-transition-old(root),
::view-transition-new(root) {
  mix-blend-mode: normal;
}

::view-transition-old(root),
.dark::view-transition-old(root) {
  animation: none;
  z-index: 1;
}

::view-transition-new(root) {
  -webkit-mask: url('${CIRCLE_BLUR_SVG}') top right / 0 no-repeat;
  mask: url('${CIRCLE_BLUR_SVG}') top right / 0 no-repeat;
  -webkit-mask-origin: content-box;
  mask-origin: content-box;
  animation: skiper-scale 1.5s cubic-bezier(0.16, 1, 0.3, 1) both;
  transform-origin: top right;
  z-index: 2;
}

@keyframes skiper-scale {
  from {
    -webkit-mask-size: 0;
    mask-size: 0;
  }
  to {
    -webkit-mask-size: 350vmax;
    mask-size: 350vmax;
  }
}
`;

function injectTransitionStyles(): void {
  let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement('style');
    el.id = STYLE_ID;
    document.head.appendChild(el);
  }
  el.textContent = TRANSITION_CSS;
}

/**
 * Wraps a DOM-mutating callback in a View Transition with the Skiper26 animation.
 * Falls back to calling the callback directly if the browser does not support
 * View Transitions or the user prefers reduced motion.
 */
export function withThemeTransition(callback: () => void): void {
  if (typeof document === 'undefined') { callback(); return; }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reducedMotion) { callback(); return; }

  injectTransitionStyles();
  document.startViewTransition(callback);
}
