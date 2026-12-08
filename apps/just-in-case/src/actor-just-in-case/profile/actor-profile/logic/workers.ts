import { Effect, Schedule, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Time } from '../../../../services/time/contract/index.ts';
import { Vault } from '../../../../services/vault/contract/index.ts';
import { nextOpeningOf, type ProfileShape } from './shared/index.ts';

const RETRY_EVERY = '500 millis';

const answerFor = (handle: string) =>
  Effect.flatMap(Vault, (vault) => vault.profile(handle)).pipe(
    Effect.map((profile) => ({ _tag: 'Found' as const, profile })),
    Effect.catchTag('HandleNotFound', () =>
      Effect.succeed({ _tag: 'Missed' as const }),
    ),
  );

export const loadingWorkers: WorkersOf<typeof ProfileShape, 'Loading'> = {
  load: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const answer = yield* answerFor(model.handle).pipe(
          Effect.catchTag('VaultUnavailable', ({ reason }) =>
            Effect.succeed({ _tag: 'Refused' as const, reason }),
          ),
        );
        yield* self.send(answer);
      }),
  },
};

export const shownWorkers: WorkersOf<typeof ProfileShape, 'Shown'> = {
  opens: {
    run: (self) =>
      Effect.gen(function* () {
        const shown = yield* self.get;
        const next = nextOpeningOf(shown);
        if (next === null) return;
        const { changes } = yield* Time;
        yield* changes.pipe(
          Stream.filter((now) => now >= next),
          Stream.runHead,
        );
        const answer = yield* answerFor(shown.model.handle).pipe(
          Effect.retry(Schedule.spaced(RETRY_EVERY)),
          Effect.orDie,
        );
        yield* self.send(answer);
      }),
  },
};
