import { Console, Effect } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { Background } from '@kestack/cli-platform';
import type { Program } from '@kestack/cli-platform';
import { Cloud } from '../services/cloud/contract/index.ts';

const TURNED_ON = {
  started: 'Connect is running, and starts by itself when you log in.',
  updated: 'Connect is updated and running.',
  'already-running': 'Connect is already running, all good.',
};

export const signedIn = Effect.gen(function* () {
  yield* (yield* Cloud).check;
  const { check, signIn, current } = yield* Accounts;
  if ((yield* check)._tag !== 'SignedIn') yield* signIn();
  const now = yield* current;
  if (now._tag === 'SignedIn')
    yield* Console.log(`Signed in as ${now.active.email}.`);
});

export const connect = (program: Program) =>
  Effect.gen(function* () {
    yield* signedIn;
    const turned = yield* (yield* Background).turnOn(program);
    yield* Console.log(`${TURNED_ON[turned]} You can close this window.`);
  });
