import { Console, Effect } from 'effect';
import { Command } from 'effect/cli';
import { DeviceSignIn } from '@kestack/auth-toolkit/client/device';
import { Background, Folder } from '@kestack/cli-platform';
import { describeStatus, StatusFile } from '../../launcher/index.ts';
import { env, folder, inEnvironment } from '../shared/which-launcher/index.ts';

const BACKGROUND = {
  running: 'Connect is on.',
  stopped: 'Connect is on, but not running now.',
  off: 'Connect is off. Run npx @kestack/connect to start it.',
};

const tellStatus = Effect.gen(function* () {
  const background = yield* (yield* Background).status;
  yield* Console.log(BACKGROUND[background]);
  if (background === 'off') return;
  const signIn = yield* (yield* DeviceSignIn).current;
  if (signIn === null)
    return yield* Console.log(
      'This computer is signed out. Run npx @kestack/connect to sign in.',
    );
  yield* Console.log(`Signed in as ${signIn.user.email}.`);
  if (background !== 'running') return;
  const { connect } = yield* (yield* Folder).json(StatusFile.name, StatusFile)
    .get;
  if (connect !== null) yield* Console.log(describeStatus(connect));
});

export const status = Command.make(
  'status',
  { env, folder },
  inEnvironment(() => tellStatus),
).pipe(Command.withDescription('Says how Connect is doing on this computer'));
