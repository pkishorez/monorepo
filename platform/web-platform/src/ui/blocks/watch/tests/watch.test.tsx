import { MotionGlobalConfig } from 'motion/react';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Watch, type WatchProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const RECTS: Record<
  string,
  { top: number; left: number; width: number; height: number }
> = {
  'watch-stage': { top: 40, left: 0, width: 400, height: 225 },
  'watch-slot': { top: 700, left: 16, width: 80, height: 45 },
  'watch-mini': { top: 690, left: 8, width: 384, height: 64 },
};

let host: HTMLDivElement;
let root: Root;
let reduced = true;

const touch = (type: string, target: Element, x: number, y: number) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: 0,
  });
  Object.assign(event, { pointerId: 1, pointerType: 'touch' });
  target.dispatchEvent(event);
};

const swipe = (target: Element, by: number, steps = 20) => {
  act(() => touch('pointerdown', target, 200, 100));
  for (let step = 1; step <= steps; step += 1) {
    act(() => vi.advanceTimersByTime(16));
    act(() => touch('pointermove', target, 200, 100 + (by * step) / steps));
  }
  act(() => touch('pointerup', target, 200, 100 + by));
};

const settle = () => act(async () => vi.advanceTimersByTimeAsync(1000));

const part = (slot: string) =>
  document.querySelector<HTMLElement>(`[data-slot="${slot}"]`)!;

const button = (name: string) =>
  document.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!;

const VIDEO = <video data-testid="video" muted playsInline />;

const render = (props: Partial<WatchProps> = {}) =>
  act(() =>
    root.render(
      <Watch
        video={VIDEO}
        title="How tides work"
        line="Ocean school · 4 min"
        onClose={() => {}}
        {...props}
      >
        <p>About the moon.</p>
      </Watch>,
    ),
  );

beforeEach(() => {
  reduced = true;
  MotionGlobalConfig.instantAnimations = true;
  window.matchMedia = (query: string) =>
    ({
      matches: query.includes('reduce') ? reduced : false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: Element) {
      const rect = RECTS[this.getAttribute('data-slot') ?? ''] ?? {
        top: 0,
        left: 0,
        width: 0,
        height: 0,
      };
      return {
        ...rect,
        x: rect.left,
        y: rect.top,
        right: rect.left + rect.width,
        bottom: rect.top + rect.height,
        toJSON: () => rect,
      } as DOMRect;
    },
  );
  vi.useFakeTimers({
    toFake: [
      'setInterval',
      'clearInterval',
      'setTimeout',
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
    ],
  });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await settle();
  act(() => root.unmount());
  await settle();
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  MotionGlobalConfig.instantAnimations = false;
});

describe('Watch', () => {
  it('opens as a page over the app, the mini player out of reach', () => {
    render();
    expect(part('watch-page').getAttribute('role')).toBe('dialog');
    expect(part('watch-page').getAttribute('aria-label')).toBe(
      'How tides work',
    );
    expect(part('watch-page').textContent).toContain('About the moon.');
    expect(part('watch-mini').hasAttribute('inert')).toBe(true);
    expect(part('watch-page').hasAttribute('inert')).toBe(false);
  });

  it('puts the video over the stage, as wide as the page', async () => {
    render();
    await settle();
    const box = part('watch-video');
    expect(box.style.top).toBe('40px');
    expect(box.style.width).toBe('400px');
    expect(box.style.height).toBe('225px');
  });

  it('keeps the same video element, playing, as it minimizes and opens', () => {
    render({ minimized: false });
    const video = document.querySelector('[data-testid="video"]');
    render({ minimized: true });
    expect(document.querySelector('[data-testid="video"]')).toBe(video);
    render({ minimized: false });
    expect(document.querySelector('[data-testid="video"]')).toBe(video);
  });

  it('minimizes with its chevron, and with Escape', () => {
    const onMinimizedChange = vi.fn();
    render({ minimized: false, onMinimizedChange });
    act(() => button('Minimize').click());
    expect(onMinimizedChange).toHaveBeenLastCalledWith(true);
    onMinimizedChange.mockClear();
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onMinimizedChange).toHaveBeenLastCalledWith(true);
  });

  it('leaves Escape to a dialog open over it', () => {
    const onMinimizedChange = vi.fn();
    render({ minimized: false, onMinimizedChange });
    const other = document.createElement('div');
    other.setAttribute('role', 'dialog');
    document.body.appendChild(other);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    other.remove();
    expect(onMinimizedChange).not.toHaveBeenCalled();
  });

  it('gives the page back to the app while minimized', () => {
    render({ minimized: true });
    expect(part('watch-page').hasAttribute('inert')).toBe(true);
    expect(part('watch-page').hasAttribute('role')).toBe(false);
    expect(part('watch-page').hasAttribute('data-minimized')).toBe(true);
    expect(part('watch-mini').hasAttribute('inert')).toBe(false);
    expect(part('watch-mini').textContent).toContain('How tides work');
  });

  it('opens again from a press on the mini player', () => {
    const onMinimizedChange = vi.fn();
    render({ minimized: true, onMinimizedChange });
    act(() => button('Open How tides work').click());
    expect(onMinimizedChange).toHaveBeenLastCalledWith(false);
  });

  it('closes from the mini player, once it has gone', async () => {
    const onClose = vi.fn();
    render({ minimized: true, onClose });
    act(() => button('Close').click());
    await settle();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps its own state when the app does not', () => {
    render({ defaultMinimized: false });
    act(() => button('Minimize').click());
    expect(part('watch-page').hasAttribute('data-minimized')).toBe(true);
    act(() => button('Open How tides work').click());
    expect(part('watch-page').hasAttribute('data-minimized')).toBe(false);
  });

  it('plays and pauses the video from the mini player', () => {
    const play = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockImplementation(function (this: HTMLMediaElement) {
        Object.defineProperty(this, 'paused', {
          value: false,
          configurable: true,
        });
        this.dispatchEvent(new Event('play'));
        return Promise.resolve();
      });
    render({ minimized: true });
    act(() => button('Play').click());
    expect(play).toHaveBeenCalledTimes(1);
    expect(button('Pause')).not.toBeNull();
  });

  it('follows a swipe down to the mini player', async () => {
    const onMinimizedChange = vi.fn();
    render({ minimized: false, onMinimizedChange });
    swipe(part('watch-video'), 400);
    await settle();
    expect(onMinimizedChange).toHaveBeenLastCalledWith(true);
  });

  it('springs back from a short, slow swipe down', async () => {
    const onMinimizedChange = vi.fn();
    render({ minimized: false, onMinimizedChange });
    swipe(part('watch-video'), 120, 60);
    await settle();
    expect(onMinimizedChange).not.toHaveBeenCalled();
    expect(part('watch-video').style.transform).toBe('none');
  });

  it('opens again from a swipe up on the mini player', async () => {
    const onMinimizedChange = vi.fn();
    render({ minimized: true, onMinimizedChange });
    swipe(part('watch-mini'), -400);
    await settle();
    expect(onMinimizedChange).toHaveBeenLastCalledWith(false);
  });

  it('closes on a swipe down on the mini player', async () => {
    const onClose = vi.fn();
    render({ minimized: true, onClose });
    swipe(part('watch-mini'), 80, 8);
    await settle();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes with motion too, once it looks gone', async () => {
    reduced = false;
    const onClose = vi.fn();
    render({ minimized: true, onClose });
    act(() => button('Close').click());
    await settle();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('starts minimized in place, with nothing moving', () => {
    reduced = false;
    render({ minimized: true });
    expect(part('watch-mini').style.opacity).toBe('1');
  });
});

function Controlled() {
  const [minimized, setMinimized] = useState(false);
  return (
    <Watch
      video={VIDEO}
      title="How tides work"
      minimized={minimized}
      onMinimizedChange={setMinimized}
      onClose={() => {}}
    />
  );
}

it('works with the state the app keeps', () => {
  act(() => root.render(<Controlled />));
  act(() => button('Minimize').click());
  expect(part('watch-page').hasAttribute('data-minimized')).toBe(true);
});
