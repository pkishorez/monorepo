import { Clock, Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { CurrentAccount } from '@kestack/web-platform/recipes/account-switcher';
import { Cloud } from '../../../../services/cloud/contract/index.ts';
import { accountOf, LIST_EVERY, rowOf } from '../../../logic/shared/index.ts';
import type { ComputersShape } from './shared/index.ts';

const reasonOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : String(error);

export const workers: WorkersOf<typeof ComputersShape> = {
  account: {
    run: (self) =>
      Effect.flatMap(CurrentAccount, ({ state }) =>
        Stream.runForEach(state, (current) =>
          self.send({ _tag: 'AccountChanged', account: accountOf(current) }),
        ),
      ),
  },
  list: {
    each: ({ model }) => (model.account === null ? [] : [model.account]),
    run: (self) =>
      Effect.gen(function* () {
        const cloud = yield* Cloud;
        const all = yield* cloud.List();
        const choices = yield* Effect.forEach(
          all,
          ({ id }) =>
            Effect.map(
              cloud.Plugins({ id }),
              (plugins) =>
                [
                  id,
                  plugins.map(({ name, enabled }) => ({ name, enabled })),
                ] as const,
            ),
          { concurrency: 4 },
        );
        yield* self.send({
          _tag: 'Listed',
          computers: all.map(rowOf),
          choices: Object.fromEntries(choices),
          at: yield* Clock.currentTimeMillis,
        });
      }).pipe(
        Effect.catch((error) =>
          self.send({ _tag: 'ListFailed', reason: reasonOf(error) }),
        ),
        Effect.andThen(Effect.sleep(LIST_EVERY)),
        Effect.forever,
      ),
  },
};
