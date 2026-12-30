import { Effect, Option, Stream } from 'effect';
import type { AnyActor, LiveInstance, Path, Runtime } from '../core/index.ts';
import { instancesIn, isOf } from './instances.ts';
import { written } from './locator.ts';
import { doOnScreen, later } from './on-screen.ts';
import { slug } from './scene.ts';
import type { World } from './scene.ts';
import type { ControlStep, MoveStep } from './step.ts';
import type { FakeWorld } from './world.ts';

export interface Move {
  readonly _tag: 'Move';
  readonly name: string;
  readonly about: string | undefined;
  readonly steps: ReadonlyArray<MoveStep>;
}

export interface MovesFor<A = any> {
  readonly actor: A;
  readonly possible: (
    instance: LiveInstance<A>,
    world: World,
  ) => ReadonlyArray<Move | false>;
}

export interface PossibleMove {
  readonly id: string;
  readonly name: string;
  readonly about: string | undefined;
  readonly actor: string;
  readonly path: Path;
  readonly steps: ReadonlyArray<MoveStep>;
}

export interface MoveOptions {
  readonly speed?: number;
  readonly timeout?: number;
  readonly onStep?: (at: number) => Effect.Effect<void>;
}

const make = (
  name: string,
  steps: ReadonlyArray<MoveStep>,
  { about }: { readonly about?: string } = {},
): Move => ({ _tag: 'Move', name, about, steps });

const of = <A extends AnyActor>(
  actor: A,
  possible: MovesFor<A>['possible'],
): MovesFor<A> => ({ actor, possible });

const possible = (
  runtime: Runtime<any>,
  moves: ReadonlyArray<MovesFor>,
  world: World,
): ReadonlyArray<PossibleMove> => {
  const taken = new Map<string, number>();
  return instancesIn(runtime).flatMap((held) => {
    const live = runtime.at(held.instance.path);
    if (live === undefined) return [];
    const names = new Set<string>();
    return moves
      .filter(({ actor }) => isOf(held, actor as AnyActor))
      .flatMap((one) =>
        one
          .possible(live as LiveInstance<any>, world)
          .filter((move) => move !== false),
      )
      .map(({ name, about, steps }) => {
        if (names.has(name))
          throw new Error(
            `[@kestack/kabuki] Move: two Moves of ${held.instance.actor} are named ${JSON.stringify(name)}`,
          );
        names.add(name);
        const first = `${held.instance.actor}/${slug(name)}`;
        const nth = (taken.get(first) ?? 0) + 1;
        taken.set(first, nth);
        const id = nth === 1 ? first : `${first}/${nth}`;
        const { actor, path } = held.instance;
        return { id, name, about, steps, actor, path };
      });
  });
};

const label = (step: MoveStep): string => {
  switch (step._tag) {
    case 'Control':
      return `${step.fake}: ${step.control}`;
    case 'Click':
      return `click ${written(step.locator)}`;
    case 'Type':
      return `type ${JSON.stringify(step.text)} into ${written(step.locator)}`;
    case 'Gap':
      return `wait ${step.seconds}s`;
  }
};

const controlled = (
  world: FakeWorld,
  { fake, control, payload }: ControlStep,
  timeout: number,
): Effect.Effect<string | undefined> =>
  Effect.gen(function* () {
    let refused: string | undefined;
    const tried = world.control(fake, control, payload).pipe(
      Effect.match({
        onFailure: (reason) => {
          refused = reason;
          return false;
        },
        onSuccess: () => {
          refused = undefined;
          return true;
        },
      }),
    );
    if (yield* tried) return undefined;
    yield* Effect.raceFirst(
      world.fakes.pipe(
        Stream.mapEffect(() => tried),
        Stream.filter((done) => done),
        Stream.runHead,
        Effect.flatMap(
          Option.match({
            onNone: () => Effect.never,
            onSome: () => Effect.void,
          }),
        ),
      ),
      later(timeout),
    );
    return refused;
  });

const play = (
  stage: { readonly world: FakeWorld; readonly screen?: ParentNode },
  steps: ReadonlyArray<MoveStep>,
  { speed = 1, timeout = 8000, onStep }: MoveOptions = {},
): Effect.Effect<void, string> =>
  Effect.gen(function* () {
    for (const [at, step] of steps.entries()) {
      if (onStep) yield* onStep(at);
      if (step._tag === 'Gap') {
        if (speed > 0) yield* later(step.seconds * speed * 1000);
        continue;
      }
      const refused =
        step._tag === 'Control'
          ? yield* controlled(stage.world, step, timeout)
          : yield* doOnScreen(stage.screen, step, timeout);
      if (refused !== undefined)
        return yield* Effect.fail(`${label(step)}: ${refused}`);
    }
  });

export const Move = { make, for: of, possible, label, play };
