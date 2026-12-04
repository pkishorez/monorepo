// @vitest-environment jsdom
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GestureProvider, GestureZone } from '../../shared/gesture/index.ts';
import {
  type ForwardSwipe,
  type ForwardSwipeOptions,
  useForwardSwipe,
} from '../index.ts';
import { comes } from '../use-forward-swipe.ts';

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
let forward: ForwardSwipe;

function Probe(props: ForwardSwipeOptions) {
  forward = useForwardSwipe(props);
  return null;
}

const render = (options: Partial<ForwardSwipeOptions> = {}) => {
  const onForward = vi.fn();
  act(() =>
    root.render(
      <GestureProvider>
        <GestureZone data-testid="zone">
          <Probe width={WIDTH} onForward={onForward} {...options} />
        </GestureZone>
      </GestureProvider>,
    ),
  );
  return onForward;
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

describe('useForwardSwipe', () => {
  it('brings the screen ahead in 1:1 from the right, with its progress', () => {
    render();
    act(() => pointer('pointerdown', 350));
    through([330, 290, 250]);
    expect(forward.dragging).toBe(true);
    expect(forward.in.get()).toBe(100);
    expect(forward.progress.get()).toBe(0.25);
  });

  it('comes past half the width, calling onForward the moment it lets go', () => {
    const onForward = render();
    act(() => pointer('pointerdown', 380));
    through([330, 280, 230, 180, 130]);
    act(() => vi.advanceTimersByTime(120));
    act(() => pointer('pointerup', 130));
    expect(onForward).toHaveBeenCalledOnce();
    expect(onForward.mock.calls[0]?.[0]).toMatchObject({ from: 250 });
    expect(forward.in.get()).toBe(250);
  });

  it('goes back from a short drag set down slowly', async () => {
    const onForward = render();
    act(() => pointer('pointerdown', 380));
    through([350, 320, 290]);
    await lift(290, 120);
    expect(forward.in.get()).toBe(0);
    expect(onForward).not.toHaveBeenCalled();
  });

  it('comes from a short flick', () => {
    const onForward = render();
    act(() => pointer('pointerdown', 380));
    through([360, 340, 320, 300], 10);
    act(() => pointer('pointerup', 290));
    expect(onForward).toHaveBeenCalledOnce();
  });

  it('never pulls past the width, nor right of rest', () => {
    render();
    act(() => pointer('pointerdown', 390));
    through([300, 100, -100, -300]);
    expect(forward.in.get()).toBe(WIDTH);
  });

  it('says when fingers take it', () => {
    const onTake = vi.fn();
    render({ onTake });
    act(() => pointer('pointerdown', 350));
    through([320, 290]);
    expect(onTake).toHaveBeenCalledOnce();
  });

  it('keeps the right edge from the browser while enabled', () => {
    render();
    const edge = innerWidth - 5;
    act(() => pointer('pointerdown', edge));
    const start = touch('touchstart', edge);
    act(() => pointer('pointerup', edge));
    touch('touchend', edge);
    expect(start.defaultPrevented).toBe(true);
  });

  it('hears nothing while disabled', async () => {
    const onForward = render({ enabled: false });
    act(() => pointer('pointerdown', 380));
    through([280, 180, 80]);
    await lift(80);
    expect(forward.in.get()).toBe(0);
    expect(onForward).not.toHaveBeenCalled();
  });

  it('puts it away at once on reset', () => {
    render();
    act(() => pointer('pointerdown', 350));
    through([300, 250]);
    act(() => forward.reset());
    expect(forward.in.get()).toBe(0);
  });
});

describe('comes', () => {
  const at = (offset: number, velocity: number, furthest = offset) => ({
    offset,
    velocity,
    projected: offset,
    furthest,
  });

  it('on a projected half of the width, or a 500 px/s flick', () => {
    expect(comes(200, at(200, 0), 400)).toBe(true);
    expect(comes(20, at(20, 500), 400)).toBe(true);
    expect(comes(150, at(150, 0), 400)).toBe(false);
  });

  it('never when the finger came back more than 10px', () => {
    expect(comes(300, at(300, 0, 320), 400)).toBe(false);
  });
});
