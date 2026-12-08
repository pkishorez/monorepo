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

const shownAgain =
  typeof document === 'undefined'
    ? Stream.never
    : Stream.fromEventListener(document, 'visibilitychange').pipe(
        Stream.filter(() => document.visibilityState === 'visible'),
      );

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
  visits: {
    run: (self) =>
      Effect.gen(function* () {
        const { state } = yield* self.get;
        const vault = yield* Vault;
        const visit = vault
          .checkIn({ account: state.who.id, name: state.who.name })
          .pipe(Effect.retry(Schedule.spaced(RETRY_EVERY)), Effect.ignore);
        yield* visit;
        yield* Stream.runForEach(shownAgain, () => visit);
      }),
  },
};
