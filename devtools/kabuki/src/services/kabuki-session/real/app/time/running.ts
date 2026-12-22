import { Effect } from 'effect';
import type { Runtime } from '@kestack/kabuki';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { StepNotFound } from '../../../../../server/rpc/session/contract/index.ts';
import type { Step } from '../../../../../server/rpc/session/contract/index.ts';
import type { Recorder } from './recorder.ts';

export const runtimeOf = (app: AppRuntime): Effect.Effect<Runtime> =>
  Effect.suspend(() =>
    app.runtime
      ? Effect.succeed(app.runtime)
      : Effect.callback<Runtime>((resume) => {
          const stop = app.subscribe(() => {
            if (!app.runtime) return;
            stop();
            resume(Effect.succeed(app.runtime));
          });
          return Effect.sync(stop);
        }),
  );

export const stepNotFound = (recorder: Recorder, step: Step) => {
  const { entries } = recorder;
  return new StepNotFound({
    step,
    oldest: entries[0]?.id ?? null,
    newest: entries.at(-1)?.id ?? null,
  });
};

export const resolve = (
  recorder: Recorder,
  at: Step | undefined,
): Effect.Effect<
  { readonly id: number | null; readonly step: Step },
  StepNotFound
> => {
  if (at === undefined) {
    const { head } = recorder;
    return Effect.succeed({ id: head, step: head ?? 'start' });
  }
  if (at === 'start') return Effect.succeed({ id: null, step: at });
  return recorder.entry(at)
    ? Effect.succeed({ id: at, step: at })
    : Effect.fail(stepNotFound(recorder, at));
};

export const replayed = <A>(recorder: Recorder, step: Step, work: () => A) =>
  Effect.try({ try: work, catch: () => stepNotFound(recorder, step) });
