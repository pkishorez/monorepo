import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Time } from '../../../../services/time/contract/index.ts';
import { Vault } from '../../../../services/vault/contract/index.ts';
import type { EnvelopeShape } from './shared/index.ts';

export const openingWorkers: WorkersOf<typeof EnvelopeShape, 'Opening'> = {
  open: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const vault = yield* Vault;
        const answer = yield* vault.open(model.link).pipe(
          Effect.map((envelope) => ({ _tag: 'Found' as const, envelope })),
          Effect.catchTag('LinkNotFound', () =>
            Effect.succeed({ _tag: 'Missed' as const }),
          ),
          Effect.catchTag('VaultUnavailable', ({ reason }) =>
            Effect.succeed({ _tag: 'Refused' as const, reason }),
          ),
        );
        yield* self.send(answer);
      }),
  },
};

export const sealedWorkers: WorkersOf<typeof EnvelopeShape, 'Sealed'> = {
  waits: {
    run: (self) =>
      Effect.gen(function* () {
        const { state } = yield* self.get;
        const { changes } = yield* Time;
        yield* changes.pipe(
          Stream.filter((now) => now >= state.opensAt),
          Stream.runHead,
        );
        yield* self.send({ _tag: 'TimeCame' });
      }),
  },
};

export const data = {
  now: {
    read: ({ set }: { readonly set: (now: number) => Effect.Effect<void> }) =>
      Effect.flatMap(Time, ({ changes }) => Stream.runForEach(changes, set)),
  },
};
