import type { FocusEvent, MouseEvent } from 'react';

const KEYBOARDLESS = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]);

export const isField = (target: EventTarget | null): target is HTMLElement =>
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLElement && target.isContentEditable) ||
  (target instanceof HTMLInputElement &&
    !target.disabled &&
    !KEYBOARDLESS.has(target.type));

const TYPING = 'data-typing';

const ROOM_OVER_FIELD = 24;

const SETTLE_MS = 150;

const growing = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

const stay = (box: HTMLElement) => {
  clearTimeout(growing.get(box));
  growing.delete(box);
};

const coveredByBar = (box: HTMLElement) => {
  const bar = box.querySelector('[data-slot="dialog-bar"]');
  return bar === null
    ? 0
    : bar.getBoundingClientRect().bottom - box.getBoundingClientRect().top;
};

const ready = (box: HTMLElement, field: HTMLElement) => {
  stay(box);
  box.setAttribute(TYPING, '');
  const label = field instanceof HTMLInputElement ? field.labels?.[0] : null;
  const from = Math.min(
    field.getBoundingClientRect().top,
    label?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY,
  );
  const view = box.getBoundingClientRect();
  const covered = coveredByBar(box);
  const top =
    view.top +
    (covered === 0 ? ROOM_OVER_FIELD : covered + ROOM_OVER_FIELD / 2);
  const hidden =
    field.getBoundingClientRect().bottom > view.bottom - ROOM_OVER_FIELD;
  if (hidden || from < view.top + covered) box.scrollTop += from - top;
};

const fieldOf = (target: EventTarget | null) => {
  if (!(target instanceof Element)) return null;
  const label = target.closest('label');
  const field = isField(target) ? target : (label?.control ?? null);
  return isField(field) ? field : null;
};

export const typedIn = {
  onMouseDownCapture: (event: MouseEvent<HTMLElement>) => {
    const field = fieldOf(event.target);
    if (field !== null && field !== document.activeElement)
      ready(event.currentTarget, field);
  },
  onFocusCapture: (event: FocusEvent<HTMLElement>) => {
    if (isField(event.target)) ready(event.currentTarget, event.target);
  },
  onBlurCapture: (event: FocusEvent<HTMLElement>) => {
    if (!isField(event.target) || isField(event.relatedTarget)) return;
    const box = event.currentTarget;
    stay(box);
    growing.set(
      box,
      setTimeout(() => {
        growing.delete(box);
        if (box.isConnected && !isField(document.activeElement))
          box.removeAttribute(TYPING);
      }, SETTLE_MS),
    );
  },
};
