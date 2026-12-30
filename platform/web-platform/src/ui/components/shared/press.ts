import type { PointerEvent, PointerEventHandler } from 'react';
import { shake } from './shake.ts';

const SHOWN_MS = 120;

const lifting = new WeakMap<Element, ReturnType<typeof setTimeout>>();

const hold = (control: Element): void => {
  const since = performance.now();
  clearTimeout(lifting.get(control));
  control.setAttribute('data-pressed', '');
  const lift = (event: Event) => {
    removeEventListener('pointerup', lift);
    removeEventListener('pointercancel', lift);
    const tapped = event.type === 'pointerup';
    const left = tapped ? SHOWN_MS - (performance.now() - since) : 0;
    lifting.set(
      control,
      setTimeout(
        () => control.removeAttribute('data-pressed'),
        Math.max(0, left),
      ),
    );
  };
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);
};

const onceTapped = (control: Element, onPress: () => void): void => {
  control.addEventListener('click', onPress, { once: true });
  addEventListener(
    'pointerdown',
    () => control.removeEventListener('click', onPress),
    { once: true, capture: true },
  );
};

export const answerPress =
  <T extends Element>(
    handler?: PointerEventHandler<T>,
    onPress?: () => void,
  ): PointerEventHandler<T> =>
  (event: PointerEvent<T>) => {
    handler?.(event);
    const control = event.currentTarget;
    if (
      control.hasAttribute('data-disabled') ||
      control.hasAttribute('disabled')
    )
      return shake(control);
    if (
      event.button !== 0 ||
      control.hasAttribute('data-pending') ||
      control.hasAttribute('data-readonly')
    )
      return;
    hold(control);
    if (onPress !== undefined) onceTapped(control, onPress);
  };
