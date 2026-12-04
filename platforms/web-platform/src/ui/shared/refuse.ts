import type { PointerEvent, PointerEventHandler } from 'react';

/*
 * A disabled control still hears a press: Chrome and Safari send
 * `pointerdown` to a disabled button, only not `click`. A browser that
 * sends nothing just doesn't shake, and the control stays disabled. So a press on one is answered
 * with a short shake, side to side and settling, the way a wrong
 * password shakes a field: it says "not now" without a word. It plays on
 * the control itself as a one-off animation, so each press restarts it
 * cleanly and no class is left behind. Under reduced motion it doesn't
 * play.
 */

/** How long a shake lasts, in ms: one of the four durations. */
export const SHAKE_MS = 250;

/** Side to side, each swing smaller, back to rest. */
const SHAKE: Keyframe[] = [
  { translate: '0' },
  { translate: '-4px' },
  { translate: '4px' },
  { translate: '-3px' },
  { translate: '2px' },
  { translate: '0' },
];

const reduced = (): boolean =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Shakes an element, once. */
export function shake(element: Element): void {
  if (reduced() || typeof element.animate !== 'function') return;
  for (const running of element.getAnimations?.() ?? [])
    if (running.id === 'refuse') running.cancel();
  element.animate(SHAKE, {
    duration: SHAKE_MS,
    easing: 'ease-out',
    id: 'refuse',
  });
}

/**
 * A `pointerdown` handler that shakes the control when it is disabled,
 * after the app's own handler, which it wraps.
 */
export const refuseWhenDisabled =
  <T extends Element>(
    handler?: PointerEventHandler<T>,
  ): PointerEventHandler<T> =>
  (event: PointerEvent<T>) => {
    handler?.(event);
    const control = event.currentTarget;
    if (
      control.hasAttribute('data-disabled') ||
      control.hasAttribute('disabled')
    )
      shake(control);
  };
