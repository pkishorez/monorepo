import { Clock, Effect, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Cloud } from '../../services/cloud/contract/index.ts';
import {
  computerOf,
  type Device,
  LIST_EVERY,
  offeredOf,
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
        const [connections, catalog] = yield* Effect.all(
          [cloud.List(), cloud.Catalog()],
          { concurrency: 2 },
        );
        yield* self.send({
          _tag: 'Listed',
          computers: connections.map(computerOf),
          catalog: offeredOf(catalog),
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
