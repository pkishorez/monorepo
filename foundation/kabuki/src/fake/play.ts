import { Effect, Exit, Layer, Option, Scheduler, Scope, Stream } from 'effect';
import type {
  ActorDefinition,
  AnyActor,
  Tagged,
  Needs,
  Instance,
} from '../core/index.ts';
import { Runtime } from '../core/index.ts';
import { makeQueue } from './queue.ts';
import type { Queue } from './queue.ts';
import { placed } from './story.ts';
import type {
  ControlStep,
  Place,
  Placed,
  SendStep,
  Step,
  World,
} from './story.ts';
import { FakeWorld } from './world.ts';
import type { FakeNow } from './world.ts';

/** What playing a Story needs from wherever the app runs: a browser, or a test. */
export interface Stage {
  readonly world: FakeWorld;
  /** The work of the app it opens: what `open` builds runs on its Scheduler. */
  readonly queue: Queue;
  /**
   * Opens the app anew: lets the last Runtime and its build of the world go,
   * builds the world again with `FakeWorld.Playing` true, runs `before` on it,
   * and gives a new Runtime from init on it, made stopped, for `Story.play` to
   * start.
   *
   * Fails with `before`'s reason, or why the world could not be built.
   */
  readonly open: (
    before: Effect.Effect<void, string>,
  ) => Effect.Effect<Runtime<any>, string>;
  /**
   * Draws the app `open` opened.
   *
   * It is undrawn until a play ends, so nothing the play passes through is
   * drawn. Absent where nothing is drawn.
   */
  readonly draw?: () => void;
}

/** One step as it was played. */
export interface ReportStep {
  /** What it does: `send GoogleChosen to Device`, `accounts: Cancel`. */
  readonly label: string;
  readonly ok: boolean;
  /** Why it failed, or `not played` once an earlier one has. */
  readonly reason?: string;
}

/** One Story on the path, as it was played. */
export interface ReportStory {
  readonly id: string;
  readonly name: string;
  readonly steps: ReadonlyArray<ReportStep>;
  /** Whether its `expect` held; `none` without one, `skipped` once an earlier step or Story failed. */
  readonly expect: 'held' | 'failed' | 'none' | 'skipped';
}

/** The first thing on the path that failed. */
export interface ReportFailure {
  /** The id of the Story it failed in. */
  readonly story: string;
  /** The step that failed, by its place in the Story's steps; none when its `expect` never held, or the Story could not be played. */
  readonly step: number | null;
  readonly reason: string;
  /** The Path of the Instance it failed at, or of the parent of a Child not there. */
  readonly address: string | null;
}

/** What playing a Story says, as plain JSON-safe data. */
export interface Report {
  /** The id of the Story played. */
  readonly id: string;
  readonly ok: boolean;
  /** Each Story on the path, root first. */
  readonly stories: ReadonlyArray<ReportStory>;
  readonly failure: ReportFailure | null;
}

type Found =
  | { readonly instance: Instance }
  | { readonly reason: string; readonly near: Instance };

const segmentOf = ({ slot, key }: Place) =>
  key === undefined ? slot : `${slot}:${key}`;

type Locate = (place: ReadonlyArray<Place>) => Found;

const ORIGIN = Symbol.for('@kestack/kabuki/origin');

const originOf = (definition: ActorDefinition) =>
  (definition as { readonly [ORIGIN]?: ActorDefinition })[ORIGIN] ?? definition;

const openingIn = (runtime: Runtime<any>, opening: AnyActor): Found => {
  const root = runtime.snapshot.root;
  const want = opening.definition;
  let level: Array<{ instance: Instance; definition: ActorDefinition }> = [
    { instance: root, definition: (runtime.actor as AnyActor).definition },
  ];
  while (level.length > 0) {
    const next: typeof level = [];
    for (const { instance, definition } of level) {
      if (originOf(definition) === want) return { instance };
      const slots = definition.children[instance._tag] ?? {};
      for (const [slot, held] of Object.entries(instance.children)) {
        const below = Object.hasOwn(slots, slot)
          ? slots[slot]!.definition
          : undefined;
        if (!below) continue;
        for (const one of Array.isArray(held) ? held : [held])
          next.push({ instance: one as Instance, definition: below });
      }
    }
    level = next;
  }
  return {
    reason: `No ${want.name} in the app: ${root.actor} holds no Instance of it`,
    near: root,
  };
};

const locateIn =
  (runtime: Runtime<any>, opening: AnyActor): Locate =>
  (place) => {
    const base = openingIn(runtime, opening);
    return 'reason' in base ? base : find(base.instance, place);
  };

const find = (root: Instance, place: ReadonlyArray<Place>): Found => {
  let here = root;
  for (const one of place) {
    const held = Object.hasOwn(here.children, one.slot)
      ? here.children[one.slot]
      : undefined;
    const next = Array.isArray(held)
      ? held.find(({ key }) => one.key === undefined || key === one.key)
      : (held as Instance | undefined);
    if (!next)
      return {
        reason: `${here.actor} has no Child ${segmentOf(one)} in ${here._tag}`,
        near: here,
      };
    here = next;
  }
  return { instance: here };
};

const later = (ms: number) =>
  Effect.callback<void>((resume) => {
    const timer = setTimeout(() => resume(Effect.void), ms);
    return Effect.sync(() => clearTimeout(timer));
  });

const labelOf = (step: Step, actor: string) =>
  step._tag === 'Control'
    ? `${step.fake}: ${step.control}`
    : `send ${step.message._tag} to ${
        step.slot === undefined
          ? actor
          : segmentOf(
              step.key === undefined
                ? { slot: step.slot }
                : { slot: step.slot, key: step.key },
            )
      }`;

interface Live {
  send(message: Tagged): string;
  try(message: Tagged): { readonly _tag: string; readonly reason?: string };
  until(test: () => boolean): Effect.Effect<unknown, unknown>;
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

interface Failed {
  readonly reason: string;
  readonly address: string | null;
}

const sendStep = (
  runtime: Runtime<any>,
  locate: Locate,
  { place }: Placed,
  step: SendStep,
): Failed | undefined => {
  const to =
    step.slot === undefined
      ? place
      : [
          ...place,
          step.key === undefined
            ? { slot: step.slot }
            : { slot: step.slot, key: step.key },
        ];
  const found = locate(to);
  if ('reason' in found)
    return { reason: found.reason, address: found.near.path };
  const { path: address, actor } = found.instance;
  const live = runtime.at(address) as unknown as Live | undefined;
  if (!live) return { reason: `${actor} is not running`, address };
  const tag = JSON.stringify(step.message._tag);
  let sent: string;
  try {
    sent = live.send(step.message);
  } catch (error) {
    return { reason: `${actor} refused ${tag}: ${messageOf(error)}`, address };
  }
  if (sent !== 'refused') return undefined;
  const tried = live.try(step.message);
  return {
    reason:
      tried._tag === 'Refused'
        ? `${actor} refused ${tag}: ${tried.reason}`
        : `${actor} refused ${tag}: the app is not running`,
    address,
  };
};

const statesOf = (fakes: ReadonlyArray<FakeNow>) =>
  Object.fromEntries(fakes.map(({ name, value }) => [name, value]));

const held = (
  runtime: Runtime<any>,
  { world, queue }: Stage,
  locate: Locate,
  { place, story }: Placed,
  timeout: number,
): Effect.Effect<Failed | undefined> =>
  Effect.gen(function* () {
    const expect = story.expect!;
    let last: Found = locate(place);
    let threw: { readonly error: unknown } | undefined;
    let states: World = {};
    const test = () => {
      last = locate(place);
      if ('reason' in last) return false;
      try {
        return expect(last.instance, states) === true;
      } catch (error) {
        threw = { error };
        return true;
      }
    };
    const deadline = Date.now() + timeout;
    const left = () => Math.max(0, deadline - Date.now());
    yield* queue.settle(timeout);
    states = statesOf(
      Option.getOrElse(yield* Stream.runHead(world.fakes), () => []),
    );
    if (test() && !threw) return undefined;
    const root = runtime.root as unknown as Live;
    const worldChanged = world.fakes.pipe(
      Stream.filter((fakes) => {
        states = statesOf(fakes);
        return test();
      }),
      Stream.runHead,
      Effect.flatMap(
        Option.match({ onNone: () => Effect.never, onSome: () => Effect.void }),
      ),
    );
    const appHeld = Effect.gen(function* () {
      while (true) {
        yield* root.until(test);
        if (threw) return;
        yield* queue.settle(left());
        if (test()) return;
      }
    });
    const outcome = yield* Effect.raceFirst(
      Effect.raceFirst(appHeld, worldChanged).pipe(
        Effect.map(() => 'held' as const),
        Effect.orElseSucceed(() => 'gone' as const),
      ),
      later(left()).pipe(Effect.map(() => 'late' as const)),
    );
    const found = outcome === 'late' ? locate(place) : last;
    const address = 'reason' in found ? found.near.path : found.instance.path;
    if (threw)
      return { reason: `expect threw: ${messageOf(threw.error)}`, address };
    if (outcome === 'held') return undefined;
    if (outcome === 'gone')
      return { reason: 'The app was let go before expect held', address };
    return {
      reason:
        'reason' in found
          ? `expect did not hold within ${timeout}ms: ${found.reason}`
          : `expect did not hold within ${timeout}ms: ${found.instance.actor} is in ${found.instance._tag}`,
      address,
    };
  });

const failedReport = (id: string, reason: string): Report => ({
  id,
  ok: false,
  stories: [],
  failure: { story: id, step: null, reason, address: null },
});

const controlled = (world: FakeWorld, step: ControlStep) =>
  world.control(step.fake, step.control, step.payload).pipe(
    Effect.match({
      onFailure: (reason): Failed => ({ reason, address: null }),
      onSuccess: () => undefined,
    }),
  );

const play = (
  stage: Stage,
  id: string,
  options: { readonly timeout?: number } = {},
): Effect.Effect<Report> =>
  Effect.gen(function* () {
    const timeout = options.timeout ?? 1000;
    const { world, queue } = stage;
    if (world.stories.length === 0)
      return failedReport(
        id,
        'The Fake World has no Stories: give FakeWorld.make the openings',
      );
    const all = placed(world.stories);
    const target = all.find((one) => one.id === id);
    if (!target) return failedReport(id, `No Story has the id ${id}`);
    const path: Array<Placed> = [];
    let at: Placed | undefined = target;
    while (at) {
      path.unshift(at);
      const parent: string | null = at.parent;
      at = all.find((one) => one.id === parent);
    }

    const stories = path.map(({ id, story }): ReportStory => ({
      id,
      name: story.name,
      steps: story.steps.map((step): ReportStep => ({
        label: labelOf(step, (story.actor as AnyActor).name),
        ok: false,
        reason: 'not played',
      })),
      expect: story.expect ? 'skipped' : 'none',
    }));
    const report = (failure: ReportFailure | null): Report => ({
      id,
      ok: failure === null,
      stories,
      failure,
    });
    const mark = (s: number, i: number, failed: Failed | undefined) => {
      const steps = [...stories[s]!.steps];
      const { label } = steps[i]!;
      steps[i] = failed
        ? { label, ok: false, reason: failed.reason }
        : { label, ok: true };
      stories[s] = { ...stories[s]!, steps };
    };
    const expected = (s: number, expect: ReportStory['expect']) =>
      void (stories[s] = { ...stories[s]!, expect });

    const opening = path[0]!;
    const refused: Array<{ readonly step: number; readonly failed: Failed }> =
      [];
    const before = Effect.gen(function* () {
      for (const [i, step] of opening.story.steps.entries()) {
        const failed: Failed | undefined =
          step._tag === 'Control'
            ? yield* controlled(world, step)
            : {
                reason: `An opening's steps run before the app starts, so they are controls alone: ${labelOf(step, opening.actor)} goes in a Story under it`,
                address: null,
              };
        mark(0, i, failed);
        if (failed) {
          refused.push({ step: i, failed });
          return yield* Effect.fail(failed.reason);
        }
      }
    });
    const opened = yield* stage.open(before).pipe(
      Effect.match({
        onFailure: (reason) => ({ reason }),
        onSuccess: (runtime) => ({ runtime }),
      }),
    );
    if ('reason' in opened) {
      const at = refused[0];
      return report(
        at
          ? { story: opening.id, step: at.step, ...at.failed }
          : {
              story: opening.id,
              step: null,
              reason: `The app could not be opened: ${opened.reason}`,
              address: null,
            },
      );
    }
    const { runtime } = opened;
    const locate = locateIn(runtime, opening.story.actor as AnyActor);
    const started = yield* Effect.tryPromise({
      try: () => runtime.start(),
      catch: messageOf,
    }).pipe(
      Effect.match({ onFailure: (reason) => reason, onSuccess: () => null }),
    );
    if (started !== null)
      return report({
        story: opening.id,
        step: null,
        reason: `The app could not start: ${started}`,
        address: null,
      });

    for (const [s, one] of path.entries()) {
      if (s > 0)
        for (const [i, step] of one.story.steps.entries()) {
          yield* queue.settle(timeout);
          const failed: Failed | undefined =
            step._tag === 'Send'
              ? sendStep(runtime, locate, one, step)
              : yield* controlled(world, step);
          mark(s, i, failed);
          if (failed) return report({ story: one.id, step: i, ...failed });
        }
      if (!one.story.expect) {
        expected(s, 'none');
        continue;
      }
      const failed = yield* held(runtime, stage, locate, one, timeout);
      expected(s, failed ? 'failed' : 'held');
      if (failed) return report({ story: one.id, step: null, ...failed });
    }

    return report(null);
  }).pipe(
    Effect.ensuring(Effect.sync(() => stage.draw?.())),
    Effect.provideService(Scheduler.Scheduler, stage.queue.scheduler),
  );

/** What a Stage needs of the app in a browser: its `AppRuntime`, as `@kestack/kabuki/app` gives it. */
export interface Reopens {
  reopen(options: {
    readonly before?: Effect.Effect<void, unknown>;
    readonly provide?: Layer.Layer<never, never, never>;
    readonly running?: boolean;
    readonly drawn?: boolean;
  }): Promise<Runtime<any>>;
  draw(): void;
}

const playing = (queue: Queue) =>
  Layer.merge(
    Layer.succeed(FakeWorld.Playing, true),
    Layer.succeed(Scheduler.Scheduler, queue.scheduler),
  );

/**
 * The Stage of an app in a browser: its `AppRuntime`, whose `reopen` lets its
 * Runtime and Layer go and builds them again, its Attachments still attached,
 * and the FakeWorld its Layer serves.
 *
 * The app is opened all the same when the opening's controls fail, so it is
 * there to drive.
 */
const stage = (app: Reopens, world: FakeWorld): Stage => {
  const queue = makeQueue();
  return {
    world,
    queue,
    draw: () => app.draw(),
    open: (before) =>
      Effect.gen(function* () {
        let refused: string | undefined;
        const runtime = yield* Effect.tryPromise({
          try: () =>
            app.reopen({
              before: before.pipe(
                Effect.catch((reason) =>
                  Effect.sync(() => void (refused = reason)),
                ),
              ),
              provide: playing(queue),
              running: false,
              drawn: false,
            }),
          catch: messageOf,
        });
        if (refused === undefined) return runtime;
        yield* Effect.promise(() => runtime.start());
        return yield* Effect.fail(refused);
      }),
  };
};

/**
 * An app as `Router.mount` gives it: its root Actor, and, for a routed app, its
 * Input at a URL, read with `startAt`.
 */
export interface AppRoot<A> {
  readonly actor: A;
  readonly startAt?: (url?: string) => unknown;
}

/** How `headless` starts the app. */
export interface HeadlessOptions<L = never> {
  /** The root's Input. */
  readonly input?: unknown;
  /** Where a routed app starts, its Input read with `startAt`: at its root unless said. */
  readonly url?: string;
  /** Services the app needs beside the world's, as its real start gives them. */
  readonly layer?: Layer.Layer<L, never, never>;
}

/**
 * A Stage with no browser, for tests: each opening builds the world anew in a
 * Scope of its own, inside the one given, and makes a new Runtime of the app on
 * it; the next lets both go.
 *
 * The app is its root Actor, or what `Router.mount` gives, so a routed app runs from
 * its Router, as it starts in a browser, at `url`.
 */
const headless = <A extends AnyActor, L = never>(
  app: A | AppRoot<A>,
  world: FakeWorld<Exclude<Needs<A>, L>, any, never>,
  options: HeadlessOptions<L> = {},
): Effect.Effect<Stage, never, Scope.Scope> =>
  Effect.gen(function* () {
    const root: AppRoot<A> =
      'definition' in app && typeof app !== 'function'
        ? { actor: app as A }
        : (app as AppRoot<A>);
    if (options.url !== undefined && !root.startAt)
      throw new Error(
        `[@kestack/kabuki] Story.headless: ${root.actor.name} is not routed, so it has no url: give what Router.mount makes`,
      );
    const input =
      options.url !== undefined ? root.startAt!(options.url) : options.input;
    const queue = makeQueue();
    const outer = yield* Effect.scope;
    let last: Scope.Closeable | undefined;
    const open = (before: Effect.Effect<void, string>) =>
      Effect.gen(function* () {
        if (last) yield* Scope.close(last, Exit.void);
        const scope = yield* Scope.fork(outer, 'sequential');
        last = scope;
        const built = Layer.provideMerge(world.layer, playing(queue));
        const context = yield* Layer.buildWithScope(
          options.layer ? Layer.merge(built, options.layer) : built,
          scope,
        ).pipe(Effect.mapError(messageOf));
        yield* before;
        const made: Runtime<A> = yield* Runtime.scoped(root.actor, {
          input,
          layer: Layer.succeedContext(context),
          running: false,
        } as never).pipe(Scope.provide(scope));
        return made as Runtime<any>;
      });
    return { world: world as FakeWorld, queue, open };
  });

/**
 * Playing Stories: `play` plays the path to one on a Stage; `stage` makes
 * the Stage of an app in a browser, `headless` one for tests.
 */
export const Played = { play, stage, headless };
