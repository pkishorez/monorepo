import { Console, Effect, Option } from 'effect';
import { foldersOf, statusOf, stopRunning } from '../shared.js';

export const stop = (name: string) =>
  Effect.gen(function* () {
    const own = yield* foldersOf(name);
    if (Option.isNone(yield* statusOf(own)))
      return yield* Console.log(`${name} is not running`);
    yield* stopRunning(own);
    yield* Console.log(`Stopped ${name}`);
  });
