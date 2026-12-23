import { resolve } from 'node:path';
import { Console, Effect } from 'effect';
import { Command, Flag } from 'effect/cli';
import { Accounts } from '@kestack/auth-toolkit/client';
import { Background } from '@kestack/cli-platform';
import { runLauncherOnNode } from '../shared/run-launcher/index.ts';
import { Cloud } from '../../services/cloud/contract/index.ts';
import {
  computerName,
  env,
  folder,
  inEnvironment,
} from '../shared/which-launcher/index.ts';

const TURNED_ON = {
  started: 'Connect is running, and starts by itself when you log in.',
  updated: 'Connect is updated and running.',
  'already-running': 'Connect is already running, all good.',
};

const signedIn = Effect.gen(function* () {
  yield* (yield* Cloud).check;
  const { check, signIn, current } = yield* Accounts;
  if ((yield* check)._tag !== 'SignedIn') yield* signIn();
  const now = yield* current;
  if (now._tag === 'SignedIn')
    yield* Console.log(`Signed in as ${now.active.email}.`);
});

const inThisWindow = inEnvironment((environment, folder) =>
  Effect.andThen(
    signedIn,
    runLauncherOnNode({ environment, name: computerName(folder) }),
  ),
);

const inTheBackground = (file: string) =>
  inEnvironment((environment, folder) =>
    Effect.gen(function* () {
      yield* signedIn;
      const turned = yield* (yield* Background).turnOn({
        file,
        args: [
          'background',
          ...Object.entries(environment).flatMap(([name, value]) => [
            `--${name}`,
            value,
          ]),
          ...(folder === undefined ? [] : ['--folder', resolve(folder)]),
        ],
      });
      yield* Console.log(`${TURNED_ON[turned]} You can close this window.`);
    }),
  );

export const connect = (file: string) =>
  Command.make(
    'connect',
    {
      env,
      folder,
      foreground: Flag.Boolean('foreground').pipe(
        Flag.withDefault(false),
        Flag.withDescription('Keep it in this window, and stop it with Ctrl+C'),
      ),
    },
    ({ foreground, ...given }) =>
      (foreground ? inThisWindow : inTheBackground(file))(given),
  ).pipe(
    Command.withDescription('Runs Connect on this computer, in the background'),
  );
