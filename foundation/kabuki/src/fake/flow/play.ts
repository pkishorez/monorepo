import { Duration, Effect, Option, Scheduler, Stream } from 'effect';
import type { AnyActor, LiveInstance, Runtime } from '../../core/index.ts';
import type { WorldClock } from '../clock.ts';
import { instancesIn, isOf } from '../instances.ts';
import { clickOn, failing, holdOn, reachable, typeInto } from '../locator.ts';
import { changedOn, later, NO_SCREEN } from '../on-screen.ts';
import type { Queue } from '../queue.ts';
import type { World } from '../scene.ts';
import { labelOf } from '../act.ts';
import type { Act } from '../act.ts';
import type { Opening, Path, Place, Step } from './flow.ts';
import { openingId, stepId } from './flow.ts';

/**
 * How fast a Flow plays: `instant`, as a test, where time passes only while a
 * Step waits; or a speed to watch it at, where 1 is as it would really be.
 */
export type Speed = 'instant' | number;

/** Where a playing Flow is: told as each act begins, and as each Step ends. */
export interface Progress {
  /** The opening is 0, its first Step 1. */
  readonly step: number;
  /** The act that begins, by its place in the Step; none once its acts are done. */
  readonly act: number | null;
  /** The seconds since it opened, on the world's clock. */
  readonly at: number;
}

export interface PlayedStep {
  readonly id: string;
  readonly name: string;
  readonly ok: boolean;
  /** When it began and ended, in seconds on the world's clock; none when it never began. */
  readonly from: number | null;
  readonly to: number | null;
}

/** What playing a Flow says, as plain data. */
export interface FlowReport {
  readonly ok: boolean;
  readonly steps: ReadonlyArray<PlayedStep>;
  readonly failure: {
    readonly step: number;
    /** The act that failed; none when what must be seen after it was not. */
    readonly act: number | null;
    readonly reason: string;
  } | null;
}

/** Where a Flow plays: what it needs of the Stage of `Scene.stage`. */
export interface FlowStage {
  readonly world: {
    readonly fakes: Stream.Stream<
      ReadonlyArray<{ readonly name: string; readonly value: unknown }>
    >;
    control(
      fake: string,
      control: string,
      payload: unknown,
    ): Effect.Effect<'done', string>;
  };
  readonly queue: Queue;
  readonly clock: WorldClock;
  readonly screen?: ParentNode;
  readonly open: (
    before: Effect.Effect<void, string>,
  ) => Effect.Effect<Runtime<any>, string>;
  readonly draw?: () => void;
}

const PATIENCE = 5_000;
const LONGEST = 30;
const REAL_TURN = 20;
const HOP = 100;
const REACH = 500;
const KEY = 35;

type Why = string | undefined;

interface Hands {
  readonly clock: WorldClock;
  readonly isInstant: boolean;
  readonly settle: Effect.Effect<void>;
  readonly screen: ParentNode | undefined;
}

const hop = ({ clock, settle }: Hands, most: number) =>
  Effect.gen(function* () {
    clock.forward(most);
    yield* settle;
    yield* later(0);
  });

const driven = <A, E>(
  hands: Hands,
  effect: Effect.Effect<A, E>,
): Effect.Effect<A, E> =>
  hands.isInstant
    ? Effect.raceFirst(
        effect,
        Effect.andThen(
          later(REAL_TURN),
          Effect.forever(hop(hands, HOP), { disableYield: true }),
        ),
      )
    : effect;

const stay = (hands: Hands, millis: number): Effect.Effect<void> => {
  if (!hands.isInstant) return hands.clock.sleep(Duration.millis(millis));
  return Effect.gen(function* () {
    const until = hands.clock.now() + millis;
    while (hands.clock.now() < until)
      yield* hop(hands, until - hands.clock.now());
  });
};

const until = (
  hands: Hands,
  whyNot: Effect.Effect<Why>,
  within = LONGEST,
): Effect.Effect<Why> =>
  Effect.gen(function* () {
    const { clock, isInstant, settle, screen } = hands;
    const from = clock.now();
    let waited = 0;
    if (isInstant) yield* settle;
    let why = yield* whyNot;
    while (why !== undefined) {
      const isLate = clock.now() - from >= within * 1_000;
      if (waited >= PATIENCE && isLate) return why;
      const before = performance.now();
      if (isInstant && waited >= REAL_TURN && !isLate) yield* hop(hands, HOP);
      else
        yield* isInstant || screen === undefined
          ? later(isInstant ? 0 : REAL_TURN)
          : Effect.raceFirst(
              changedOn(screen, () => true),
              later(HOP),
            );
      if (clock.speed() > 0 || isInstant) waited += performance.now() - before;
      why = yield* whyNot;
    }
    return undefined;
  });

const sync = (whyNot: () => Why) => Effect.sync(whyNot);

const worldNow = ({ world }: FlowStage): Effect.Effect<World> =>
  Effect.map(Stream.runHead(world.fakes), (fakes) =>
    Object.fromEntries(
      Option.getOrElse(fakes, () => []).map(({ name, value }) => [name, value]),
    ),
  );

const reached = (
  hands: Hands,
  locator: Parameters<typeof reachable>[1],
): Effect.Effect<{ readonly element: Element } | { readonly why: string }> =>
  Effect.gen(function* () {
    const { screen } = hands;
    if (screen === undefined) return { why: NO_SCREEN };
    let element: Element | undefined;
    const why = yield* until(
      hands,
      sync(() => {
        const found = reachable(screen, locator);
        element = 'element' in found ? found.element : undefined;
        return 'reason' in found ? found.reason : undefined;
      }),
    );
    return why === undefined ? { element: element! } : { why };
  });

const typed = (hands: Hands, element: Element, text: string) =>
  Effect.gen(function* () {
    if (hands.isInstant) return typeInto(element, text);
    for (let length = 1; length <= text.length; length++) {
      const why = typeInto(element, text.slice(0, length));
      if (why !== undefined) return why;
      yield* stay(hands, KEY);
    }
    return undefined;
  });

const done = (stage: FlowStage, hands: Hands, act: Act): Effect.Effect<Why> =>
  Effect.gen(function* () {
    switch (act._tag) {
      case 'Wait':
        yield* stay(hands, act.seconds * 1_000);
        return undefined;
      case 'WaitFor': {
        const { screen } = hands;
        return screen === undefined
          ? NO_SCREEN
          : yield* until(
              hands,
              sync(() => failing(screen, act.seen)),
              act.within,
            );
      }
      case 'Control':
        return yield* until(
          hands,
          stage.world.control(act.fake, act.control, act.payload).pipe(
            Effect.match({
              onFailure: (reason): Why => reason,
              onSuccess: () => undefined,
            }),
          ),
        );
      default: {
        if (!hands.isInstant) yield* stay(hands, REACH);
        const found = yield* reached(hands, act.locator);
        if ('why' in found) return found.why;
        if (act._tag === 'Type')
          return yield* typed(hands, found.element, act.text);
        if (act._tag === 'Hold') holdOn(found.element);
        else clickOn(found.element);
        return undefined;
      }
    }
  });

const isAt = (runtime: Runtime<any>, { actor, is }: Place) =>
  instancesIn(runtime)
    .filter((held) => isOf(held, actor as AnyActor))
    .some(({ instance }) => {
      const live = runtime.at(instance.path);
      return live !== undefined && is(live as LiveInstance<any>);
    });

const held = (
  stage: FlowStage,
  hands: Hands,
  runtime: Runtime<any>,
  {
    at,
    see,
    check,
  }: {
    readonly at: Place;
    readonly see: Step['see'];
    readonly check?: Step['check'];
  },
): Effect.Effect<Why> =>
  until(
    hands,
    Effect.gen(function* () {
      if (!isAt(runtime, at)) return `the app is not at ${at.name}`;
      if (see.length > 0 && hands.screen === undefined) return NO_SCREEN;
      for (const one of see) {
        const why = failing(hands.screen!, one);
        if (why !== undefined) return why;
      }
      return check === undefined || check(yield* worldNow(stage))
        ? undefined
        : 'its check does not hold';
    }),
  );

const openedAt = (
  stage: FlowStage,
  hands: Hands,
  { url, do: acts }: Opening,
): Effect.Effect<
  Runtime<any>,
  { readonly act: number | null; readonly reason: string }
> =>
  Effect.gen(function* () {
    if (url !== undefined && typeof history !== 'undefined')
      history.replaceState(null, '', url);
    let at: number | null = null;
    const before = Effect.forEach(
      acts,
      ({ fake, control, payload }, act) => {
        at = act;
        return stage.world.control(fake, control, payload);
      },
      { discard: true },
    ).pipe(Effect.tap(() => Effect.sync(() => void (at = null))));
    const runtime = yield* driven(hands, stage.open(before)).pipe(
      Effect.mapError((reason) => ({ act: at, reason })),
    );
    yield* driven(
      hands,
      Effect.tryPromise({
        try: () => runtime.start(),
        catch: (error) => ({
          act: null,
          reason: `the app could not start: ${String(error)}`,
        }),
      }),
    );
    stage.draw?.();
    return runtime;
  });

/**
 * Plays a path from its opening to its end, and stops at the first thing that
 * fails.
 *
 * The app is left there, on real time.
 */
export const play = (
  stage: FlowStage,
  { opening, steps }: Path<any>,
  {
    speed = 'instant',
    onProgress = () => Effect.void,
  }: {
    readonly speed?: Speed;
    readonly onProgress?: (progress: Progress) => Effect.Effect<void>;
  } = {},
): Effect.Effect<FlowReport> =>
  Effect.gen(function* () {
    const { clock, queue } = stage;
    const isInstant = speed === 'instant';
    const hands: Hands = {
      clock,
      isInstant,
      settle: queue.settle(PATIENCE),
      screen: stage.screen,
    };
    clock.setSpeed(isInstant ? 0 : speed);
    const start = clock.now();
    const now = () => Math.round(clock.now() - start) / 1_000;
    const played: Array<PlayedStep> = [
      { id: openingId(opening), name: opening.name },
      ...steps.map((step) => ({ id: stepId(step), name: step.name })),
    ].map((one) => ({ ...one, ok: false, from: null, to: null }));
    const report = (failure: FlowReport['failure']): FlowReport => ({
      ok: failure === null,
      steps: played,
      failure,
    });
    const mark = (step: number, more: Partial<PlayedStep>) =>
      void (played[step] = { ...played[step]!, ...more });
    const failed = (step: number, act: number | null, reason: string) => {
      mark(step, { to: now() });
      return report({ step, act, reason });
    };

    mark(0, { from: 0 });
    yield* onProgress({ step: 0, act: null, at: 0 });
    const opened = yield* Effect.result(openedAt(stage, hands, opening));
    if (opened._tag === 'Failure')
      return failed(0, opened.failure.act, opened.failure.reason);
    const runtime = opened.success;
    const notOpen = yield* held(stage, hands, runtime, opening);
    if (notOpen !== undefined) return failed(0, null, notOpen);
    mark(0, { ok: true, to: now() });

    for (const [index, one] of steps.entries()) {
      const step = index + 1;
      mark(step, { from: now() });
      for (const [act, what] of one.do.entries()) {
        yield* onProgress({ step, act, at: now() });
        const why = yield* done(stage, hands, what);
        if (why !== undefined)
          return failed(step, act, `${labelOf(what)}: ${why}`);
      }
      yield* onProgress({ step, act: null, at: now() });
      const why = yield* held(stage, hands, runtime, { ...one, at: one.to });
      if (why !== undefined) return failed(step, null, why);
      mark(step, { ok: true, to: now() });
    }
    return report(null);
  }).pipe(
    Effect.ensuring(
      Effect.sync(() => {
        stage.clock.setSpeed(1);
        stage.draw?.();
      }),
    ),
    Effect.provideService(Scheduler.Scheduler, stage.queue.scheduler),
  );
