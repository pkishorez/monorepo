import { listenTilt } from './tilt.ts';

const SWEEP_DEGREES = 25;
const SETTLE_SECONDS = 4;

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

export const finePointer = (): boolean =>
  typeof matchMedia !== 'undefined' &&
  matchMedia('(hover: hover) and (pointer: fine)').matches;

let users = 0;
let stop = () => {};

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
      const k = 1 - Math.exp(-(now - rest.at) / 1000 / SETTLE_SECONDS);
      rest.beta += (beta - rest.beta) * k;
      rest.gamma += (gamma - rest.gamma) * k;
    }
    rest.at = now;
    const across = (deg: number) =>
      0.5 + 0.5 * Math.max(-1, Math.min(1, deg / SWEEP_DEGREES));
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
