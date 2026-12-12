import type { PointerEvent, PointerEventHandler } from 'react';

export const SHAKE_MS = 250;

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
