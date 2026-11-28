import { Clock, Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { CurrentAccount } from '@kestack/web-platform/recipes/account-switcher';
import { Cloud } from '../../../../services/cloud/contract/index.ts';
import { accountOf, LIST_EVERY, rowOf } from '../../../logic/shared/index.ts';
import type { PluginShape } from './shared/index.ts';

export const workers: WorkersOf<typeof PluginShape> = {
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
        yield* self.send({
          _tag: 'Listed',
          computers: all.map(rowOf),
          at: yield* Clock.currentTimeMillis,
        });
      }).pipe(
        Effect.catch((error) =>
          self.send({ _tag: 'ListFailed', reason: String(error) }),
        ),
        Effect.andThen(Effect.sleep(LIST_EVERY)),
        Effect.forever,
      ),
  },
};
