// @vitest-environment jsdom
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GestureProvider, GestureZone } from '../../shared/gesture/index.ts';
import {
  type BackSwipe,
  type BackSwipeOptions,
  useBackSwipe,
} from '../index.ts';
import { leaves } from '../use-back-swipe.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const WIDTH = 400;

// jsdom has no PointerEvent: a MouseEvent with a pointer id stands in.
const pointer = (type: string, x: number, y = 300) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: 0,
  });
  Object.assign(event, { pointerId: 1, pointerType: 'touch' });
  host.querySelector('[data-testid="zone"]')?.dispatchEvent(event);
};

// A touch event on the zone, as iOS sends alongside the pointer events.
const touch = (type: string, x: number) => {
  const target = host.querySelector('[data-testid="zone"]');
  const point = { identifier: 1, target, clientX: x, clientY: 300 };
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, {
    touches: type === 'touchend' ? [] : [point],
    changedTouches: [point],
  });
  target?.dispatchEvent(event);
  return event;
};

let host: HTMLDivElement;
let root: Root;
let back: BackSwipe;

function Probe(props: BackSwipeOptions) {
  back = useBackSwipe(props);
  return null;
}

const render = (options: Partial<BackSwipeOptions> = {}) => {
  const onBack = vi.fn();
  act(() =>
    root.render(
      <GestureProvider>
        <GestureZone data-testid="zone">
          <Probe width={WIDTH} onBack={onBack} {...options} />
        </GestureZone>
      </GestureProvider>,
    ),
  );
  return onBack;
};

// The finger through `xs`, one move every `ms`, without lifting.
const through = (xs: ReadonlyArray<number>, ms = 16) => {
  for (const x of xs) {
    act(() => vi.advanceTimersByTime(ms));
    act(() => pointer('pointermove', x));
  }
};

const FAKED: Parameters<typeof vi.useFakeTimers>[0] = {
  toFake: ['setInterval', 'clearInterval', 'setTimeout', 'performance'],
};

// Motion's frames run on the real animation frame: springs, instant in
// these tests, finish within a few of them.
const settle = async () => {
  vi.useRealTimers();
  await act(() => new Promise((done) => setTimeout(done, 60)));
  vi.useFakeTimers(FAKED);
};

const lift = async (x: number, rest = 0) => {
  act(() => vi.advanceTimersByTime(rest));
  act(() => pointer('pointerup', x));
  await settle();
};

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  vi.useFakeTimers(FAKED);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  MotionGlobalConfig.instantAnimations = false;
});

describe('useBackSwipe', () => {
  it('follows the finger 1:1, with the progress the screen below reads', () => {
    render();
    act(() => pointer('pointerdown', 100));
    through([120, 160, 200]);
    expect(back.dragging).toBe(true);
    expect(back.x.get()).toBe(100);
    expect(back.progress.get()).toBe(0.25);
  });

  it('leaves past half the width, then calls onBack', async () => {
    const onBack = render();
    act(() => pointer('pointerdown', 50));
    through([100, 150, 200, 250, 300]);
    await lift(300, 120);
    expect(back.x.get()).toBe(WIDTH);
    expect(back.progress.get()).toBe(1);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('stays from a short drag set down slowly', async () => {
    const onBack = render();
    act(() => pointer('pointerdown', 50));
    through([80, 110, 140]);
    await lift(140, 120);
    expect(back.x.get()).toBe(0);
    expect(onBack).not.toHaveBeenCalled();
  });

  it('leaves from a short flick', async () => {
    const onBack = render();
    act(() => pointer('pointerdown', 50));
    through([70, 90, 110, 130], 10);
    await lift(140);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('stays when the finger came back more than 10px, even past half', async () => {
    const onBack = render();
    act(() => pointer('pointerdown', 50));
    through([150, 250, 350]);
    through([345, 335, 330], 40);
    await lift(330, 120);
    expect(back.x.get()).toBe(0);
    expect(onBack).not.toHaveBeenCalled();
  });

  it('pulled left of rest gives with tension, never past 16px', () => {
    render();
    act(() => pointer('pointerdown', 200));
    through([220, 200, 100, 0]);
    expect(back.x.get()).toBeLessThan(0);
    expect(back.x.get()).toBeGreaterThan(-16);
  });

  it('takes the screen off from a button, then calls onBack', async () => {
    const onBack = render();
    act(() => back.back());
    await settle();
    expect(back.x.get()).toBe(WIDTH);
    expect(onBack).toHaveBeenCalledTimes(1);
    act(() => back.reset());
    expect(back.x.get()).toBe(0);
  });

  it('lets a tapped back button take the screen off, though the tap never swiped', async () => {
    const onBack = render();
    act(() => pointer('pointerdown', 50));
    act(() => back.back());
    act(() => pointer('pointerup', 50));
    await settle();
    expect(back.x.get()).toBe(WIDTH);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('keeps the left edge from the browser while enabled', () => {
    render();
    act(() => pointer('pointerdown', 5));
    const start = touch('touchstart', 5);
    act(() => pointer('pointerup', 5));
    touch('touchend', 5);
    expect(start.defaultPrevented).toBe(true);
  });

  it('without its spring, goes back the moment a swipe lets go, from where it was', () => {
    const onBack = render({ springOff: false });
    act(() => pointer('pointerdown', 50));
    through([100, 150, 200, 250, 300]);
    act(() => vi.advanceTimersByTime(120));
    act(() => pointer('pointerup', 300));
    expect(onBack).toHaveBeenCalledOnce();
    expect(onBack.mock.calls[0]?.[0]).toMatchObject({ from: 250 });
    expect(back.x.get()).toBe(250);
  });

  it('without its spring, a back button goes back at once, from rest', () => {
    const onBack = render({ springOff: false });
    act(() => back.back());
    expect(onBack).toHaveBeenCalledWith({ from: 0, velocity: 0 });
  });

  it('takes the screen from where it is, even short of rest, without a jump', () => {
    render();
    act(() => back.x.jump(-60));
    act(() => pointer('pointerdown', 100));
    through([110, 120, 130]);
    expect(back.x.get()).toBe(-30);
  });

  it('says when fingers take the screen', () => {
    const onTake = vi.fn();
    render({ onTake });
    act(() => pointer('pointerdown', 50));
    through([80, 110]);
    expect(onTake).toHaveBeenCalledOnce();
  });

  it('reads its width when fingers take it, from a function', () => {
    render({ width: () => 200 });
    act(() => pointer('pointerdown', 50));
    through([100, 150]);
    expect(back.progress.get()).toBe(0.5);
  });

  it('hears nothing while disabled', async () => {
    const onBack = render({ enabled: false });
    act(() => pointer('pointerdown', 50));
    through([150, 250, 350]);
    await lift(350);
    expect(back.x.get()).toBe(0);
    expect(onBack).not.toHaveBeenCalled();
  });
});

describe('leaves', () => {
  const at = (offset: number, velocity: number, furthest = offset) => ({
    offset,
    velocity,
    projected: offset,
    furthest,
  });

  it('on a projected half of the width, or a 500 px/s flick', () => {
    expect(leaves(200, at(200, 0), 400)).toBe(true);
    expect(leaves(150, at(150, 400), 400)).toBe(true);
    expect(leaves(20, at(20, 500), 400)).toBe(true);
    expect(leaves(150, at(150, 0), 400)).toBe(false);
  });

  it('never while moving back faster than 100 px/s', () => {
    expect(leaves(390, at(390, -150), 400)).toBe(false);
    expect(leaves(390, at(390, -50), 400)).toBe(true);
  });
});
