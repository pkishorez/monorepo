import { afterEach, expect, it, vi } from 'vitest';
import { followFrameInsets } from '../ui/frame-insets.ts';

const framedBy = (parent: { postMessage: (message: unknown) => void }) =>
  Object.defineProperty(window, 'parent', {
    configurable: true,
    value: parent,
  });

afterEach(() => {
  framedBy(window);
  document.documentElement.removeAttribute('style');
});

it('asks the Hub for the room at its edges, and keeps only what the Hub says', () => {
  const hub = { postMessage: vi.fn() };
  framedBy(hub);
  const unfollow = followFrameInsets();
  expect(hub.postMessage).toHaveBeenCalledWith(
    { _tag: 'FrameInsetsAsked' },
    '*',
  );
  const insets = { _tag: 'FrameInsets', top: 0, right: 0, bottom: 0, left: 12 };
  window.dispatchEvent(
    new MessageEvent('message', { data: insets, source: window }),
  );
  expect(document.documentElement.style.getPropertyValue('--safe-left')).toBe(
    '',
  );
  window.dispatchEvent(
    new MessageEvent('message', {
      data: insets,
      source: hub as unknown as Window,
    }),
  );
  expect(document.documentElement.style.getPropertyValue('--safe-bottom')).toBe(
    '0px',
  );
  expect(document.documentElement.style.getPropertyValue('--safe-left')).toBe(
    '12px',
  );
  unfollow();
});

it('leaves a page that is not framed to the screen’s own safe areas', () => {
  const unfollow = followFrameInsets();
  expect(document.documentElement.style.getPropertyValue('--safe-bottom')).toBe(
    '',
  );
  unfollow();
});
