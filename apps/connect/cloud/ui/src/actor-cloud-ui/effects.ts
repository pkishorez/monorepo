import { Effect, Option, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import type { SelfOf } from '@kestack/kabuki/types';
import { Downloads } from '@kestack/plugin-downloads';
import { Voice } from '@kestack/plugin-voice';
import { Replica } from '@kestack/replica-toolkit';
import { setReduceMotion } from '@kestack/web-platform/ui/foundations';
import { AccountGroup, ReduceMotion } from '../replica/index.ts';
import type { CloudUiShape } from './shape.ts';
import type { Account } from './shared/index.ts';

type Self = SelfOf<typeof CloudUiShape>;

const UNREACHED =
  'The sign-in can’t be reached. Check your connection and try again.';

const spoken = (error: { readonly _tag: string; readonly message: string }) =>
  error._tag === 'AuthWorkerUnavailable' ? UNREACHED : error.message;

const plain = ({ id, email, name, image }: Account): Account => ({
  id,
  email,
  name,
  image,
});

export const watchAccounts = (self: Self) =>
  Effect.flatMap(Accounts, ({ state }) =>
    Stream.runForEach(state, (now) =>
      Effect.gen(function* () {
        if (now._tag === 'Checking') {
          if (now.last === undefined)
            return yield* self.send({ _tag: 'NobodyRemembered' });
          const last = plain(now.last);
          return yield* self.send({
            _tag: 'SignedInSeen',
            who: { account: last, accounts: [last], switchingTo: null },
          });
        }
        yield* self.send({
          _tag: 'AccountsSeen',
          ids: now.accounts.map(({ id }) => id),
        });
        yield* self.send(
          now._tag === 'SignedOut'
            ? { _tag: 'SignedOutSeen' }
            : {
                _tag: 'SignedInSeen',
                who: {
                  account: plain(now.active),
                  accounts: now.accounts.map(plain),
                  switchingTo: now.switchingTo?.id ?? null,
                },
              },
        );
      }),
    ),
  );

export const followReduceMotion = () =>
  Stream.runForEach(ReduceMotion.effect.stream, (chosen) =>
    Effect.sync(() => setReduceMotion(chosen)),
  );

export const check = (self: Self) =>
  Effect.flatMap(Accounts, ({ check }) => check).pipe(
    Effect.mapError(spoken),
    Effect.timeoutOrElse({
      duration: '15 seconds',
      orElse: () => Effect.fail(UNREACHED),
    }),
    Effect.catch((why) => self.send({ _tag: 'CheckFailed', why })),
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
      onFailure: spoken,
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
      onFailure: (error) =>
        error._tag === 'SignInCancelled'
          ? null
          : `Couldn’t add an account: ${spoken(error)}`,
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

const PATIENCE = '10 seconds';

const keepFiles = (accounts: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const downloads = yield* Downloads;
    const folders = accounts.map(
      (account) => `${AccountGroup.path({ account })}/`,
    );
    const list = yield* Stream.runHead(downloads.list);
    yield* Effect.forEach(
      Option.getOrElse(list, () => []).filter(
        ({ id }) => !folders.some((folder) => id.startsWith(folder)),
      ),
      ({ id }) => downloads.remove(id),
      { concurrency: 'unbounded', discard: true },
    );
  }).pipe(Effect.mapError(({ why }) => ({ message: why })));

const keepQueued = (accounts: ReadonlyArray<string>) => {
  const folders = accounts.map(
    (account) => `${AccountGroup.path({ account })}/`,
  );
  return Replica.keepLines((queue) =>
    folders.some((folder) => queue.startsWith(folder)),
  );
};

const keepNotes = (accounts: ReadonlyArray<string>) =>
  Effect.flatMap(Voice, ({ notes }) => notes.keepOnly(accounts)).pipe(
    Effect.mapError(({ why }) => ({ message: why })),
  );

const whyNot = <E extends { readonly message: string }, R>(
  clearing: Effect.Effect<void, E, R>,
) =>
  clearing.pipe(
    Effect.timeout(PATIENCE),
    Effect.match({
      onSuccess: () => null,
      onFailure: ({ message }) => message,
    }),
    Effect.catchDefect((defect) => Effect.succeed(String(defect))),
  );

export const keepAccounts = (accounts: ReadonlyArray<string>) =>
  Effect.map(
    Effect.all(
      [
        whyNot(AccountGroup.effect.keep(accounts)),
        whyNot(keepQueued(accounts)),
        whyNot(keepFiles(accounts)),
        whyNot(keepNotes(accounts)),
      ],
      { concurrency: 'unbounded' },
    ),
    (whys) => whys.find((why) => why !== null) ?? null,
  );

export const tidy = (self: Self) =>
  Effect.gen(function* () {
    const { signedIn } = (yield* self.get).model;
    if (signedIn === null) return;
    const why = yield* keepAccounts(signedIn);
    if (why !== null)
      yield* Effect.logWarning(
        `Data of an account that left is still on this device: ${why}`,
      );
  });

export const clear = (self: SelfOf<typeof CloudUiShape, 'Clearing'>) =>
  Effect.gen(function* () {
    const { signedIn } = (yield* self.get).model;
    yield* self.send({
      _tag: 'Cleared',
      why: signedIn === null ? null : yield* keepAccounts(signedIn),
    });
  });
