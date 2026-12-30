import { Effect, Option, Queue, Stream } from 'effect';
import { Move, Scene } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { FakeNow } from '@kestack/kabuki/fake/types';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { MoveRefused } from '../../../../server/rpc/session/contract/index.ts';
import type {
  MoveAsked,
  MoveProgress,
  PossibleMove,
} from '../../../../server/rpc/session/contract/index.ts';
import { following } from '../app/now/follow.ts';
import { runtimeOf } from '../app/time/running.ts';

const PATIENCE = 8000;

const possibleIn = (
  runtime: NonNullable<AppRuntime['runtime']>,
  world: FakeWorld,
  fakes: ReadonlyArray<FakeNow>,
) =>
  Move.possible(
    runtime,
    world.moves,
    Object.fromEntries(fakes.map(({ name, value }) => [name, value])),
  );

const servedIn = (world: FakeWorld) =>
  world.fakes.pipe(Stream.filter((fakes) => fakes.length > 0));

const because = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export const movesOf = (
  app: AppRuntime,
  world: FakeWorld | undefined,
): Stream.Stream<ReadonlyArray<PossibleMove>> => {
  if (!world) return Stream.succeed([]);
  let said: string | null = null;
  const read = (
    fakes: ReadonlyArray<FakeNow>,
  ): ReadonlyArray<PossibleMove> | undefined => {
    if (!app.runtime) return undefined;
    try {
      const moves = possibleIn(app.runtime, world, fakes).map(
        ({ id, name, about, actor, path, steps }) => ({
          id,
          name,
          about: about ?? null,
          actor,
          path,
          steps: steps.map((step) => ({
            label: Move.label(step),
            isGap: step._tag === 'Gap',
            isOnScreen: step._tag === 'Click' || step._tag === 'Type',
            ...(step._tag === 'Gap' ? { seconds: step.seconds } : {}),
          })),
        }),
      );
      said = null;
      return moves;
    } catch (error) {
      if (said !== because(error)) {
        said = because(error);
        console.error(
          '[@kestack/devtools-kabuki] could not say which Moves are possible',
          error,
        );
      }
      return [];
    }
  };
  return servedIn(world).pipe(
    Stream.switchMap((fakes) => following(app, () => read(fakes))),
    Stream.changesWith(
      (before, after) => JSON.stringify(before) === JSON.stringify(after),
    ),
  );
};

export const moveOf = (
  app: AppRuntime,
  world: FakeWorld | undefined,
  { id, speed }: MoveAsked,
): Stream.Stream<MoveProgress, MoveRefused> =>
  Stream.callback<MoveProgress, MoveRefused>((queue) =>
    Queue.into(
      Effect.gen(function* () {
        let at: number | null = null;
        const refused = (reason: string) => new MoveRefused({ id, at, reason });
        if (!world) return yield* refused('This app runs no FakeWorld');
        const runtime = yield* runtimeOf(app);
        const fakes = yield* Stream.runHead(servedIn(world));
        const possible = yield* Effect.try({
          try: () =>
            possibleIn(
              runtime,
              world,
              Option.getOrElse(fakes, () => []),
            ),
          catch: (error) => refused(because(error)),
        });
        const found = possible.find((one) => one.id === id);
        if (!found) return yield* refused('It cannot happen now');
        const { steps } = found;
        yield* Move.play(Scene.stage(app, world), steps, {
          speed,
          timeout: PATIENCE,
          onStep: (now) => {
            at = now;
            return Effect.asVoid(
              Queue.offer(queue, {
                at,
                total: steps.length,
                label: Move.label(steps[now]!),
              }),
            );
          },
        }).pipe(Effect.mapError(refused));
      }),
      queue,
    ),
  );
