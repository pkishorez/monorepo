import { Clock, Effect, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Cloud } from '../../services/cloud/contract/index.ts';
import {
  computerOf,
  type Device,
  LIST_EVERY,
  reasonOf,
} from './shared/index.ts';

export const workers: WorkersOf<typeof Device> = {
  account: {
    run: (self) =>
      Effect.flatMap(Accounts, ({ state }) =>
        Stream.runForEach(state, (now) =>
          self.send({
            _tag: 'AccountChanged',
            id: now._tag === 'SignedIn' ? now.active.id : null,
          }),
        ),
      ),
  },
  list: {
    each: ({ model }) => (model.account === null ? [] : [model.account.id]),
    run: (self) =>
      Effect.gen(function* () {
        const cloud = yield* Cloud;
        const connections = yield* cloud.List();
        const computers = yield* Effect.forEach(
          connections,
          (connection) =>
            Effect.map(cloud.Plugins({ id: connection.id }), (plugins) =>
              computerOf(
                connection,
                plugins
                  .filter(({ enabled }) => enabled)
                  .map(({ name }) => name),
              ),
            ),
          { concurrency: 4 },
        );
        yield* self.send({
          _tag: 'Listed',
          computers,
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
