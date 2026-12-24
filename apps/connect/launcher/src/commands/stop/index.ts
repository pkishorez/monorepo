import { Console, Effect } from 'effect';
import { Command } from 'effect/cli';
import { Background } from '@kestack/cli-platform';
import { env, folder, inEnvironment } from '../shared/which-launcher/index.ts';

const turnOff = Effect.gen(function* () {
  yield* (yield* Background).turnOff;
  yield* Console.log(
    'Connect is off. Run npx @kestack/connect to start it again.',
  );
});

export const stop = Command.make(
  'stop',
  { env, folder },
  inEnvironment(() => turnOff),
).pipe(Command.withDescription('Stops Connect on this computer'));
