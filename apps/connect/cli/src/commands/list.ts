import { Console, Effect, Option } from 'effect';
import { computerNames } from '../folders/index.js';
import { readConnection } from '../services/store/real/index.js';
import { foldersOf, statusOf } from './shared.js';

export const list = () =>
  Effect.gen(function* () {
    const names = computerNames();
    if (names.length === 0)
      return yield* Console.log(
        'No Computers yet; `ke-connect serve` makes one.',
      );
    for (const name of names) {
      const own = yield* foldersOf(name);
      const running = yield* statusOf(own);
      const kept = yield* readConnection(own.db).pipe(
        Effect.orElseSucceed(() => null),
      );
      yield* Console.log(
        [
          name,
          Option.isSome(running) ? 'running' : 'stopped',
          Option.flatMap(running, ({ url }) => Option.fromNullishOr(url)).pipe(
            Option.getOrElse(() => '-'),
          ),
          kept === null ? '-' : new Date(kept.startedAt).toISOString(),
        ].join('\t'),
      );
    }
  });
