import { Cause, Effect } from 'effect';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import type { Getting } from '../../../rpc/library/contract/index.ts';
import { Shelf } from '../../../services/shelf/contract/index.ts';
import type { ShelfFailed } from '../../../services/shelf/contract/index.ts';
import { Steps } from '../../../services/steps/contract/index.ts';
import type { ItemShape } from './shape.ts';
import { isKept, itemRow } from './shared/index.ts';

type Self = SelfOf<typeof ItemShape>;

const AGAIN_AFTER = '5 seconds';

const untilItWorks = (
  doing: string,
  work: Effect.Effect<void, ShelfFailed>,
): Effect.Effect<void> =>
  Effect.catch(work, ({ why }) =>
    Effect.logWarning(doing, why).pipe(
      Effect.andThen(Effect.sleep(AGAIN_AFTER)),
      Effect.andThen(untilItWorks(doing, work)),
    ),
  );

export const keep = (self: Self) =>
  Effect.gen(function* () {
    const item = yield* self.until((now) => !isKept(now));
    const row = itemRow(item);
    yield* untilItWorks(
      'A video could not be written down',
      (yield* Shelf).keep(row, item.model.kept === null ? 'Insert' : 'Update'),
    );
    yield* self.send({ _tag: 'RowKept', row });
  }).pipe(Effect.forever);

const progressTo = (self: Self) => {
  let last = '';
  return (fraction: number, getting: Getting = null) => {
    const progress = Math.floor(Math.min(1, Math.max(0, fraction)) * 100) / 100;
    const now = `${progress} ${getting}`;
    if (now === last) return Effect.void;
    last = now;
    return Effect.asVoid(self.send({ _tag: 'Progressed', progress, getting }));
  };
};

export const work = (self: Self) =>
  Effect.gen(function* () {
    const { model, state } = yield* self.get;
    if (state._tag !== 'Working')
      return yield* Effect.asVoid(self.send({ _tag: 'StepStopped' }));
    const steps = yield* Steps;
    const ended = yield* Effect.raceFirst(
      Effect.map(
        steps.run(state.step, model.facts, progressTo(self)),
        (found) => ({ _tag: 'StepDone', found }) as const,
      ),
      Effect.as(
        self.until((now) => now.state._tag === 'Stopping'),
        { _tag: 'StepStopped' } as const,
      ),
    ).pipe(
      Effect.catchTags({
        ToolGone: ({ tool, state }) =>
          Effect.succeed({ _tag: 'ToolLost', tool, state } as const),
        StepFailed: ({ why }) =>
          Effect.succeed({ _tag: 'StepFailed', why } as const),
      }),
      Effect.catchDefect((defect) =>
        Effect.as(Effect.logError('A step broke', Cause.die(defect)), {
          _tag: 'StepFailed',
          why: `Something went wrong: ${String(defect)}`,
        } as const),
      ),
    );
    yield* self.send(ended);
  });

export const remove = (self: SelfOf<typeof ItemShape, 'Removing'>) =>
  Effect.gen(function* () {
    const item = yield* self.until(isKept);
    yield* untilItWorks(
      'A video could not be deleted',
      (yield* Shelf).remove(item.model.facts.videoId),
    );
    yield* self.send({ _tag: 'Removed' });
  });

export const operations = {
  saved: (self) => Effect.asVoid(self.until(isKept)),
  changeSettings: (self, { settings }) =>
    Effect.andThen(
      self.send({ _tag: 'SettingsChosen', settings }),
      Effect.asVoid(self.until(isKept)),
    ),
  retry: (self) =>
    Effect.andThen(
      self.send({ _tag: 'RetryAsked' }),
      Effect.asVoid(self.until(isKept)),
    ),
  remove: (self) =>
    Effect.andThen(
      self.send({ _tag: 'DeleteAsked' }),
      Effect.asVoid(self.until(isKept)),
    ),
} satisfies OperationsOf<typeof ItemShape>;
