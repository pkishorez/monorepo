import { Effect, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import type { SelfOf } from '@kestack/kabuki/types';
import type { CloudUiShape } from './shape.ts';

type Self = SelfOf<typeof CloudUiShape>;

export const watchAccounts = (self: Self) =>
  Effect.flatMap(Accounts, ({ state }) =>
    Stream.runForEach(state, (now) => {
      if (now._tag === 'SignedOut') return self.send({ _tag: 'SignedOutSeen' });
      if (now._tag === 'Checking') return Effect.void;
      const { id, email, name } = now.active;
      return self.send({ _tag: 'SignedInSeen', account: { id, email, name } });
    }),
  );

export const check = (self: Self) =>
  Effect.flatMap(Accounts, ({ check }) => check).pipe(
    Effect.catch(({ message }) =>
      self.send({ _tag: 'CheckFailed', why: message }),
    ),
    Effect.catchDefect((defect) =>
      self.send({ _tag: 'CheckFailed', why: String(defect) }),
    ),
  );

export const signIn = (self: Self) =>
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

export const signOut = (self: Self) =>
  Effect.flatMap(Accounts, ({ signOutAll }) => signOutAll).pipe(
    Effect.catch(({ message }) =>
      self.send({ _tag: 'SignOutFailed', why: message }),
    ),
    Effect.catchDefect((defect) =>
      self.send({ _tag: 'SignOutFailed', why: String(defect) }),
    ),
  );
