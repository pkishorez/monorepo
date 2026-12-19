import { Console, Effect } from 'effect';
import { Background } from '@kestack/cli-platform';

export const stop = Effect.gen(function* () {
  yield* (yield* Background).turnOff;
  yield* Console.log(
    'Connect is off. Run npx @kestack/connect to start it again.',
  );
});
