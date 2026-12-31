import { Effect } from 'effect';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { View } from '../../../renderers/react/view/public.ts';
import type { AppRuntime } from '../../../shared/app/index.ts';
import { Act, Flow, Scene } from '../../index.ts';
import type { Progress, Speed } from '../../types.ts';
import {
  asks,
  backToTheFirst,
  button,
  DeskView,
  list,
  start,
  world,
} from './app.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });

let element: HTMLDivElement;
let root: Root;
let app: AppRuntime;

const App = View.app(DeskView, {
  startsFresh: true,
  layer: world.layer,
  attach: [
    (runtime: AppRuntime) => {
      app = runtime;
      return () => {};
    },
  ],
});

beforeEach(async () => {
  element = document.createElement('div');
  document.body.append(element);
  root = createRoot(element);
  root.render(<App />);
  await expect.poll(() => element.textContent).toContain('Desk');
});

afterEach(() => {
  root.unmount();
  element.remove();
});

const play = (
  path: Parameters<typeof Flow.play>[1],
  speed: Speed = 'instant',
  onProgress?: (progress: Progress) => Effect.Effect<void>,
) =>
  Effect.runPromise(
    Flow.play(Scene.stage(app, world), path, {
      speed,
      ...(onProgress && { onProgress }),
    }),
  );

const seen = () => {
  const all: Array<string> = [];
  const look = () => {
    const now = element.querySelector('main')?.textContent;
    if (now != null && all.at(-1) !== now) all.push(now);
  };
  const observer = new MutationObserver(look);
  observer.observe(element, {
    subtree: true,
    childList: true,
    characterData: true,
  });
  return all;
};

describe('playing a Flow', () => {
  it('plays each at Instant, whatever time its Fakes take', async () => {
    const before = performance.now();
    for (const id of Flow.under(Flow.list(world), null)) {
      const { story } = Flow.list(world).flows.find((one) => one.id === id)!;
      expect(await play(Flow.pathThrough(world, story))).toMatchObject({
        ok: true,
        failure: null,
      });
    }
    expect(performance.now() - before).toBeLessThan(5_000);
  });

  it('lets what goes on behind take the time it was given', async () => {
    const { steps } = await play(backToTheFirst);
    expect(steps.at(-1)!.to).toBeGreaterThanOrEqual(10);
    expect(steps.at(-1)!.to).toBeLessThan(12);
  });

  it('shows the same at Instant as when watched', async () => {
    const whenInstant = seen();
    expect((await play(backToTheFirst)).ok).toBe(true);
    const instant = whenInstant.splice(0);
    const whenWatched = seen();
    expect((await play(backToTheFirst, 20)).ok).toBe(true);
    const short = (all: ReadonlyArray<string>) =>
      all.filter((each) => !each.startsWith('Desk'));
    expect(short(whenWatched)).toEqual(short(instant));
  });

  it('tells where it is as it goes', async () => {
    const told: Array<readonly [number, number | null]> = [];
    await play(start.next(asks('tea', 10)), 'instant', ({ step, act }) =>
      Effect.sync(() => void told.push([step, act])),
    );
    expect(told).toEqual([
      [0, null],
      [1, 0],
      [1, 1],
      [1, 2],
      [1, null],
    ]);
  });

  it('stops at what a person could not do, and says why', async () => {
    const { ok, failure, steps } = await play(
      start
        .next(list.step('Presses nothing', { do: [Act.click(button('Nope'))] }))
        .next(asks('tea', 1)),
    );
    expect(ok).toBe(false);
    expect(failure).toEqual({
      step: 1,
      act: 0,
      reason: 'Taps “Nope”: no button "Nope"',
    });
    expect(steps.map((each) => [each.ok, each.from === null])).toEqual([
      [true, false],
      [false, false],
      [false, true],
    ]);
  }, 20_000);
});
