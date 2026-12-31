import { act, createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { motionValue } from 'motion/react';
import { beforeAll, expect, it, vi } from 'vitest';
import { PutAway } from '../view/put-away.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

const pull = (...path: ReadonlyArray<number>) => {
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  const root = createRoot(host);
  const onAway = vi.fn();
  const y = motionValue(0);
  act(() =>
    root.render(
      <PutAway
        isOn
        isShown
        sheet={createRef()}
        y={y}
        onAway={onAway}
        className=""
      >
        <p>Flows</p>
      </PutAway>,
    ),
  );
  const fire = (type: string, clientY: number) =>
    act(() => {
      const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: 100,
        clientY,
      });
      Object.assign(event, { pointerId: 1, pointerType: 'pen' });
      host.querySelector('p')?.dispatchEvent(event);
    });
  fire('pointerdown', 0);
  for (const at of path) fire('pointermove', at);
  return { fire, onAway, root, y };
};

it('follows the finger all the way back', () => {
  const { y, root } = pull(40, 80, 0);
  expect(y.get()).toBe(0);
  act(() => root.unmount());
});

it('puts nothing away once it is gone', async () => {
  const { fire, onAway, root, y } = pull(300, 700);
  fire('pointerup', 700);
  act(() => root.unmount());
  expect(y.isAnimating()).toBe(false);
  expect(onAway).not.toHaveBeenCalled();
});
