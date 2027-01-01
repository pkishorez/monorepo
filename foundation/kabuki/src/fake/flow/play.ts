import { Duration, Effect, Fiber, Scheduler } from 'effect';
import type { AnyActor, LiveInstance, Runtime } from '../../core/index.ts';
import type { WorldClock } from '../clock.ts';
import { instancesIn, isOf } from '../instances.ts';
import {
  clickOn,
  failing,
  found,
  holdOn,
  isInSight,
  reachable,
  typeInto,
} from '../locator.ts';
import { changedOn, later, NO_SCREEN } from '../on-screen.ts';
import { labelOf } from '../act.ts';
import type { Act } from '../act.ts';
import type { Opening, Path, Place } from './flow.ts';
import { partId } from './flow.ts';
import type { FlowStage } from './stage.ts';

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
  /** It stands still after this Step, until the clock is given a speed again. */
  readonly isStill?: true;
  /** What is watched has not begun: the app opens, or gets at once to where it begins. */
  readonly isSettingUp?: true;
}

/**
 * What a person's act touches, told as it is watched, and never at Instant.
 *
 * They seek it when it is out of sight, go to it, press it, type into a field,
 * and leave it. Text is typed in three parts at most, each told once it is there.
 */
export interface Touch {
  readonly act: 'Click' | 'Hold' | 'Type';
  readonly phase: 'Seeks' | 'Goes' | 'Presses' | 'Types' | 'Leaves';
  readonly element: Element;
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

const PATIENCE = 5_000;
const LONGEST = 30_000;
const REAL_TURN = 20;
const HOP = 100;
const LOOK = 100;
const REST = 300;
const TYPED_IN = 3;

type Why = string | undefined;

interface Hands {
  readonly clock: WorldClock;
  readonly isInstant: boolean;
  readonly settle: Effect.Effect<void>;
  readonly screen: ParentNode | undefined;
  readonly onTouch: (touch: Touch) => Effect.Effect<void>;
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

const until = (hands: Hands, whyNot: Effect.Effect<Why>): Effect.Effect<Why> =>
  Effect.gen(function* () {
    const { clock, isInstant, settle, screen } = hands;
    const from = clock.now();
    let waited = 0;
    if (isInstant) yield* settle;
    let why = yield* whyNot;
    while (why !== undefined) {
      const isLate = clock.now() - from >= LONGEST;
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

const reached = (
  hands: Hands,
  locator: Parameters<typeof reachable>[1],
  look = reachable,
): Effect.Effect<{ readonly element: Element } | { readonly why: string }> =>
  Effect.gen(function* () {
    const { screen } = hands;
    if (screen === undefined) return { why: NO_SCREEN };
    let element: Element | undefined;
    const why = yield* until(
      hands,
      sync(() => {
        const looked = look(screen, locator);
        element = 'element' in looked ? looked.element : undefined;
        return 'reason' in looked ? looked.reason : undefined;
      }),
    );
    return why === undefined ? { element: element! } : { why };
  });

const clicked = (act: 'Click' | 'Hold', element: Element) =>
  Effect.sync((): Why => {
    if (act === 'Hold') holdOn(element);
    else clickOn(element);
    return undefined;
  });

const growing = (text: string): ReadonlyArray<string> => {
  const ends = Array.from({ length: TYPED_IN }, (_, part) => {
    const end = text.indexOf(' ', (text.length * (part + 1)) / TYPED_IN);
    return end === -1 ? text.length : end;
  });
  return [...new Set(ends)].map((end) => text.slice(0, end));
};

const typed = (element: Element, text: string, onPart: Effect.Effect<void>) =>
  Effect.gen(function* () {
    for (const part of growing(text)) {
      const why = typeInto(element, part);
      if (why !== undefined) return why;
      yield* onPart;
    }
    return undefined;
  });

const touched = (
  hands: Hands,
  act: Extract<Act, { readonly locator: unknown }>,
): Effect.Effect<Why> =>
  Effect.gen(function* () {
    const { isInstant, onTouch } = hands;
    if (isInstant) {
      const at = yield* reached(hands, act.locator);
      if ('why' in at) return at.why;
      return act._tag === 'Type'
        ? typeInto(at.element, act.text)
        : yield* clicked(act._tag, at.element);
    }
    const tell = (phase: Touch['phase'], element: Element) =>
      onTouch({ act: act._tag, phase, element });
    const sought = yield* reached(hands, act.locator, found);
    if ('why' in sought) return sought.why;
    if (!isInSight(sought.element)) yield* tell('Seeks', sought.element);
    const to = yield* reached(hands, act.locator);
    if ('why' in to) return to.why;
    yield* tell('Goes', to.element);
    const there = yield* reached(hands, act.locator);
    if ('why' in there) return there.why;
    yield* tell('Presses', there.element);
    const now = yield* reached(hands, act.locator);
    if ('why' in now) return now.why;
    const { element } = now;
    const why = yield* act._tag === 'Type'
      ? typed(element, act.text, tell('Types', element))
      : clicked(act._tag, element);
    yield* tell('Leaves', element);
    return why;
  });

const done = (stage: FlowStage, hands: Hands, act: Act): Effect.Effect<Why> =>
  Effect.gen(function* () {
    switch (act._tag) {
      case 'WaitFor': {
        const { screen } = hands;
        return screen === undefined
          ? NO_SCREEN
          : yield* until(
              hands,
              sync(() => failing(screen, act.seen)),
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
      default:
        return yield* touched(hands, act);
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
  hands: Hands,
  runtime: Runtime<any>,
  { at, see }: Pick<Opening, 'at' | 'see'>,
): Effect.Effect<Why> =>
  until(
    hands,
    sync(() => {
      if (!isAt(runtime, at)) return `the app is not at ${at.name}`;
      if (see.length > 0 && hands.screen === undefined) return NO_SCREEN;
      for (const one of see) {
        const why = failing(hands.screen!, one);
        if (why !== undefined) return why;
      }
      return undefined;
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
    const opening = yield* Effect.forkDetach(
      Effect.gen(function* () {
        const runtime = yield* stage
          .open(before)
          .pipe(Effect.mapError((reason) => ({ act: at, reason })));
        yield* Effect.tryPromise({
          try: () => runtime.start(),
          catch: (error) => ({
            act: null,
            reason: `the app could not start: ${String(error)}`,
          }),
        });
        stage.draw();
        return runtime;
      }),
    );
    return yield* driven(hands, Fiber.join(opening)).pipe(
      Effect.onInterrupt(() => {
        stage.clock.setSpeed(1);
        return Effect.asVoid(Fiber.await(opening));
      }),
    );
  });

/**
 * Plays a path from its opening to its end, and stops at the first thing that fails.
 *
 * However it is played, the app opens at once. Given `from`, it also gets to that Step
 * at once, then plays at `speed` and tells where it is.
 * Given `stops`, the app's time stands still after each of those, until the clock is given
 * a speed again, which it plays on at. Of the Steps from an opening to the next stop, only the last is watched.
 *
 * The app is left on real time. Interrupted while it opens, it opens to the end first.
 */
export const play = (
  stage: FlowStage,
  path: Path,
  {
    speed = 'instant',
    from = 0,
    stops = [],
    onProgress = () => Effect.void,
    onTouch = () => Effect.void,
  }: {
    readonly speed?: Speed;
    /** The Step to begin at, where the opening is 0 and its first Step 1. */
    readonly from?: number;
    /** The Steps it stands still after, by the same count. */
    readonly stops?: ReadonlyArray<number>;
    readonly onProgress?: (progress: Progress) => Effect.Effect<void>;
    /** Shows what each of a person's acts touches, for as long as it likes: the Flow waits for it. */
    readonly onTouch?: (touch: Touch) => Effect.Effect<void>;
  } = {},
): Effect.Effect<FlowReport> =>
  Effect.gen(function* () {
    const { clock, queue } = stage;
    let pace = speed;
    const settle = queue.settle(PATIENCE);
    const leadsToStop = (step: number) => {
      if (stops.length === 0 || stops.includes(step)) return false;
      const opened = path.findLastIndex(
        ({ _tag }, at) => at <= step && _tag === 'Opening',
      );
      return !stops.some((stop) => stop >= opened && stop < step);
    };
    const isAtOnce = (step: number) =>
      speed === 'instant' ||
      step < from ||
      path[step]?._tag === 'Opening' ||
      leadsToStop(step);
    const handsAt = (step: number): Hands => ({
      clock,
      isInstant: isAtOnce(step),
      settle,
      screen: stage.screen,
      onTouch,
    });
    const setPaceAt = (step: number) => {
      if (isAtOnce(step)) clock.setSpeed(0);
      else if (isAtOnce(step - 1)) clock.setSpeed(pace as number);
    };
    const isWalked = stops.length > 0;
    const stand = (step: number) =>
      Effect.gen(function* () {
        if (!stops.includes(step)) return;
        clock.setSpeed(0);
        yield* onProgress({ step, act: null, at: now(), isStill: true });
        yield* clock.sleep(Duration.millis(1));
        pace = clock.speed();
      });
    const restBefore = (step: number) => (isWalked && step !== from ? 0 : REST);
    const tell = (progress: Progress) => {
      if (progress.step < from) return Effect.void;
      const isSettingUp = speed !== 'instant' && isAtOnce(progress.step);
      return onProgress({ ...progress, ...(isSettingUp && { isSettingUp }) });
    };
    setPaceAt(0);
    const start = clock.now();
    const now = () => Math.round(clock.now() - start) / 1_000;
    const played: Array<PlayedStep> = path.map((part) => ({
      id: partId(part),
      name: part.name,
      ok: false,
      from: null,
      to: null,
    }));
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

    let runtime: Runtime<any> | undefined;
    for (const [step, one] of path.entries()) {
      const hands = handsAt(step);
      if (one._tag === 'Opening') {
        yield* tell({ step, act: null, at: now() });
        setPaceAt(step);
        mark(step, { from: now() });
        const opened = yield* Effect.result(openedAt(stage, hands, one));
        if (opened._tag === 'Failure')
          return failed(step, opened.failure.act, opened.failure.reason);
        runtime = opened.success;
      } else {
        yield* tell({ step, act: one.do.length > 0 ? 0 : null, at: now() });
        setPaceAt(step);
        if (!hands.isInstant) yield* stay(hands, restBefore(step));
        mark(step, { from: now() });
        for (const [act, what] of one.do.entries()) {
          if (act > 0) {
            yield* tell({ step, act, at: now() });
            if ('locator' in what && !hands.isInstant) yield* stay(hands, LOOK);
          }
          const why = yield* done(stage, hands, what);
          if (why !== undefined)
            return failed(step, act, `${labelOf(what)}: ${why}`);
        }
        if (one.do.length > 0) yield* tell({ step, act: null, at: now() });
      }
      const why = yield* held(
        hands,
        runtime!,
        one._tag === 'Opening' ? one : { ...one, at: one.to },
      );
      if (why !== undefined) return failed(step, null, why);
      mark(step, { ok: true, to: now() });
      yield* stand(step);
    }
    return report(null);
  }).pipe(
    Effect.ensuring(
      Effect.sync(() => {
        stage.clock.setSpeed(1);
        stage.draw();
      }),
    ),
    Effect.provideService(Scheduler.Scheduler, stage.queue.scheduler),
  );
