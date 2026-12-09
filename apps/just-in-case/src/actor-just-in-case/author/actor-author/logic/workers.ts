import { Effect, Schedule, Stream } from 'effect';
import { Accounts, type AccountsState } from '@kestack/auth-toolkit/client';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Vault } from '../../../../services/vault/contract/index.ts';
import type { AuthorShape, Who } from './shared/index.ts';

const RETRY_EVERY = '5 seconds';

const whoOf = ({
  id,
  name,
  email,
}: {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}): Who => ({ id, name, email });

const changeOf = (now: AccountsState) => {
  switch (now._tag) {
    case 'Checking':
      return { who: null, checking: true };
    case 'SignedIn':
      return { who: whoOf(now.active), checking: false };
    case 'SignedOut':
      return { who: null, checking: false };
  }
};

export const workers: WorkersOf<typeof AuthorShape> = {
  accounts: {
    run: (self) =>
      Effect.flatMap(Accounts, ({ state }) =>
        Stream.runForEach(state, (now) =>
          self.send({ _tag: 'AccountsChanged', ...changeOf(now) }),
        ),
      ),
  },
};

export const signedInWorkers: WorkersOf<typeof AuthorShape, 'SignedIn'> = {
  me: {
    each: ({ state }) => (state.handle === null ? [state.who.id] : []),
    run: (self, account) =>
      Effect.gen(function* () {
        const { state } = yield* self.get;
        const vault = yield* Vault;
        const { handle } = yield* vault
          .me({ account, name: state.who.name, email: state.who.email })
          .pipe(Effect.retry(Schedule.spaced(RETRY_EVERY)), Effect.orDie);
        yield* self.send({ _tag: 'HandleFound', account, handle });
      }),
  },
};
