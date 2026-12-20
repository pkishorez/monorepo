import {
  Context,
  Effect,
  Equal,
  Exit,
  Layer,
  Option,
  Scheduler,
  Scope,
  Stream,
} from 'effect';
import type {
  ActorDefinition,
  AnyActor,
  Tagged,
  Needs,
  Instance,
} from '../core/index.ts';
import { Runtime } from '../core/index.ts';
import { clickOn, failing, typeInto, usable, written } from './locator.ts';
import { makeQueue } from './queue.ts';
import type { Queue } from './queue.ts';
import { placed } from './scene.ts';
import type {
  ClickStep,
  ControlStep,
  Mounting,
  Place,
  Placed,
  PropsStep,
  SendStep,
  Step,
  TypeStep,
  World,
} from './scene.ts';
import { FakeWorld } from './world.ts';
import type { FakeNow } from './world.ts';

/** One Actor to open alone, for an isolated Scene: the root of a Runtime of its own. */
export interface Alone extends Mounting {
  readonly actor: AnyActor;
  /** Its View, as `Scene.for` was given it, for a browser to draw it with. */
  readonly view?: unknown;
  /** Told each thing it Emits, in place of a parent. */
  readonly emitted: (emit: Tagged) => void;
}

/** What playing a Scene needs from wherever the app runs: a browser, or a test. */
export interface Stage {
  readonly world: FakeWorld;
  /** The work of the app it opens: what `open` builds runs on its Scheduler. */
  readonly queue: Queue;
  /**
   * Opens the app anew, or, given `alone`, that Actor alone with its Input and Props.
   *
   * It lets the last Runtime and its build of the world go, builds the world
   * again with `FakeWorld.Playing` true, runs `before` on it, and gives a new
   * Runtime from init on it, made stopped, for `Scene.play` to start.
   *
   * Fails with `before`'s reason, why the world could not be built, or why the
   * Actor cannot be opened alone, such as a Capability the world does not give.
   */
  readonly open: (
    before: Effect.Effect<void, string>,
    alone?: Alone,
  ) => Effect.Effect<Runtime<any>, string>;
  /**
   * Draws the app `open` opened.
   *
   * It is undrawn until a play ends, or until a step or `see` needs the
   * screen, so nothing else the play passes through is drawn. Absent where
   * nothing is drawn.
   */
  readonly draw?: () => void;
  /**
   * Where the app is drawn, where view steps and `see` look.
   *
   * Absent where nothing is drawn: they then fail, saying they need a screen.
   */
  readonly screen?: ParentNode;
}

/** One step as it was played. */
export interface ReportStep {
  /** What it does: `send GoogleChosen to Device`, `accounts: Cancel`. */
  readonly label: string;
  readonly ok: boolean;
  /** Why it failed, or `not played` once an earlier one has. */
  readonly reason?: string;
}

/** One Scene on the path, as it was played. */
export interface ReportScene {
  readonly id: string;
  readonly name: string;
  /** Whether it is played in the app, or on an Actor mounted alone. */
  readonly kind: 'app' | 'isolated';
  readonly steps: ReadonlyArray<ReportStep>;
  /**
   * Whether its `expect`, `see` and `emitted` held; `none` without any,
   * `skipped` once an earlier step or Scene failed.
   */
  readonly expect: 'held' | 'failed' | 'none' | 'skipped';
}

/** The first thing on the path that failed. */
export interface ReportFailure {
  /** The id of the Scene it failed in. */
  readonly scene: string;
  /** The step that failed, by its place in the Scene's steps; none when its checks never held, or the Scene could not be played. */
  readonly step: number | null;
  readonly reason: string;
  /** The Path of the Instance it failed at, or of the parent of a Child not there. */
  readonly address: string | null;
}

/** What playing a Scene says, as plain JSON-safe data. */
export interface Report {
  /** The id of the Scene played. */
  readonly id: string;
  /** Whether it is played in the app, from an opening, or on an Actor mounted alone, from an isolated Scene. */
  readonly kind: 'app' | 'isolated';
  readonly ok: boolean;
  /** Each Scene on the path, root first. */
  readonly scenes: ReadonlyArray<ReportScene>;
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

const labelOf = (step: Step, actor: string): string => {
  switch (step._tag) {
    case 'Control':
      return `${step.fake}: ${step.control}`;
    case 'Props':
      return `props of ${actor}`;
    case 'Click':
      return `click ${written(step.locator)}`;
    case 'Type':
      return `type ${JSON.stringify(step.text)} into ${written(step.locator)}`;
    case 'Send':
      return `send ${step.message._tag} to ${
        step.slot === undefined
          ? actor
          : segmentOf(
              step.key === undefined
                ? { slot: step.slot }
                : { slot: step.slot, key: step.key },
            )
      }`;
  }
};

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

const NO_SCREEN = 'needs a screen: play it in the browser';

const changedOn = (screen: ParentNode, test: () => boolean) =>
  Effect.callback<void>((resume) => {
    const observer = new MutationObserver(() => {
      if (test()) resume(Effect.void);
    });
    observer.observe(screen, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
    return Effect.sync(() => observer.disconnect());
  });

const addressAt = (locate: Locate, place: ReadonlyArray<Place>) => {
  const found = locate(place);
  return 'reason' in found ? found.near.path : found.instance.path;
};

const holdsIn = (
  recorded: ReadonlyArray<Tagged>,
  wanted: ReadonlyArray<unknown>,
) => {
  let next = 0;
  for (const emit of recorded)
    if (next < wanted.length && Equal.equals(emit, wanted[next])) next++;
  return next === wanted.length;
};

type ScreenOf = () => ParentNode | undefined;

interface Checking {
  readonly runtime: Runtime<any>;
  readonly stage: Stage;
  readonly locate: Locate;
  readonly screen: ScreenOf;
  readonly recorded: ReadonlyArray<Tagged>;
  readonly timeout: number;
}

const held = (
  {
    runtime,
    stage: { world, queue },
    locate,
    screen: screenOf,
    recorded,
    timeout,
  }: Checking,
  { place, scene }: Placed,
): Effect.Effect<Failed | undefined> =>
  Effect.gen(function* () {
    const { expect, see, emitted } = scene;
    const screen = see.length > 0 ? screenOf() : undefined;
    if (see.length > 0 && !screen)
      return { reason: `see ${NO_SCREEN}`, address: addressAt(locate, place) };
    let last: Found = locate(place);
    let threw: { readonly error: unknown } | undefined;
    let states: World = {};
    const whyNot = (instance: Instance): string | undefined => {
      if (expect && expect(instance, states) !== true)
        return `expect did not hold within ${timeout}ms: ${instance.actor} is in ${instance._tag}`;
      for (const one of see) {
        const reason = failing(screen!, one);
        if (reason !== undefined)
          return `see did not hold within ${timeout}ms: ${reason}`;
      }
      if (!holdsIn(recorded, emitted))
        return `emitted did not hold within ${timeout}ms: ${instance.actor} Emitted ${JSON.stringify(recorded)}`;
      return undefined;
    };
    const test = () => {
      last = locate(place);
      if ('reason' in last) return false;
      try {
        return whyNot(last.instance) === undefined;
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
    const screenChanged = screen ? changedOn(screen, test) : Effect.never;
    const outcome = yield* Effect.raceFirst(
      Effect.raceFirst(
        Effect.raceFirst(appHeld, worldChanged),
        screenChanged,
      ).pipe(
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
          : (whyNot(found.instance) ??
            `expect did not hold within ${timeout}ms`),
      address,
    };
  });

const viewStep = (
  { locate, screen: screenOf, timeout }: Checking,
  { place }: Placed,
  step: ClickStep | TypeStep,
): Effect.Effect<Failed | undefined> =>
  Effect.gen(function* () {
    const address = addressAt(locate, place);
    const screen = screenOf();
    if (!screen) return { reason: NO_SCREEN, address };
    let found = usable(screen, step.locator);
    if ('reason' in found)
      yield* Effect.raceFirst(
        changedOn(screen, () => {
          found = usable(screen, step.locator);
          return !('reason' in found);
        }),
        later(timeout),
      );
    if ('reason' in found) return { reason: found.reason, address };
    if (step._tag === 'Click') {
      clickOn(found.element);
      return undefined;
    }
    const refused = typeInto(found.element, step.text);
    return refused === undefined
      ? undefined
      : { reason: `${written(step.locator)}: ${refused}`, address };
  });

const propsStep = (
  runtime: Runtime<any>,
  alone: boolean,
  { place, actor }: Placed,
  step: PropsStep,
): Failed | undefined => {
  const root = runtime.snapshot.root;
  if (!alone)
    return {
      reason:
        'scene.props hands new Props to the Actor mounted alone, so it plays in an isolated Scene',
      address: null,
    };
  if (place.length > 0)
    return {
      reason: `scene.props hands new Props to the Actor mounted alone, so it goes in a Scene of ${root.actor}, not of ${actor}`,
      address: root.path,
    };
  try {
    runtime.setProps(step.props as never);
  } catch (error) {
    return {
      reason: `${root.actor} refused its Props: ${messageOf(error)}`,
      address: root.path,
    };
  }
  return undefined;
};

const emittedOutside = (
  alone: boolean,
  { place, actor }: Placed,
): Failed | undefined =>
  alone && place.length === 0
    ? undefined
    : {
        reason: `emitted checks what the Actor mounted alone Emits, so it goes in an isolated Scene's path, in a Scene of that Actor, not of ${actor}`,
        address: null,
      };

const kindOf = (id: string): Report['kind'] =>
  id.split('/')[0]!.includes(':') ? 'isolated' : 'app';

const failedReport = (id: string, reason: string): Report => ({
  id,
  kind: kindOf(id),
  ok: false,
  scenes: [],
  failure: { scene: id, step: null, reason, address: null },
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
    if (world.scenes.length === 0)
      return failedReport(
        id,
        'The Fake World has no Scenes: give FakeWorld.make the openings',
      );
    const all = placed(world);
    const target = all.find((one) => one.id === id);
    if (!target) return failedReport(id, `No Scene has the id ${id}`);
    const path: Array<Placed> = [];
    let at: Placed | undefined = target;
    while (at) {
      path.unshift(at);
      const parent: string | null = at.parent;
      at = all.find((one) => one.id === parent);
    }

    const { kind } = target;
    const scenes = path.map(({ id, scene }): ReportScene => ({
      id,
      name: scene.name,
      kind,
      steps: scene.steps.map((step): ReportStep => ({
        label: labelOf(step, (scene.actor as AnyActor).name),
        ok: false,
        reason: 'not played',
      })),
      expect:
        scene.expect || scene.see.length > 0 || scene.emitted.length > 0
          ? 'skipped'
          : 'none',
    }));
    const report = (failure: ReportFailure | null): Report => ({
      id,
      kind,
      ok: failure === null,
      scenes,
      failure,
    });
    const mark = (s: number, i: number, failed: Failed | undefined) => {
      const steps = [...scenes[s]!.steps];
      const { label } = steps[i]!;
      steps[i] = failed
        ? { label, ok: false, reason: failed.reason }
        : { label, ok: true };
      scenes[s] = { ...scenes[s]!, steps };
    };
    const expected = (s: number, expect: ReportScene['expect']) =>
      void (scenes[s] = { ...scenes[s]!, expect });

    const opening = path[0]!;
    const mounting = opening.scene.isolated;
    const alone = mounting !== undefined;
    const refused: Array<{ readonly step: number; readonly failed: Failed }> =
      [];
    const before = Effect.gen(function* () {
      for (const [i, step] of opening.scene.steps.entries()) {
        const failed: Failed | undefined =
          step._tag === 'Control'
            ? yield* controlled(world, step)
            : {
                reason: `${alone ? "An isolated Scene's steps run before its Actor starts" : "An opening's steps run before the app starts"}, so they are controls alone: ${labelOf(step, opening.actor)} goes in a Scene under it`,
                address: null,
              };
        mark(0, i, failed);
        if (failed) {
          refused.push({ step: i, failed });
          return yield* Effect.fail(failed.reason);
        }
      }
    });
    const recorded: Array<Tagged> = [];
    const opened = yield* stage
      .open(
        before,
        mounting && {
          actor: opening.scene.actor as AnyActor,
          view: opening.scene.view,
          ...mounting,
          emitted: (emit) => void recorded.push(emit),
        },
      )
      .pipe(
        Effect.match({
          onFailure: (reason) => ({ reason }),
          onSuccess: (runtime) => ({ runtime }),
        }),
      );
    if ('reason' in opened) {
      const at = refused[0];
      return report(
        at
          ? { scene: opening.id, step: at.step, ...at.failed }
          : {
              scene: opening.id,
              step: null,
              reason: alone
                ? `${opening.actor} could not be mounted alone: ${opened.reason}`
                : `The app could not be opened: ${opened.reason}`,
              address: null,
            },
      );
    }
    const { runtime } = opened;
    const locate = locateIn(runtime, opening.scene.actor as AnyActor);
    const started = yield* Effect.tryPromise({
      try: () => runtime.start(),
      catch: messageOf,
    }).pipe(
      Effect.match({ onFailure: (reason) => reason, onSuccess: () => null }),
    );
    if (started !== null)
      return report({
        scene: opening.id,
        step: null,
        reason: `The app could not start: ${started}`,
        address: null,
      });

    let drawn = false;
    const checking: Checking = {
      runtime,
      stage,
      locate,
      recorded,
      timeout,
      screen: () => {
        if (stage.screen && !drawn) {
          drawn = true;
          stage.draw?.();
        }
        return stage.screen;
      },
    };
    for (const [s, one] of path.entries()) {
      if (s > 0)
        for (const [i, step] of one.scene.steps.entries()) {
          yield* queue.settle(timeout);
          const failed: Failed | undefined =
            step._tag === 'Send'
              ? sendStep(runtime, locate, one, step)
              : step._tag === 'Control'
                ? yield* controlled(world, step)
                : step._tag === 'Props'
                  ? propsStep(runtime, alone, one, step)
                  : yield* viewStep(checking, one, step);
          mark(s, i, failed);
          if (failed) return report({ scene: one.id, step: i, ...failed });
        }
      const { expect, see, emitted } = one.scene;
      if (!expect && see.length === 0 && emitted.length === 0) {
        expected(s, 'none');
        continue;
      }
      const failed =
        (emitted.length > 0 ? emittedOutside(alone, one) : undefined) ??
        (yield* held(checking, one));
      expected(s, failed ? 'failed' : 'held');
      if (failed) return report({ scene: one.id, step: null, ...failed });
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
    readonly alone?: Alone & { readonly view: unknown };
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
 * there to drive. Its screen is the page's `document`. An Actor is opened
 * alone in place of the app's root, drawn with the View `Scene.for` was
 * given; without one, its isolated Scenes cannot play here.
 */
const stage = (app: Reopens, world: FakeWorld): Stage => {
  const queue = makeQueue();
  return {
    world,
    queue,
    draw: () => app.draw(),
    ...(typeof document === 'undefined' ? {} : { screen: document }),
    open: (before, alone) =>
      Effect.gen(function* () {
        if (alone && alone.view === undefined)
          return yield* Effect.fail(
            `give Scene.for(${alone.actor.name}, { view }) to draw it alone`,
          );
        let refused: string | undefined;
        const runtime = yield* Effect.tryPromise({
          try: () =>
            app.reopen({
              before: (alone
                ? Effect.andThen(given(alone), before)
                : before
              ).pipe(
                Effect.catch((reason) =>
                  Effect.sync(() => void (refused = reason)),
                ),
              ),
              provide: playing(queue),
              running: false,
              drawn: false,
              ...(alone && { alone: { ...alone, view: alone.view } }),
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
  /**
   * A screen to draw on, as in a test with a DOM such as jsdom: the element
   * view steps and `see` look in, and how to draw a Runtime into it, the
   * app's or an Actor's opened alone, read from `runtime.actor`.
   */
  readonly screen?: {
    readonly element: ParentNode;
    readonly draw: (runtime: Runtime<any>) => void;
  };
}

const needsOf = (
  definition: ActorDefinition,
  given: ReadonlySet<string>,
  out: Map<string, Context.Key<any, any>>,
  seen: Map<ActorDefinition, Set<string>>,
) => {
  const at = [...given].sort().join(' ');
  const visits = seen.get(definition) ?? new Set<string>();
  if (visits.has(at)) return;
  seen.set(definition, visits.add(at));
  for (const key of definition.requires)
    if (!given.has(key.key)) out.set(key.key, key);
  const keysOf = (provides: ActorDefinition['provides']) =>
    (provides?.capabilities ?? []).map(({ key }) => key);
  const top = new Set([...given, ...keysOf(definition.provides)]);
  for (const state of definition.states) {
    const here = new Set([...top, ...keysOf(definition.stateProvides[state])]);
    for (const slot of Object.values(definition.children[state] ?? {}))
      needsOf(slot.definition, here, out, seen);
  }
};

const missingIn = (
  context: Context.Context<never>,
  actor: AnyActor,
): ReadonlyArray<string> => {
  const needs = new Map<string, Context.Key<any, any>>();
  needsOf(actor.definition, new Set(), needs, new Map());
  return [...needs]
    .filter(([, key]) => Option.isNone(Context.getOption(context, key)))
    .map(([name]) => name);
};

const given = (alone: Alone) =>
  Effect.gen(function* () {
    const missing = missingIn(yield* Effect.context<never>(), alone.actor);
    if (missing.length > 0)
      return yield* Effect.fail(
        `${alone.actor.name} needs ${missing.join(', ')}, which the Fake World does not give: in the app a parent Provides it, so here a Fake must`,
      );
  });

/**
 * A Stage with no browser, for tests: each opening builds the world anew in a Scope of its own.
 *
 * It makes a new Runtime of the app on it; the next lets both go. The app is
 * its root Actor, or what `Router.mount` gives, at `url`. An Actor opened
 * alone gets each Capability its tree needs from the world, or `layer`, as a
 * parent would Provide it. Without `screen`, view steps and `see` fail.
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
        `[@kestack/kabuki] Scene.headless: ${root.actor.name} is not routed, so it has no url: give what Router.mount makes`,
      );
    const input =
      options.url !== undefined ? root.startAt!(options.url) : options.input;
    const queue = makeQueue();
    const outer = yield* Effect.scope;
    let last: Scope.Closeable | undefined;
    let opened: Runtime<any> | undefined;
    const open = (before: Effect.Effect<void, string>, alone?: Alone) =>
      Effect.gen(function* () {
        if (last) yield* Scope.close(last, Exit.void);
        const scope = yield* Scope.fork(outer, 'sequential');
        last = scope;
        const built = Layer.provideMerge(world.layer, playing(queue));
        const context = yield* Layer.buildWithScope(
          options.layer ? Layer.merge(built, options.layer) : built,
          scope,
        ).pipe(Effect.mapError(messageOf));
        if (alone) yield* Effect.provideContext(given(alone), context);
        yield* before;
        const layer = Layer.succeedContext(context);
        const made = yield* Effect.suspend(
          (): Effect.Effect<Runtime<any>, never, Scope.Scope> =>
            alone
              ? Runtime.scoped(alone.actor, {
                  input: alone.input,
                  props: alone.props,
                  emitted: alone.emitted,
                  layer,
                  running: false,
                } as never)
              : Runtime.scoped(root.actor, {
                  input,
                  layer,
                  running: false,
                } as never),
        ).pipe(
          Scope.provide(scope),
          Effect.catchDefect((error) => Effect.fail(messageOf(error))),
        );
        opened = made;
        return made;
      });
    const { screen } = options;
    return {
      world: world as FakeWorld,
      queue,
      open,
      ...(screen && {
        screen: screen.element,
        draw: () => void (opened && screen.draw(opened)),
      }),
    };
  });

/**
 * Playing Scenes: `play` plays the path to one on a Stage; `stage` makes
 * the Stage of an app in a browser, `headless` one for tests.
 */
export const Played = { play, stage, headless };
