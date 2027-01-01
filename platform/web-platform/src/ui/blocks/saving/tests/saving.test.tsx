import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { Saving } from '../index.ts';
import type { SavingStatus } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

it('lands a check only for a change that was on its way, and has one button, to why it failed', () => {
  const host = document.createElement('div');
  const root = createRoot(host);
  let asked = 0;
  const show = (status: SavingStatus) =>
    act(() =>
      root.render(<Saving status={status} why="Why" onWhy={() => asked++} />),
    );
  const check = () => host.querySelector('svg');

  show('saved');
  expect(check()).toBeNull();
  show('queued');
  expect(host.textContent).toBe('In queue');
  show('sending');
  show('saved');
  expect(check()).not.toBeNull();

  show('failed');
  act(() => host.querySelector('button')?.click());
  expect(asked).toBe(1);
  show('saved');
  expect(check()).toBeNull();
});
