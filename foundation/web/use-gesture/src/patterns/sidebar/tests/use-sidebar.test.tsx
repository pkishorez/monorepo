import { animate, MotionGlobalConfig } from 'motion/react';
import type * as Motion from 'motion/react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GestureProvider,
  GestureZone,
  useGesture,
} from '../../../gesture/index.ts';
import { type Sidebar, type SidebarOptions, useSidebar } from '../index.ts';

vi.mock('motion/react', async (load) => {
  const motion = await load<typeof Motion>();
  return { ...motion, animate: vi.fn(motion.animate) };
});

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const pointer = (type: string, x: number, y = 100) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: 0,
  });
  Object.assign(event, { pointerId: 1, pointerType: 'touch' });
  const zone = host.querySelector('[data-testid="zone"]');
  zone?.dispatchEvent(event);
};

const second = (type: string, x: number) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: 300,
    button: 0,
  });
  Object.assign(event, { pointerId: 2, pointerType: 'touch' });
  host.querySelector('[data-testid="zone"]')?.dispatchEvent(event);
};

const touch = (type: string, x: number, y = 100) => {
  const target = host.querySelector('[data-testid="zone"]');
  const point = { identifier: 1, target, clientX: x, clientY: y };
  const event = new Event(type, { bubbles: true, cancelable: true });
  const touches = type === 'touchend' ? [] : [point];
  Object.assign(event, { touches, changedTouches: [point] });
  target?.dispatchEvent(event);
  return event;
};

const guarded = (x: number) => {
  act(() => pointer('pointerdown', x));
  const start = touch('touchstart', x);
  act(() => pointer('pointerup', x));
  touch('touchend', x);
  return start.defaultPrevented;
};

let host: HTMLDivElement;
let root: Root;
let sidebar: Sidebar;

function Probe(props: SidebarOptions) {
  sidebar = useSidebar(props);
  return null;
}

const render = (options: Partial<SidebarOptions> = {}) => {
  const onOpenChange = vi.fn();
  act(() =>
    root.render(
      <GestureProvider>
        <GestureZone data-testid="zone">
          <Probe
            side="left"
            width={200}
            onOpenChange={onOpenChange}
            {...options}
          />
        </GestureZone>
      </GestureProvider>,
    ),
  );
  return onOpenChange;
};

const remount = () => {
  act(() => root.unmount());
  root = createRoot(host);
};

const swipe = (from: number, to: number, ms = 16, rest = 0) => {
  act(() => pointer('pointerdown', from));
  for (let step = 1; step <= 5; step += 1) {
    act(() => vi.advanceTimersByTime(ms));
    act(() => pointer('pointermove', from + ((to - from) * step) / 5));
  }
  act(() => vi.advanceTimersByTime(rest));
  act(() => pointer('pointerup', to));
};

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  vi.useFakeTimers({
    toFake: ['setInterval', 'clearInterval', 'setTimeout', 'performance'],
  });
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

describe('useSidebar', () => {
  it('follows a Swipe and opens past COMMIT of its width', () => {
    const onOpenChange = render();
    expect(sidebar.x.get()).toBe(-200);
    act(() => pointer('pointerdown', 10));
    for (const x of [30, 60, 90, 120, 150]) {
      act(() => vi.advanceTimersByTime(16));
      act(() => pointer('pointermove', x));
    }
    expect(sidebar.dragging).toBe(true);
    expect(sidebar.x.get()).toBe(-60);
    act(() => vi.advanceTimersByTime(200));
    act(() => pointer('pointerup', 150));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(sidebar.open).toBe(true);
    expect(sidebar.dragging).toBe(false);
  });

  it('opens and closes from a third of its width or a flick, wherever the Swipe starts', () => {
    const cases = [
      {
        name: 'short and slow',
        open: false,
        swipe: [10, 60, 16, 200],
        ends: false,
      },
      {
        name: 'slow, a third',
        open: false,
        swipe: [10, 80, 16, 200],
        ends: true,
      },
      {
        name: 'slow, a third back',
        open: true,
        swipe: [150, 80, 16, 200],
        ends: false,
      },
      {
        name: 'short and slow back',
        open: true,
        swipe: [150, 100, 16, 200],
        ends: true,
      },
      { name: 'short flick', open: false, swipe: [10, 80, 10, 0], ends: true },
      {
        name: 'from anywhere',
        open: false,
        swipe: [100, 350, 16, 200],
        ends: true,
      },
      {
        name: 'back from anywhere',
        open: true,
        swipe: [300, 150, 16, 200],
        ends: false,
      },
    ] as const;
    for (const {
      name,
      open,
      swipe: [from, to, ms, rest],
      ends,
    } of cases) {
      remount();
      const onOpenChange = render({ defaultOpen: open });
      expect(sidebar.x.get(), name).toBe(open ? 0 : -200);
      swipe(from, to, ms, rest);
      expect(onOpenChange.mock.calls, name).toEqual(
        ends === open ? [] : [[ends]],
      );
      expect(sidebar.open, name).toBe(ends);
    }
  });

  it('opens only from its edge strip when `edge` opts in', () => {
    const onOpenChange = render({ edge: 24 });
    swipe(100, 350, 16, 200);
    expect(onOpenChange).not.toHaveBeenCalled();
    swipe(10, 250, 16, 200);
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  describe('over a zone inside that wants a Swipe right', () => {
    const inner = vi.fn();

    function Tabs() {
      useGesture({ directions: ['right'], onEnd: inner });
      return null;
    }

    const renderNested = () => {
      inner.mockClear();
      const onOpenChange = vi.fn();
      act(() =>
        root.render(
          <GestureProvider>
            <GestureZone>
              <Probe side="left" width={200} onOpenChange={onOpenChange} />
              <GestureZone data-testid="zone">
                <Tabs />
              </GestureZone>
            </GestureZone>
          </GestureProvider>,
        ),
      );
      return onOpenChange;
    };

    it('opens from a Swipe that starts in its edge strip', () => {
      const onOpenChange = renderNested();
      swipe(10, 250, 16, 200);
      expect(onOpenChange).toHaveBeenCalledWith(true);
      expect(inner.mock.lastCall?.[1]).toMatchObject({ interrupted: true });
    });

    it('leaves a Swipe that starts past the strip to the zone inside', () => {
      const onOpenChange = renderNested();
      swipe(100, 350, 16, 200);
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(inner.mock.lastCall?.[1]).toMatchObject({ interrupted: false });
    });

    it('leaves a touch of more fingers in the strip to the zone inside', () => {
      const onOpenChange = renderNested();
      act(() => pointer('pointerdown', 10));
      act(() => second('pointerdown', 200));
      for (let step = 1; step <= 5; step += 1) {
        act(() => vi.advanceTimersByTime(16));
        act(() => second('pointermove', 200 + step * 30));
      }
      act(() => second('pointerup', 350));
      act(() => pointer('pointerup', 10));
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(inner.mock.lastCall?.[1]).toMatchObject({ interrupted: false });
    });
  });

  it('works from the right edge', () => {
    const onOpenChange = render({ side: 'right', edge: 24 });
    expect(sidebar.x.get()).toBe(200);
    swipe(innerWidth - 10, innerWidth - 170, 16, 200);
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  describe('at its edge', () => {
    const right = () => innerWidth - 5;

    it('keeps its side from the browser’s edge swipe, closed and open, with or without an edge strip', () => {
      render();
      expect(guarded(5), 'left, closed').toBe(true);
      render({ open: true });
      expect(guarded(5), 'left, open').toBe(true);
      expect(guarded(100), 'left, open, past the edge').toBe(false);
      remount();
      render({ side: 'right' });
      expect(guarded(right()), 'right, closed').toBe(true);
      render({ side: 'right', open: true });
      expect(guarded(right()), 'right, open').toBe(true);
      remount();
      render({ edge: 40, open: true });
      expect(guarded(5), 'left, open, with an edge strip').toBe(true);
    });

    it('leaves the other edge to the browser while closed', () => {
      render();
      expect(guarded(right())).toBe(false);
      render({ side: 'right' });
      expect(guarded(5)).toBe(false);
    });

    it('closes from a flick that starts in the edge strip', () => {
      const onOpenChange = render({ defaultOpen: true });
      act(() => pointer('pointerdown', 20));
      expect(touch('touchstart', 20).defaultPrevented).toBe(true);
      const moves: Array<Event> = [];
      for (const x of [16, 12, 8, 4, 0]) {
        act(() => vi.advanceTimersByTime(4));
        act(() => pointer('pointermove', x));
        act(() => void moves.push(touch('touchmove', x)));
      }
      act(() => pointer('pointerup', 0));
      touch('touchend', 0);
      expect(moves.every((move) => move.defaultPrevented)).toBe(true);
      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(sidebar.open).toBe(false);
    });

    it('still closes from a drag after a touch in the edge strip', () => {
      const onOpenChange = render({ defaultOpen: true });
      expect(guarded(5)).toBe(true);
      swipe(300, 150, 16, 200);
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('gives the edge back when it is disabled', () => {
      render({ enabled: false });
      expect(guarded(5)).toBe(false);
      render({ enabled: false, open: true });
      expect(guarded(5)).toBe(false);
    });
  });

  it('takes as long to settle as `visualDuration` says', () => {
    const settling = () => vi.mocked(animate).mock.lastCall?.[2];
    render({ open: false });
    render({ open: true });
    expect(settling()).toMatchObject({ visualDuration: 0.13, bounce: 0 });
    render({ open: false, visualDuration: 0.25 });
    expect(settling()).toMatchObject({ visualDuration: 0.25, bounce: 0 });
  });

  it('stays shut or open when its width changes', () => {
    render({ open: false, width: 390 });
    render({ open: false, width: 1280 });
    expect(sidebar.x.get()).toBe(-1280);
    render({ open: false, width: 600 });
    expect(sidebar.x.get()).toBe(-600);
    remount();
    render({ open: true, width: 1280 });
    render({ open: true, width: 390 });
    expect(sidebar.x.get()).toBe(0);
  });

  it('follows `open` when the app controls it', () => {
    const onOpenChange = render({ open: false });
    swipe(10, 190, 16, 200);
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(sidebar.open).toBe(false);
    render({ open: true });
    expect(sidebar.open).toBe(true);
  });
});
