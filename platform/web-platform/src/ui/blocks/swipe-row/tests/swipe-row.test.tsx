import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { onFeedback, type Moment } from '../../../foundations/index.ts';
import { SwipeRow, type SwipeRowProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mouseEventAsPointer = (type: string, x: number, y = 20) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: 0,
  });
  Object.assign(event, { pointerId: 1, pointerType: 'touch' });
  host.querySelector('[data-testid="row"]')?.dispatchEvent(event);
};

const swipe = (to: number, { steps = 10, toY = 20 } = {}) => {
  act(() => mouseEventAsPointer('pointerdown', 100));
  for (let step = 1; step <= steps; step += 1) {
    act(() => vi.advanceTimersByTime(16));
    act(() =>
      mouseEventAsPointer(
        'pointermove',
        100 + ((to - 100) * step) / steps,
        20 + ((toY - 20) * step) / steps,
      ),
    );
  }
  act(() => mouseEventAsPointer('pointerup', to, toY));
};

let host: HTMLDivElement;
let root: Root;

const render = (props: Omit<SwipeRowProps, 'children'>) =>
  act(() =>
    root.render(
      <GestureProvider>
        <GestureZone>
          <SwipeRow {...props}>
            <div data-testid="row">A session</div>
          </SwipeRow>
        </GestureZone>
      </GestureProvider>,
    ),
  );

const settle = () => act(async () => vi.advanceTimersByTimeAsync(1000));

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  window.matchMedia = (query: string) =>
    ({
      matches: query.includes('reduce'),
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList;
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

describe('SwipeRow', () => {
  it('goes past 40% of its width the way it is swiped, then calls onSwipe', async () => {
    const onSwipe = vi.fn();
    render({ direction: 'right', onSwipe, label: 'Settle' });
    swipe(300, { steps: 20 });
    await settle();
    expect(onSwipe).toHaveBeenCalledTimes(1);
  });

  it('says once that letting go will act, though a flick slows on its way there', async () => {
    const said: Array<Moment> = [];
    const stop = onFeedback((moment) => said.push(moment));
    render({ direction: 'right', onSwipe: () => {} });
    act(() => mouseEventAsPointer('pointerdown', 100));
    for (const x of [130, 160, 162, 163, 164, 165, 166, 167, 168, 169, 300]) {
      act(() => vi.advanceTimersByTime(16));
      act(() => mouseEventAsPointer('pointermove', x));
    }
    act(() => mouseEventAsPointer('pointerup', 300));
    await settle();
    stop();
    expect(said).toEqual(['pass']);
  });

  it('springs home when let go short and slow', async () => {
    const onSwipe = vi.fn();
    render({ direction: 'right', onSwipe });
    swipe(200, { steps: 40 });
    await settle();
    expect(onSwipe).not.toHaveBeenCalled();
  });

  it('jumps home under reduced motion, rather than springing', async () => {
    MotionGlobalConfig.instantAnimations = false;
    render({ direction: 'right', onSwipe: () => {} });
    const moved = () =>
      (host.querySelector('[data-testid="row"]')!.parentElement as HTMLElement)
        .style.transform;
    swipe(200, { steps: 40 });
    await act(async () => vi.advanceTimersByTimeAsync(20));
    expect(moved()).toBe('none');
  });

  it('comes back afresh when drawn with a new key after it went, with motion', async () => {
    MotionGlobalConfig.instantAnimations = false;
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        addEventListener() {},
        removeEventListener() {},
      }) as unknown as MediaQueryList;
    let key = 0;
    const draw = () =>
      act(() =>
        root.render(
          <GestureProvider>
            <GestureZone>
              <SwipeRow
                key={key}
                direction="right"
                onSwipe={() => {
                  key += 1;
                  draw();
                }}
              >
                <div data-testid="row">A session</div>
              </SwipeRow>
            </GestureZone>
          </GestureProvider>,
        ),
      );
    draw();
    swipe(300, { steps: 20 });
    await act(async () => vi.advanceTimersByTimeAsync(1000));
    const zone = host
      .querySelector('[data-testid="row"]')!
      .closest<HTMLElement>('[data-slot="gesture-zone"]')!;
    expect(zone.style.height).not.toBe('0px');
    expect(zone.style.opacity).not.toBe('0');
  });

  it('goes on a fast flick, however short', async () => {
    const onSwipe = vi.fn();
    render({ direction: 'right', onSwipe });
    swipe(190, { steps: 5 });
    await settle();
    expect(onSwipe).toHaveBeenCalledTimes(1);
  });

  it('springs back to rest after its action when it returns, and swipes again', async () => {
    const onSwipe = vi.fn();
    render({ direction: 'left', onSwipe, returns: true, tone: 'quiet' });
    const row = host.querySelector('[data-testid="row"]')!;
    const zone = row.parentElement!.parentElement as HTMLElement;
    swipe(-200, { steps: 20 });
    await settle();
    swipe(-200, { steps: 20 });
    await settle();
    expect(onSwipe).toHaveBeenCalledTimes(2);
    expect(zone.style.height).toBe('');
    expect((row.parentElement as HTMLElement).style.transform).toBe('none');
  });

  it('leaves a swipe the other way, or down, to what is around it', async () => {
    const onSwipe = vi.fn();
    render({ direction: 'right', onSwipe });
    swipe(-200, { steps: 5 });
    swipe(100, { steps: 5, toY: 300 });
    await settle();
    expect(onSwipe).not.toHaveBeenCalled();
  });

  it('does nothing while not enabled', async () => {
    const onSwipe = vi.fn();
    render({ direction: 'right', onSwipe, enabled: false });
    swipe(350, { steps: 5 });
    await settle();
    expect(onSwipe).not.toHaveBeenCalled();
  });
});
