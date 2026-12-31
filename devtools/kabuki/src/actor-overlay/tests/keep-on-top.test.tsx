import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { keepOnTop } from '../view/keep-on-top.ts';

const shown: Array<string> = [];

const toggled = (element: HTMLElement, type: string, newState: string) =>
  element.dispatchEvent(
    Object.assign(new Event(type), { newState, oldState: 'closed' }),
  );

const popup = (name: string) => {
  const element = document.createElement('div');
  element.id = name;
  return document.body.appendChild(element);
};

const later = () => new Promise((resolve) => setTimeout(resolve, 5));

beforeEach(() => {
  shown.length = 0;
  Object.assign(HTMLElement.prototype, {
    showPopover(this: HTMLElement) {
      toggled(this, 'beforetoggle', 'open');
      shown.push(this.id);
      setTimeout(() => toggled(this, 'toggle', 'open'));
    },
    hidePopover() {},
  });
});

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

it('is over whatever opens before anything is painted, and does not fight a toast that wants to be on top too', async () => {
  const devtools = popup('devtools');
  const toast = popup('toast');
  const toastRises = ({ target }: Event) => {
    if (target !== toast && shown.length < 50) toast.showPopover();
  };
  document.addEventListener('toggle', toastRises, true);
  const letGo = keepOnTop(devtools);
  devtools.showPopover();
  popup('dialog').showPopover();
  await Promise.resolve();
  expect(shown.at(-1)).toBe('devtools');
  await later();
  await later();
  expect(shown).toEqual([
    'devtools',
    'dialog',
    'devtools',
    'toast',
    'devtools',
  ]);
  letGo();
  document.removeEventListener('toggle', toastRises, true);
  popup('last').showPopover();
  await later();
  expect(shown.at(-1)).toBe('last');
});
