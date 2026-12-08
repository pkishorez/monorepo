import { listenTilt } from '../../platform/tilt/index.ts';

/*
 * What can move the light, one copy for the whole page, so every canvas
 * on it reads the same: where the pointer is in the window, and where the
 * tilt points. Both are kept as shares of the window, 0..1, so a light
 * moves on across one canvas into the next. Listening starts with the
 * first canvas and stops with the last.
 */

/** How far the phone tilts, in degrees, to sweep the light edge to edge. */
const SWEEP = 25;
/** How fast the rest pose follows how the phone is held, in seconds. */
const SETTLE = 4;

type Point = { x: number; y: number };

export const inputs = {
  pointer: {
    x: 0.5,
    y: 0.35,
    seen: false,
    inside: false,
    touchedAt: -Infinity,
  },
  tilt: { x: 0.5, y: 0.5, seen: false },
};

/** Whether the main pointer can hover and aim finely: a mouse or trackpad. */
export const finePointer = (): boolean =>
  typeof matchMedia !== 'undefined' &&
  matchMedia('(hover: hover) and (pointer: fine)').matches;

let users = 0;
let stop = () => {};

/** Starts listening, if no canvas has yet; returns this canvas's leave. */
export const join = (): (() => void) => {
  if (users++ === 0) stop = listen();
  return () => {
    if (--users === 0) stop();
  };
};

const share = (e: PointerEvent): Point => ({
  x: e.clientX / Math.max(window.innerWidth, 1),
  y: e.clientY / Math.max(window.innerHeight, 1),
});

function listen(): () => void {
  const { pointer, tilt } = inputs;
  const move = (e: PointerEvent) => {
    const at = share(e);
    pointer.x = at.x;
    pointer.y = at.y;
    pointer.seen = true;
    pointer.inside = true;
    if (e.pointerType === 'touch') pointer.touchedAt = performance.now();
  };
  const out = (e: PointerEvent) => {
    if (e.relatedTarget === null) pointer.inside = false;
  };
  const leave = () => (pointer.inside = false);

  const rest = { beta: 0, gamma: 0, at: -1 };
  const stopTilt = listenTilt(({ beta, gamma }) => {
    const now = performance.now();
    if (rest.at < 0) Object.assign(rest, { beta, gamma });
    else {
      const k = 1 - Math.exp(-(now - rest.at) / 1000 / SETTLE);
      rest.beta += (beta - rest.beta) * k;
      rest.gamma += (gamma - rest.gamma) * k;
    }
    rest.at = now;
    const across = (deg: number) =>
      0.5 + 0.5 * Math.max(-1, Math.min(1, deg / SWEEP));
    tilt.x = across(gamma - rest.gamma);
    tilt.y = across(beta - rest.beta);
    tilt.seen = true;
  });

  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerdown', move, { passive: true });
  document.addEventListener('pointerout', out);
  document.documentElement.addEventListener('pointerleave', leave);
  window.addEventListener('blur', leave);
  return () => {
    stopTilt();
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerdown', move);
    document.removeEventListener('pointerout', out);
    document.documentElement.removeEventListener('pointerleave', leave);
    window.removeEventListener('blur', leave);
  };
}
