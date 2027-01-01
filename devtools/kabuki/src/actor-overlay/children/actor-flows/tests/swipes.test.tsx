import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { GestureProvider } from '@kestack/use-gesture';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import type { PartMark } from '../shape.ts';
import { Watching } from '../view/watching.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

beforeAll(() => {
  MotionGlobalConfig.instantAnimations = true;
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  HTMLElement.prototype.getBoundingClientRect = () =>
    new DOMRect(0, 0, 300, 44);
});

const roots: Array<Root> = [];

afterEach(() => act(() => roots.splice(0).forEach((root) => root.unmount())));

const watch = (current: number) => {
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  const onSeek = vi.fn();
  const onSpread = vi.fn();
  const root = createRoot(host);
  roots.push(root);
  const draw = (current: number) =>
    act(() =>
      root.render(
        <GestureProvider>
          <Watching
            rows={['One', 'Two', 'Three'].map((name, index) => ({
              name,
              about: null,
              mark: (index === current ? 'Now' : 'None') satisfies PartMark,
              why: null,
              acts: [],
              share: 0,
            }))}
            isSpread={false}
            onSpread={onSpread}
            top={() => null}
            back={null}
            said={null}
            toggle={null}
            controls={null}
            onSeek={onSeek}
          />
        </GestureProvider>,
      ),
    );
  draw(current);
  const drag = (
    on: string,
    from: number,
    to: number,
    { down = 0, midway = () => {} } = {},
  ) => {
    const target = host.querySelector(on);
    const fire = (type: string, x: number, y: number) =>
      act(() => {
        const event = new MouseEvent(type, {
          bubbles: true,
          cancelable: true,
          clientX: x,
          clientY: y,
        });
        Object.assign(event, { pointerId: 1, pointerType: 'pen' });
        target?.dispatchEvent(event);
      });
    fire('pointerdown', from, 100);
    fire('pointermove', (from + to) / 2, 100 + down / 2);
    midway();
    fire('pointermove', to, 100 + down);
    fire('pointerup', to, 100 + down);
  };
  return { drag, draw, onSeek, onSpread };
};

const STEP = '[aria-current=step]';

it('goes a step on or back with a swipe, and not past the ends', () => {
  for (const [current, from, to, gone] of [
    [1, 280, 20, 2],
    [1, 20, 280, 0],
    [2, 280, 20, null],
    [0, 20, 280, null],
  ] as const) {
    const { drag, onSeek } = watch(current);
    drag(STEP, from, to);
    expect(onSeek.mock.calls, `from ${current}`).toEqual(
      gone === null ? [] : [[gone]],
    );
  }
});

it('goes on from the step it was swiped at, though the flow goes on meanwhile', () => {
  const { drag, draw, onSeek } = watch(0);
  drag(STEP, 280, 20, { midway: () => draw(1) });
  expect(onSeek.mock.calls).toEqual([[1]]);
});

it('goes to the step the finger leaves the bar at', () => {
  const { drag, onSeek } = watch(0);
  drag('[role=group] button', 20, 280);
  expect(onSeek.mock.calls).toEqual([[2]]);
});

it('shows all steps with a swipe up', () => {
  const { drag, onSpread } = watch(0);
  drag(STEP, 100, 100, { down: -200 });
  expect(onSpread.mock.calls).toEqual([[true]]);
});
