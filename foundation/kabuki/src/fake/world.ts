import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { ErrorOf, Fake, FakeGroup, NeedsOf, OutOf } from './fake.ts';
import { placed } from './scene.ts';
import type { Opening } from './scene.ts';

type Codec<T> = Schema.Codec<T, unknown, never, never>;

/** One Fake as it is now, enough to draw its state and a form per control. */
export interface FakeNow {
  readonly name: string;
  /** The Schema of its state. */
  readonly state: Codec<unknown>;
  /** Its state now. */
  readonly value: unknown;
  /** Its state as the world started. */
  readonly initial: unknown;
  /** Its controls, in the order written, each with the Schema of its payload. */
  readonly controls: ReadonlyArray<{
    readonly name: string;
    readonly payload: Codec<unknown>;
  }>;
}

/** The Machines of a world, each a name and the Fakes it holds apart. */
export type MachinesOf = { readonly [machine: string]: ReadonlyArray<Fake> };

/**
 * The Machines a world was built with, each its Fakes' services: what
 * `world.machine` reads, given by the world's Layer.
 */
export class FakeMachines extends Context.Service<
  FakeMachines,
  ReadonlyMap<string, Context.Context<never>>
>()('@kestack/kabuki/fake/FakeMachines') {}

/** Where some of a world's Fakes start, in place of their `initial`, by name. */
export type StartOf<Fakes extends ReadonlyArray<Fake>> = {
  readonly [F in Fakes[number] as F['name']]?: F['initial'];
};

/** An app's Fakes together, as `FakeWorld.make` makes them. */
export interface FakeWorld<
  Out = never,
  E = any,
  R = any,
  Machines extends MachinesOf = {},
> {
  /**
   * Every Fake's service merged.
   *
   * Built, it starts a world; its Scope closed, the world ends.
   */
  readonly layer: Layer.Layer<Out, E, R>;
  /**
   * One Machine's Fakes' services, as the open build of `layer` made them:
   * what a program running on that Machine is given, in place of the world's.
   */
  machine<Name extends keyof Machines & string>(
    name: Name,
  ): Layer.Layer<OutOf<Machines[Name][number]>, never, FakeMachines>;
  /** Every Fake as it is now, and again after any change; none while no build of `layer` is open. */
  readonly fakes: Stream.Stream<ReadonlyArray<FakeNow>>;
  /**
   * Runs one control of one Fake by name, its payload as DevTools sends it.
   *
   * It ends `'done'`, or fails saying why: no such Fake or control, a payload
   * its Schema refuses, no world started, or the control's own reason.
   */
  control(
    fake: string,
    control: string,
    payload: unknown,
  ): Effect.Effect<'done', string>;
  /**
   * The app's openings, the root Actor's Scenes, as `make` was given them:
   * the isolated Scenes are reached from them, through `scene.child`.
   */
  readonly scenes: ReadonlyArray<Opening>;
}

type Known<F> =
  F extends Fake<infer Name> ? (string extends Name ? never : Name) : never;

type Repeated<Fakes> = Fakes extends readonly [infer F, ...infer Rest]
  ? [Known<F>] extends [never]
    ? Repeated<Rest>
    : Known<F> extends Known<Rest[number]>
      ? Known<F>
      : Repeated<Rest>
  : never;

type Unique<Fakes> = [Repeated<Fakes>] extends [never]
  ? unknown
  : { readonly [N in `two Fakes are named ${Repeated<Fakes>}`]: never };

interface Started {
  readonly name: string;
  readonly fake: Fake;
  readonly state: SubscriptionRef.SubscriptionRef<unknown>;
}

type Build = ReadonlyMap<string, Started>;

const payloadsOf = (controls: {
  readonly [name: string]: { readonly payload: Codec<any> };
}): FakeNow['controls'] =>
  Object.entries(controls).map(([name, { payload }]) => ({ name, payload }));

const decodedFor = (
  control: string,
  { payload }: { readonly payload: Codec<any> },
  given: unknown,
) =>
  Schema.decodeUnknownEffect(payload)(given).pipe(
    Effect.mapError(
      (error) => `${control} refuses its payload: ${error.message}`,
    ),
  );

const nowOf = (
  name: string,
  fake: Fake,
  value: unknown,
  initial: unknown,
): FakeNow => ({
  name,
  state: fake.state,
  value,
  initial,
  controls: payloadsOf(fake.controls),
});

type NeedsInOrder<
  Fakes extends ReadonlyArray<Fake>,
  Before = never,
> = number extends Fakes['length']
  ? Exclude<NeedsOf<Fakes[number]>, OutOf<Fakes[number]>>
  : Fakes extends readonly [
        infer First extends Fake,
        ...infer Rest extends ReadonlyArray<Fake>,
      ]
    ? | Exclude<NeedsOf<First>, Before>
      | NeedsInOrder<Rest, Before | OutOf<First>>
    : never;

type MachineFakes<Machines extends MachinesOf> =
  Machines[keyof Machines][number];

const chain = (layers: ReadonlyArray<Layer.Layer<never, any, any>>) => {
  const [first, ...rest] = layers;
  if (!first) return Layer.empty;
  return rest.reduce<Layer.Layer<never, any, any>>(
    (before, next) => next.pipe(Layer.provideMerge(before)),
    first,
  );
};

const make = <
  const Fakes extends ReadonlyArray<Fake>,
  const Machines extends MachinesOf = {},
>(
  fakes: Fakes & Unique<Fakes>,
  options: {
    readonly start?: StartOf<Fakes>;
    readonly machines?: Machines;
    readonly groups?: ReadonlyArray<FakeGroup>;
    readonly scenes?: ReadonlyArray<Opening>;
  } = {},
): FakeWorld<
  | OutOf<Fakes[number]>
  | ([keyof Machines] extends [never] ? never : FakeMachines),
  ErrorOf<Fakes[number]> | ErrorOf<MachineFakes<Machines>>,
  | NeedsInOrder<Fakes>
  | Exclude<
      NeedsOf<MachineFakes<Machines>>,
      OutOf<Fakes[number]> | OutOf<MachineFakes<Machines>>
    >,
  Machines
> => {
  const list: ReadonlyArray<Fake> = fakes;
  const machines: MachinesOf = options.machines ?? {};
  const start: { readonly [name: string]: unknown } = options.start ?? {};
  const names = new Set<string>();
  const named = (name: string) => {
    if (names.has(name))
      throw new Error(
        `[@kestack/kabuki] FakeWorld: two Fakes are named ${name}`,
      );
    names.add(name);
  };
  for (const { name } of list) named(name);
  const machineFakes = Object.entries(machines).map(([machine, held]) => ({
    machine,
    held: held.map((fake) => ({ name: `${machine}.${fake.name}`, fake })),
  }));
  for (const { held } of machineFakes) for (const { name } of held) named(name);
  const topNames = new Set(list.map(({ name }) => name));
  for (const name of Object.keys(start))
    if (!topNames.has(name))
      throw new Error(
        `[@kestack/kabuki] FakeWorld: start names ${name}, which is not one of its Fakes`,
      );
  const groups = options.groups ?? [];
  const groupNames = new Set<string>();
  for (const { name } of groups) {
    if (groupNames.has(name))
      throw new Error(
        `[@kestack/kabuki] FakeWorld: two groups are named ${name}`,
      );
    groupNames.add(name);
  }
  const scenes = options.scenes ?? [];
  placed({ scenes });

  const builds = Effect.runSync(SubscriptionRef.make<ReadonlyArray<Build>>([]));

  const startOf = (name: string, fake: Fake) =>
    Object.hasOwn(start, name) ? start[name] : fake.initial;

  const begin = (name: string, fake: Fake) =>
    Effect.map(
      SubscriptionRef.make<unknown>(startOf(name, fake)),
      (state): Started => ({ name, fake, state }),
    );

  const layerOf = ({ fake, state }: Started) => fake.layer(state);

  const layer = Layer.unwrap(
    Effect.gen(function* () {
      const top = yield* Effect.forEach(list, (fake) => begin(fake.name, fake));
      const held = yield* Effect.forEach(machineFakes, ({ machine, held }) =>
        Effect.map(
          Effect.forEach(held, ({ name, fake }) => begin(name, fake)),
          (fakes) => ({ machine, fakes }),
        ),
      );
      const build: Build = new Map(
        [...top, ...held.flatMap(({ fakes }) => fakes)].map((one) => [
          one.name,
          one,
        ]),
      );
      yield* Effect.acquireRelease(
        SubscriptionRef.update(builds, (open) => [...open, build]),
        () =>
          SubscriptionRef.update(builds, (open) =>
            open.filter((one) => one !== build),
          ),
      );
      const machinesLayer = Layer.effectContext(
        Effect.map(
          Effect.forEach(held, ({ machine, fakes }) =>
            Effect.map(
              Layer.build(chain(fakes.map(layerOf))),
              (context) =>
                [machine, context as Context.Context<never>] as const,
            ),
          ),
          (built) => Context.make(FakeMachines, new Map(built)),
        ),
      );
      return machinesLayer.pipe(Layer.provideMerge(chain(top.map(layerOf))));
    }),
  );

  const machine = (name: string) =>
    Layer.effectContext(
      Effect.flatMap(FakeMachines, (built) => {
        const context = built.get(name);
        return context === undefined
          ? Effect.die(
              new Error(
                `[@kestack/kabuki] FakeWorld: no Machine is named ${name}`,
              ),
            )
          : Effect.succeed(context);
      }),
    );

  const fakesOf = (build: Build | undefined) => {
    const started = build ? [...build.values()] : [];
    if (started.length === 0) return Stream.succeed<ReadonlyArray<FakeNow>>([]);
    return Stream.zipLatestAll(
      ...started.map(({ name, fake, state }) =>
        SubscriptionRef.changes(state).pipe(
          Stream.map((value) => nowOf(name, fake, value, startOf(name, fake))),
        ),
      ),
    );
  };
  const told: Stream.Stream<ReadonlyArray<FakeNow>> = SubscriptionRef.changes(
    builds,
  ).pipe(Stream.switchMap((open) => fakesOf(open.at(-1))));

  const grouped = (fakes: ReadonlyArray<FakeNow>): ReadonlyArray<FakeNow> => {
    if (groups.length === 0 || fakes.length === 0) return fakes;
    const values = Object.fromEntries(
      fakes.map(({ name, value }) => [name, value]),
    );
    const initials = Object.fromEntries(
      fakes.map(({ name, initial }) => [name, initial]),
    );
    return groups.map(({ name, state, now, controls }) => ({
      name,
      state,
      value: now(values),
      initial: now(initials),
      controls: payloadsOf(controls),
    }));
  };

  const controlFake = (fake: string, name: string, payload: unknown) =>
    Effect.gen(function* () {
      const build = (yield* SubscriptionRef.get(builds)).at(-1);
      if (!build)
        return yield* Effect.fail(
          'The Fake World has not started: build its layer first',
        );
      const started = build.get(fake);
      if (!started) return yield* Effect.fail(`No Fake is named ${fake}`);
      const { controls } = started.fake;
      const one = Object.hasOwn(controls, name) ? controls[name] : undefined;
      if (!one) return yield* Effect.fail(`${fake} has no control ${name}`);
      const decoded = yield* decodedFor(`${fake} ${name}`, one, payload);
      yield* one.run(decoded, started.state);
      return 'done' as const;
    });

  const control = (
    fake: string,
    name: string,
    payload: unknown,
  ): Effect.Effect<'done', string> => {
    if (groups.length === 0) return controlFake(fake, name, payload);
    return Effect.gen(function* () {
      const group = groups.find((one) => one.name === fake);
      if (!group) return yield* Effect.fail(`No Fake is named ${fake}`);
      const one = Object.hasOwn(group.controls, name)
        ? group.controls[name]
        : undefined;
      if (!one) return yield* Effect.fail(`${fake} has no control ${name}`);
      const decoded = yield* decodedFor(`${fake} ${name}`, one, payload);
      for (const step of one.steps(decoded))
        yield* controlFake(step.fake, step.control, step.payload);
      return 'done' as const;
    });
  };

  return {
    layer: layer as Layer.Layer<any, any, any>,
    machine: machine as FakeWorld<never, any, any, Machines>['machine'],
    fakes: Stream.map(told, grouped),
    control,
    scenes,
  };
};

/**
 * Whether the world is being built to play a Scene: `true` in every Fake's
 * Layer of a build a Stage makes, `false` otherwise.
 *
 * A Fake that remembers its state across page loads reads it as its Layer is
 * built, and loads nothing it remembered while it is `true`; it may still save.
 */
const Playing = Context.Reference<boolean>('@kestack/kabuki/fake/Playing', {
  defaultValue: () => false,
});

/**
 * An app's Fakes together.
 *
 * `make` takes the list, each name once, where some of them start, and the
 * app's openings; its Layer serves them all, and `fakes` and `control` show and
 * drive the world it starts. `Playing` tells a Fake's Layer whether its build
 * is one made to play a Scene.
 */
export const FakeWorld = { make, Playing };
