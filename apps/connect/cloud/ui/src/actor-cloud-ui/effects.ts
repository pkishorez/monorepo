import { Effect, Option, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import type { SelfOf } from '@kestack/kabuki/types';
import { AccountGroup } from '../replica/index.ts';
import { AppStorage } from '../services/app-storage/contract/index.ts';
import { Downloads } from '../services/downloads/contract/index.ts';
import type { CloudUiShape } from './shape.ts';
import { downloadPrefix } from './shared/index.ts';

type Self = SelfOf<typeof CloudUiShape>;

export const watchAccounts = (self: Self) =>
  Effect.flatMap(Accounts, ({ state }) =>
    Stream.runForEach(state, (now) => {
      if (now._tag === 'SignedOut') return self.send({ _tag: 'SignedOutSeen' });
      const account = now._tag === 'Checking' ? now.last : now.active;
      if (account === undefined) return Effect.void;
      const { id, email, name } = account;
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

const TO_CLEAR = '10 seconds';

const removeFiles = (account: string) =>
  Effect.gen(function* () {
    const downloads = yield* Downloads;
    const list = yield* Stream.runHead(downloads.list);
    yield* Effect.forEach(
      Option.getOrElse(list, () => []).filter(({ id }) =>
        id.startsWith(downloadPrefix(account)),
      ),
      ({ id }) => downloads.remove(id),
      { discard: true },
    );
  });

export const clearDevice = (self: SelfOf<typeof CloudUiShape, 'Clearing'>) =>
  Effect.gen(function* () {
    const { state } = yield* self.get;
    const { apps } = state;
    const account = state.account.id;
    const { clear } = yield* AppStorage;
    yield* Effect.all(
      [
        AccountGroup.effect.clear({ account }),
        removeFiles(account),
        ...apps.map((app) => clear({ account, app })),
      ],
      { concurrency: 'unbounded', discard: true },
    );
  }).pipe(
    Effect.timeout(TO_CLEAR),
    Effect.match({
      onSuccess: () => null,
      onFailure: ({ message }) => message,
    }),
    Effect.catchDefect((defect) => Effect.succeed(String(defect))),
    Effect.flatMap((why) => self.send({ _tag: 'Cleared', why })),
  );
