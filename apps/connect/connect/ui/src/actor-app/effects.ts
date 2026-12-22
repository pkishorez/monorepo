import { Effect, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import type { SelfOf } from '@kestack/kabuki/types';
import type { AppShape } from './shape.ts';

export const watchAccounts = (self: SelfOf<typeof AppShape>) =>
  Effect.flatMap(Accounts, ({ state }) =>
    Stream.runForEach(state, (now) => {
      if (now._tag === 'SignedIn')
        return self.send({ _tag: 'SignedInSeen', name: now.active.name });
      if (now._tag === 'SignedOut') return self.send({ _tag: 'SignedOutSeen' });
      return Effect.void;
    }),
  );

export const signIn = (self: SelfOf<typeof AppShape>) =>
  Effect.flatMap(Accounts, (accounts) =>
    accounts.signIn({ provider: 'google' }),
  ).pipe(
    Effect.match({
      onSuccess: () => null,
      onFailure: ({ message }) => message,
    }),
    Effect.catchDefect((defect) => Effect.succeed(String(defect))),
    Effect.flatMap((why) => self.send({ _tag: 'SignInEnded', why })),
  );
