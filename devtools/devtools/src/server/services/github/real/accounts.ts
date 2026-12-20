import { Effect } from 'effect';

import { ChangesRefused } from '../../../rpc/contract/index.js';
import { gh } from './gh.js';

export interface Account {
  readonly name: string;
  readonly token: string;
}

export const accountsIn = (status: string) =>
  [...status.matchAll(/Logged in to github\.com account (\S+)/g)].map(
    (found) => found[1]!,
  );

export const firstReader = <E, R>(
  names: ReadonlyArray<string>,
  reads: (name: string) => Effect.Effect<Account | null, E, R>,
): Effect.Effect<Account | null, E, R> =>
  names.length === 0
    ? Effect.succeed(null)
    : Effect.flatMap(reads(names[0]!), (account) =>
        account === null
          ? firstReader(names.slice(1), reads)
          : Effect.succeed(account),
      );

const readsWith = (repository: string) => (name: string) =>
  Effect.gen(function* () {
    const token = (yield* gh(['auth', 'token', '--user', name])).trim();
    yield* gh(['api', `repos/${repository}`, '--silent'], token);
    return { name, token };
  }).pipe(Effect.orElseSucceed(() => null));

export const accountFor = (repository: string) =>
  Effect.gen(function* () {
    const status = yield* gh([
      'auth',
      'status',
      '--hostname',
      'github.com',
    ]).pipe(Effect.catch((refused) => Effect.succeed(refused.message)));
    const account = yield* firstReader(
      accountsIn(status),
      readsWith(repository),
    );
    return account === null
      ? yield* new ChangesRefused({
          message: `No GitHub account signed in to gh can read ${repository}. Sign in with: gh auth login`,
        })
      : account;
  });
