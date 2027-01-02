import { Duration, Effect, Fiber } from 'effect';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { View } from '../../../renderers/react/view/public.ts';
import type { AppRuntime } from '../../../shared/app/index.ts';
import { Act, Flow, Locator } from '../../index.ts';
import type { Progress, Speed, Touch } from '../../types.ts';
import {
  asks,
  backToTheFirst,
  button,
  DeskLive,
  DeskView,
  flows,
  list,
  start,
  startsSlowly,
  world,
} from './app.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });

let element: HTMLDivElement;
let root: Root;
let app: AppRuntime;
let attached: PromiseWithResolvers<void>;

const App = View.app(DeskView, {
  startsFresh: true,
  layer: world.layer,
  attach: [
    (runtime: AppRuntime) => {
      app = runtime;
      attached.resolve();
      return () => {};
    },
  ],
});

beforeEach(async () => {
  attached = Promise.withResolvers();
  element = document.createElement('div');
  document.body.append(element);
  root = createRoot(element);
  root.render(<App />);
  await expect.poll(() => element.textContent).toContain('Desk');
  await attached.promise;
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
    Flow.play(Flow.stage(app, world), path, {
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
    expect((await play(backToTheFirst, 10)).ok).toBe(true);
    const short = (all: ReadonlyArray<string>) =>
      all.filter((each) => !each.startsWith('Desk'));
    expect(short(whenWatched)).toEqual(short(instant));
  });

  it('tells where it is as it goes', async () => {
    const told: Array<readonly [number, number | null]> = [];
    await play([start, asks('tea', 10)], 'instant', ({ step, act }) =>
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

  it('tells a Step done once all it must show is there, and only when watched', async () => {
    const toldAt = async (speed: Speed) => {
      const done: Array<readonly [number, boolean]> = [];
      await play([start, asks('tea', 10)], speed, ({ step, isDone }) =>
        Effect.sync(() => {
          if (isDone)
            done.push([step, element.textContent?.includes('tea') ?? false]);
        }),
      );
      return done;
    };
    expect(await toldAt(20)).toEqual([[1, true]]);
    expect(await toldAt('instant')).toEqual([]);
  });

  it('waits for whoever shows each touch, when watched, and tells none at Instant', async () => {
    const told = async (speed: Speed) => {
      const all: Array<string> = [];
      const stage = Flow.stage(app, world);
      const onTouch = ({ act, phase, element: { tagName } }: Touch) =>
        Effect.gen(function* () {
          const holding = () => element.querySelector('input')?.value;
          const before = holding();
          yield* stage.clock.sleep(Duration.millis(200));
          if (phase !== 'Leaves') expect(holding()).toBe(before);
          all.push(`${act} ${phase} ${tagName}, holding “${before}”`);
        });
      const { ok } = await Effect.runPromise(
        Flow.play(stage, [start, asks('tea', 1)], { speed, onTouch }),
      );
      expect(ok).toBe(true);
      return all;
    };
    expect(await told('instant')).toEqual([]);
    const watched = await told(20);
    expect(watched.pop()).toMatch('Click Leaves BUTTON');
    expect(watched).toEqual([
      'Type Goes INPUT, holding “”',
      'Type Presses INPUT, holding “”',
      'Type Types INPUT, holding “tea”',
      'Type Leaves INPUT, holding “tea”',
      'Click Goes BUTTON, holding “tea”',
      'Click Presses BUTTON, holding “tea”',
    ]);
  });

  it('types any text in three parts at most, each longer than the last', async () => {
    const text = 'tea with a little milk, and two of the biscuits';
    const told: Array<string> = [];
    const { ok } = await Effect.runPromise(
      Flow.play(Flow.stage(app, world), [start, asks(text, 1)], {
        speed: 20,
        onTouch: ({ phase }) =>
          Effect.sync(() => {
            if (phase === 'Types')
              told.push(element.querySelector('input')!.value);
          }),
      }),
    );
    expect(ok).toBe(true);
    expect(told).toEqual([
      'tea with a little',
      'tea with a little milk, and two',
      text,
    ]);
  });

  it('opens the app at once, however slowly the rest is watched', async () => {
    const told: Array<number> = [];
    const { ok } = await play(
      [startsSlowly, asks('tea', 1)],
      20,
      ({ step, at }) => Effect.sync(() => void (told[step] ??= at)),
    );
    expect(ok).toBe(true);
    expect(told[0]).toBe(0);
  });

  it('opens the app at the time it really is, however long its clock stood still', async () => {
    const stage = Flow.stage(app, world);
    stage.clock.setSpeed(0);
    await expect.poll(() => Date.now() - stage.clock.now()).toBeGreaterThan(50);
    const behind = await Effect.runPromise(
      Effect.gen(function* () {
        let most = 0;
        yield* Flow.play(stage, [start], {
          speed: 20,
          onProgress: ({ isDone }) =>
            Effect.sync(() => {
              if (isDone) most = Date.now() - stage.clock.now();
            }),
        });
        return most;
      }),
    );
    expect(behind).toBeLessThan(50);
  });

  it('gets to a later Step at once, stands still there, and goes on when time does', async () => {
    const stage = Flow.stage(app, world);
    const told: Array<number> = [];
    const report = Effect.runPromise(
      Flow.play(stage, backToTheFirst, {
        speed: 0,
        from: 5,
        onProgress: ({ step }) => Effect.sync(() => void told.push(step)),
      }),
    );
    await expect.poll(() => told).toEqual([5]);
    expect(element.textContent).toContain('Desk');
    const at = stage.clock.now();
    expect(stage.clock.speed()).toBe(0);
    stage.clock.setSpeed(20);
    expect(await report).toMatchObject({ ok: true });
    expect(new Set(told)).toEqual(new Set([5, 6]));
    expect(stage.clock.now()).toBeGreaterThan(at);
  });

  it('gets to an act of a Step at once, with what came before it done, and stands still there', async () => {
    const stage = Flow.stage(app, world);
    const told: Array<readonly [number, number | null]> = [];
    const report = Effect.runPromise(
      Flow.play(stage, backToTheFirst, {
        speed: 0,
        from: 1,
        fromAct: 2,
        onProgress: ({ step, act }) =>
          Effect.sync(() => void told.push([step, act])),
      }),
    );
    await expect.poll(() => told).toEqual([[1, 2]]);
    expect(element.querySelector('input')?.value).toBe('tea');
    expect(stage.clock.speed()).toBe(0);
    stage.clock.setSpeed(20);
    expect(await report).toMatchObject({ ok: true });
  });

  it('keeps the speed chosen while a Step is being told', async () => {
    const stage = Flow.stage(app, world);
    const report = Effect.runPromise(
      Flow.play(stage, backToTheFirst, {
        speed: 0,
        from: 5,
        onProgress: ({ step, act }) =>
          Effect.sync(() => {
            if (step === 5 && act === 0) stage.clock.setSpeed(20);
          }),
      }),
    );
    expect(await report).toMatchObject({ ok: true });
  });

  it('stands still at an opening that takes time', async () => {
    const told: Array<number> = [];
    const stage = Flow.stage(app, world);
    const playing = Effect.runFork(
      Flow.play(stage, [startsSlowly, asks('tea', 1)], {
        speed: 0,
        onProgress: ({ step }) => Effect.sync(() => void told.push(step)),
      }),
    );
    await expect.poll(() => element.textContent).toContain('Desk');
    await expect.poll(() => stage.clock.speed()).toBe(0);
    expect(told).toEqual([0]);
    await Effect.runPromise(Fiber.interrupt(playing));
  });

  it('leaves the app running and drawn when stopped while it opens', async () => {
    const stage = Flow.stage(app, world);
    const before = app.runtime;
    const playing = Effect.runFork(
      Flow.play(stage, [startsSlowly, asks('tea', 1)], { speed: 1 }),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    await Effect.runPromise(Fiber.interrupt(playing));
    expect(app.runtime).not.toBe(before);
    expect(app.runtime!.running).toBe(true);
    expect(element.textContent).toContain('Desk');
    expect(stage.clock.speed()).toBe(1);
  });

  it('leaves the app open to use when what it opens with is refused', async () => {
    const refused = Flow.opens('Opens with no such control', {
      at: list,
      do: [{ _tag: 'Control', fake: 'writer', control: 'Nope', payload: {} }],
    });
    expect((await play([refused])).failure).toEqual({
      step: 0,
      act: 0,
      reason: 'writer has no control Nope',
    });
    expect(app.runtime!.running).toBe(true);
    expect(element.textContent).toContain('Desk');
  });

  it('stops at what a person could not do, and says why', async () => {
    const { ok, failure, steps } = await play([
      start,
      list.step('Presses nothing', { do: [Act.click(button('Nope'))] }),
      asks('tea', 1),
    ]);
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

describe('showing a component in its states', () => {
  const desk = flows['the-desk'];

  const standsIn = (stage: ReturnType<typeof Flow.stage>, from: number) =>
    Effect.runFork(Flow.play(stage, desk, { speed: 0, from }));

  const field = () => element.querySelector('input')!;

  it('shows each in order, opens the app once, and changes what is there', async () => {
    const stage = Flow.stage(app, world);
    const told: Array<number> = [];
    const report = await Effect.runPromise(
      Flow.play(stage, desk, {
        speed: 20,
        onProgress: ({ step }) => Effect.sync(() => void told.push(step)),
      }),
    );
    expect(report).toMatchObject({ ok: true, failure: null });
    expect(told).toEqual([0, 1, 2]);
    expect(element.textContent).toContain('Writing');

    const opened = app.runtime;
    const empty = standsIn(stage, 0);
    await expect.poll(() => element.textContent).toContain('Desk');
    const same = field();
    await Effect.runPromise(Fiber.interrupt(empty));
    const typing = standsIn(stage, 1);
    await expect.poll(() => field().value).toBe('tea');
    expect(field()).toBe(same);
    expect(app.runtime).toBe(opened);
    await Effect.runPromise(Fiber.interrupt(typing));
  });

  it('answers a tap with the Actor’s own Update, and runs no work', async () => {
    const stage = Flow.stage(app, world);
    const typing = standsIn(stage, 1);
    await expect.poll(() => field()?.value).toBe('tea');
    element.querySelector('button')!.click();
    await expect.poll(() => element.textContent).toContain('Writing');
    stage.clock.forward(60_000);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(element.textContent).not.toContain('About tea');
    await Effect.runPromise(Fiber.interrupt(typing));
  });

  it('fails at a state its Actor can’t hold', async () => {
    const broken = Flow.states('The desk', DeskLive, {
      at: start,
      states: [
        { name: 'Empty' },
        { name: 'Broken', model: { draft: 3 as never } },
      ],
    });
    const { ok, failure } = await play(broken);
    expect(ok).toBe(false);
    expect(failure?.step).toBe(1);
    expect(failure?.reason).toContain('the Model put at Desk');
  });
});

describe('what a person does beside tapping and typing', () => {
  const log = Locator.role('log');

  const withLog = (height: number) => {
    const scroller = document.createElement('div');
    scroller.setAttribute('role', 'log');
    Object.defineProperties(scroller, {
      scrollHeight: { value: height },
      clientHeight: { value: 100 },
    });
    scroller.scrollTop = 500;
    element.append(scroller);
    return scroller;
  };

  const doing = (act: ReturnType<typeof Act.scroll>) =>
    list.step('Scrolls', { do: [act] });

  it('scrolls by as many screens at Instant as watched, and there bit by bit', async () => {
    for (const speed of ['instant', 10] as const) {
      const scroller = withLog(1_000);
      const wheels: Array<number> = [];
      scroller.addEventListener('wheel', ({ deltaY }) => wheels.push(deltaY));
      const { failure } = await play(
        [start, doing(Act.scroll(log, -2))],
        speed,
      );
      expect(failure).toBeNull();
      expect(scroller.scrollTop).toBeCloseTo(300, 0);
      expect(wheels.every((each) => each <= 0)).toBe(true);
      expect(wheels.length > 1).toBe(speed !== 'instant');
      scroller.remove();
    }
  });

  it('says when there is nothing to scroll', async () => {
    withLog(100);
    const { failure } = await play([start, doing(Act.scroll(log, -1))]);
    expect(failure?.reason).toBe('Scrolls up: it has nothing to scroll');
  });
});
