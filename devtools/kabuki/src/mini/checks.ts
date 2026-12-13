import { Clock, Effect } from 'effect';
import { Story } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { Report } from '@kestack/kabuki/fake/types';
import type { AnyActor } from '@kestack/kabuki/types';
import type { AppRuntime } from '@kestack/kabuki/react/types';

const TIMEOUT = 5_000;

export type Check =
  | { readonly _tag: 'Running' }
  | { readonly _tag: 'Held'; readonly ms: number }
  | { readonly _tag: 'Failed'; readonly reason: string; readonly ms: number };

const timed = (played: Effect.Effect<Report, unknown>) =>
  Effect.gen(function* () {
    const started = yield* Clock.currentTimeMillis;
    const report = yield* Effect.result(played);
    const ms = (yield* Clock.currentTimeMillis) - started;
    if (report._tag === 'Failure')
      return {
        _tag: 'Failed',
        reason: String(report.failure),
        ms,
      } satisfies Check as Check;
    const { failure } = report.success;
    return failure === null
      ? ({ _tag: 'Held', ms } satisfies Check)
      : ({ _tag: 'Failed', reason: failure.reason, ms } satisfies Check);
  });

export const checked = (
  actor: AnyActor,
  world: FakeWorld,
  id: string,
): Promise<Check> =>
  Effect.runPromise(
    timed(
      Effect.scoped(
        Effect.flatMap(Story.headless(actor, world as never), (stage) =>
          Story.play(stage, id, { timeout: TIMEOUT }),
        ),
      ),
    ),
  );

const runtimeOf = (app: AppRuntime) =>
  Effect.callback<void>((resume) => {
    if (app.runtime) return resume(Effect.void);
    const stop = app.subscribe(() => {
      if (!app.runtime) return;
      stop();
      resume(Effect.void);
    });
    return Effect.sync(stop);
  });

export const played = (
  app: AppRuntime,
  world: FakeWorld,
  id: string,
): Promise<Check> =>
  Effect.runPromise(
    timed(
      Effect.andThen(
        runtimeOf(app),
        Effect.suspend(() =>
          Story.play(Story.stage(app, world), id, { timeout: TIMEOUT }),
        ),
      ),
    ),
  );
