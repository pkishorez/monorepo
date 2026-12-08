import { Effect, Stream } from 'effect';
import type { Pulse } from '../../../../../../server/rpc/contract/index.ts';
import { Time } from '../../../../../../services/time/contract/index.ts';
import { Vault } from '../../../../../../services/vault/contract/index.ts';
import type { Seen } from './shared/index.ts';

const RETRY_AFTER = '500 millis';

export const data = {
  seen: {
    args: ({ model }: { readonly model: { readonly account: string } }) => ({
      account: model.account,
    }),
    read: ({
      args,
      set,
    }: {
      readonly args: { readonly account: string };
      readonly set: (seen: Seen) => Effect.Effect<void>;
    }) =>
      Effect.gen(function* () {
        const vault = yield* Vault;
        let last: Pulse | null = null;
        yield* vault.pulse(args.account).pipe(
          Stream.runForEach((pulse) => {
            last = pulse;
            return set({ pulse, reachable: true });
          }),
          Effect.catch(() => set({ pulse: last, reachable: false })),
          Effect.andThen(Effect.sleep(RETRY_AFTER)),
          Effect.forever,
        );
      }),
  },
  now: {
    read: ({ set }: { readonly set: (now: number) => Effect.Effect<void> }) =>
      Effect.flatMap(Time, ({ changes }) => Stream.runForEach(changes, set)),
  },
};
