import { Effect, Option, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import type { SelfOf } from '@kestack/kabuki/types';
import { AccountGroup } from '../replica/index.ts';
import { AppStorage } from '../services/app-storage/contract/index.ts';
import { Downloads } from '../services/downloads/contract/index.ts';
import type { CloudUiShape } from './shape.ts';
import { downloadPrefix } from './shared/index.ts';
import type { Account } from './shared/index.ts';

type Self = SelfOf<typeof CloudUiShape>;

const plain = ({ id, email, name, image }: Account): Account => ({
  id,
  email,
  name,
  image,
});

export const watchAccounts = (self: Self) =>
  Effect.flatMap(Accounts, ({ state }) =>
    Stream.runForEach(state, (now) => {
      if (now._tag === 'SignedOut') return self.send({ _tag: 'SignedOutSeen' });
      if (now._tag === 'SignedIn')
        return self.send({
          _tag: 'SignedInSeen',
          who: {
            account: plain(now.active),
            accounts: now.accounts.map(plain),
            switchingTo: now.switchingTo?.id ?? null,
          },
        });
      if (now.last === undefined) return Effect.void;
      const last = plain(now.last);
      return self.send({
        _tag: 'SignedInSeen',
        who: { account: last, accounts: [last], switchingTo: null },
      });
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

export const switchTo = (self: Self, id: string) =>
  Effect.flatMap(Accounts, (accounts) => accounts.switchTo(id)).pipe(
    Effect.match({
      onSuccess: () => null,
      onFailure: ({ message }) => `Couldn’t switch accounts: ${message}`,
    }),
    Effect.catchDefect((defect) => Effect.succeed(String(defect))),
    Effect.flatMap((problem) => self.send({ _tag: 'AccountChanged', problem })),
  );

export const addAccount = (self: Self) =>
  Effect.flatMap(Accounts, (accounts) =>
    accounts.signIn({ provider: 'google' }),
  ).pipe(
    Effect.match({
      onSuccess: () => null,
      onFailure: ({ _tag, message }) =>
        _tag === 'SignInCancelled'
          ? null
          : `Couldn’t add an account: ${message}`,
    }),
    Effect.catchDefect((defect) => Effect.succeed(String(defect))),
    Effect.flatMap((problem) => self.send({ _tag: 'AccountChanged', problem })),
  );

export const signOut = (self: SelfOf<typeof CloudUiShape, 'SigningOut'>) =>
  Effect.gen(function* () {
    const { who, isAll } = (yield* self.get).state;
    const accounts = yield* Accounts;
    yield* isAll ? accounts.signOutAll : accounts.signOut(who.account.id);
  }).pipe(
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
    const { clear } = yield* AppStorage;
    yield* Effect.all(
      state.leaving.flatMap(({ id: account }) => [
        AccountGroup.effect.clear({ account }),
        removeFiles(account),
        ...state.apps.map((app) => clear({ account, app })),
      ]),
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
