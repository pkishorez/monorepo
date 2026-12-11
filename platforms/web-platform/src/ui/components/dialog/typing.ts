import type { FocusEvent, MouseEvent } from 'react';

/*
 * A dialog at the top of a phone, while it is typed in. At rest it is as
 * tall as what it holds, up to the whole screen. A keyboard then covers
 * the lower half, so for as long as a field has focus the box keeps to the
 * top half and scrolls there, with that field brought to its top.
 *
 * Nothing is measured, as in a frame iOS tells the page nothing of the
 * keyboard. What matters is when: iOS notes where a field is as it takes
 * focus, and moves the whole page when the keyboard would cover it there.
 * So the box is ready on the press, before the focus it leads to, and iOS
 * finds the field clear of the keyboard and leaves the page alone.
 */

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

/** Whether focus here raises a keyboard. */
export const isField = (target: EventTarget | null): target is HTMLElement =>
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLElement && target.isContentEditable) ||
  (target instanceof HTMLInputElement &&
    !target.disabled &&
    !KEYBOARDLESS.has(target.type));

/** What the box wears while a field in it has focus. */
const TYPING = 'data-typing';

/** Room left over the field, as much as the box's own padding. */
const ROOM = 24;

/**
 * How long the box waits to grow back once a field loses focus. The press
 * that took focus away is still on its way to what it was aimed at, which
 * must not move from under the finger.
 */
const SETTLE_MS = 150;

const growing = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

const stay = (box: HTMLElement) => {
  clearTimeout(growing.get(box));
  growing.delete(box);
};

/** How much the bar at the box's top covers, when it has one. */
const coveredBy = (box: HTMLElement) => {
  const bar = box.querySelector('[data-slot="dialog-bar"]');
  return bar === null
    ? 0
    : bar.getBoundingClientRect().bottom - box.getBoundingClientRect().top;
};

/**
 * Keeps the box to the top half, with `field` in view: where it is when
 * that half shows it already, else at the top, its label with it.
 */
const ready = (box: HTMLElement, field: HTMLElement) => {
  stay(box);
  box.setAttribute(TYPING, '');
  const label = field instanceof HTMLInputElement ? field.labels?.[0] : null;
  const from = Math.min(
    field.getBoundingClientRect().top,
    label?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY,
  );
  const view = box.getBoundingClientRect();
  const covered = coveredBy(box);
  const top = view.top + (covered === 0 ? ROOM : covered + ROOM / 2);
  const hidden = field.getBoundingClientRect().bottom > view.bottom - ROOM;
  if (hidden || from < view.top + covered) box.scrollTop += from - top;
};

const fieldOf = (target: EventTarget | null) => {
  if (!(target instanceof Element)) return null;
  const label = target.closest('label');
  const field = isField(target) ? target : (label?.control ?? null);
  return isField(field) ? field : null;
};

/** What the box listens to, to be ready for a keyboard and then to rest. */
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
        if (!isField(document.activeElement)) box.removeAttribute(TYPING);
      }, SETTLE_MS),
    );
  },
};
