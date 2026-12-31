import { Effect } from 'effect';
import { Flow, Scene } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import type { Answer } from './address.ts';

export const flowPlayed = (
  app: AppRuntime,
  world: FakeWorld,
  id: string,
): Promise<Answer> =>
  Effect.gen(function* () {
    const { flows } = Flow.list(world);
    const found = flows.find((one) => one.id === id && one.kind === 'flow');
    if (found === undefined) return `No Flow has the id ${id}`;
    const { failure, steps } = yield* Flow.play(
      Scene.stage(app, world),
      Flow.pathThrough(world, found.story),
    );
    return failure && `${steps[failure.step]!.name}: ${failure.reason}`;
  }).pipe(
    Effect.catchDefect((defect) => Effect.succeed(String(defect))),
    Effect.map((problem) => ({ problem, moves: [] })),
    Effect.runPromise,
  );
