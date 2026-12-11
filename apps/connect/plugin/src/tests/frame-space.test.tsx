import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { useWholeScreen } from '../ui/frame/fill.ts';
import { followFrameInsets } from '../ui/frame/space.ts';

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

it('asks the Hub for the whole screen, and gives it back when it leaves', () => {
  const hub = { postMessage: vi.fn() };
  framedBy(hub);
  const Filling = ({ on }: { readonly on: boolean }) => {
    useWholeScreen(on);
    return null;
  };
  const root = createRoot(document.createElement('div'));
  act(() => root.render(<Filling on={false} />));
  expect(hub.postMessage).not.toHaveBeenCalled();
  act(() => root.render(<Filling on />));
  act(() => root.unmount());
  expect(hub.postMessage.mock.calls.map(([said]) => said.fills)).toEqual([
    true,
    false,
  ]);
});
