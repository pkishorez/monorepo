import { Effect, Schedule, Stream } from 'effect';
import type { Inbox } from '../../../../../../../../server/rpc/contract/index.ts';
import {
  Vault,
  type Author,
} from '../../../../../../../../services/vault/contract/index.ts';

const RETRY_EVERY = '5 seconds';

export const data = {
  inbox: {
    args: ({ model }: { readonly model: { readonly reader: Author } }) =>
      model.reader,
    read: ({
      args,
      set,
    }: {
      readonly args: Author;
      readonly set: (inbox: Inbox) => Effect.Effect<void>;
    }) =>
      Effect.flatMap(Vault, (vault) =>
        Stream.runForEach(vault.inbox(args), set),
      ).pipe(Effect.retry(Schedule.spaced(RETRY_EVERY)), Effect.orDie),
  },
};
