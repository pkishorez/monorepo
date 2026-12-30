import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Page } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const WORDS = { busy: 'Checking', done: 'Up to date', failed: 'No answer' };

let host: HTMLDivElement;
let root: Root;
const onRefresh = vi.fn();

const draw = (busy: boolean, failed = false) =>
  act(() =>
    root.render(
      <Page
        header={<h1>Computers</h1>}
        refresh={{ busy, failed, words: WORDS, onRefresh }}
      >
        <p>Ada-MacBook</p>
      </Page>,
    ),
  );

const pointer = (type: string, y: number) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: 100,
    clientY: y,
    button: 0,
  });
  Object.assign(event, { pointerId: 1, pointerType: 'touch' });
  act(() => void host.querySelector('p')?.dispatchEvent(event));
};

const pull = (to: number) => {
  pointer('pointerdown', 0);
  for (let step = 1; step <= 5; step += 1) {
    wait(16);
    pointer('pointermove', (to * step) / 5);
  }
  pointer('pointerup', to);
};

const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

const phase = () =>
  host.querySelector<HTMLElement>('[data-slot="page-refresh"]')?.dataset[
    'phase'
  ];

const said = () => host.querySelector('[role="status"]')?.textContent;

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  vi.useFakeTimers({
    toFake: [
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
      'performance',
      'Date',
    ],
  });
  onRefresh.mockClear();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  MotionGlobalConfig.instantAnimations = false;
});

describe('a Page that refreshes', () => {
  it('asks once when pulled past its distance, says how it went, then leaves', async () => {
    draw(false);
    pull(200);
    await act(async () => {});
    expect(onRefresh).toHaveBeenCalledTimes(1);
    draw(true);
    wait(5000);
    expect([phase(), said()]).toEqual(['asking', 'Checking']);
    draw(false);
    wait(0);
    expect([phase(), said()]).toEqual(['ended', 'Up to date']);
    wait(400);
    expect([phase(), said()]).toEqual(['left', '']);
  });

  it('is seen for long enough, and longer when it failed', async () => {
    draw(false);
    pull(200);
    await act(async () => {});
    draw(true);
    draw(false, true);
    wait(400);
    expect(phase()).toBe('asking');
    wait(100);
    expect([phase(), said()]).toEqual(['ended', 'No answer']);
    wait(1400);
    expect(phase()).toBe('ended');
    wait(100);
    expect(phase()).toBe('left');
  });

  it('stays where it is when it was not pulled, such as for a button elsewhere', () => {
    draw(false);
    draw(true);
    wait(1000);
    expect([phase(), said()]).toEqual(['idle', '']);
  });

  it('asks nothing when let go early', async () => {
    draw(false);
    pull(40);
    await act(async () => {});
    expect(onRefresh).not.toHaveBeenCalled();
    expect([phase(), said()]).toEqual(['idle', '']);
  });

  it('leaves its header outside of what moves', () => {
    draw(false);
    const zone = host.querySelector('[data-slot="gesture-zone"]');
    expect(zone?.contains(host.querySelector('h1'))).toBe(false);
    expect(zone?.contains(host.querySelector('p'))).toBe(true);
  });
});
