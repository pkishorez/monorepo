import { Effect, Option, Stream } from 'effect';
import { Move, Scene } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import type { Answer } from './address.ts';

const PATIENCE = 8_000;

const possibleNow = (app: AppRuntime, world: FakeWorld) =>
  Effect.map(Stream.runHead(world.fakes), (fakes) =>
    app.runtime === null
      ? []
      : Move.possible(
          app.runtime,
          world.moves,
          Object.fromEntries(
            Option.getOrElse(fakes, () => []).map(({ name, value }) => [
              name,
              value,
            ]),
          ),
        ),
  );

export const played = (
  app: AppRuntime,
  world: FakeWorld,
  { scene, move }: { readonly scene: string; readonly move: string | null },
): Promise<Answer> =>
  Effect.gen(function* () {
    const { failure } = yield* Scene.play(Scene.stage(app, world), scene, {
      timeout: PATIENCE,
    });
    if (failure !== null)
      return { problem: `${failure.scene}: ${failure.reason}`, moves: [] };
    const possible = yield* possibleNow(app, world);
    const moves = possible.map(({ id, steps }) => ({
      id,
      steps: steps.map(Move.label),
    }));
    if (move === null) return { problem: null, moves };
    const found = possible.find(({ id }) => id === move);
    if (found === undefined)
      return { problem: `${move} is not possible after ${scene}`, moves };
    const problem = yield* Move.play({ world, screen: document }, found.steps, {
      speed: 0,
      timeout: PATIENCE,
    }).pipe(
      Effect.match({ onSuccess: () => null, onFailure: (reason) => reason }),
    );
    return { problem, moves };
  }).pipe(
    Effect.catchDefect((defect) =>
      Effect.succeed({ problem: String(defect), moves: [] }),
    ),
    Effect.runPromise,
  );
