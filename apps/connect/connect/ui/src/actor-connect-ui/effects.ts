import { Effect, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { CloudUi } from '../services/cloud-ui/contract/index.ts';
import type { ConnectUiShape } from './shape.ts';

type Self = SelfOf<typeof ConnectUiShape>;

const BEFORE_ANOTHER_TRY = '5 seconds';

export const open = (self: Self) =>
  Effect.gen(function* () {
    const { accounts, connectServer } = yield* CloudUi;
    const server = yield* connectServer;
    const who = yield* Stream.runHead(accounts).pipe(
      Effect.flatMap(Effect.fromOption),
    );
    yield* self.send({ _tag: 'Opened', who, connectServer: server });
  }).pipe(
    Effect.catch(({ message }) =>
      self.send({ _tag: 'OpenFailed', why: message }),
    ),
    Effect.catchDefect((defect) =>
      self.send({ _tag: 'OpenFailed', why: String(defect) }),
    ),
  );

export const watchAccounts = (self: Self) =>
  Effect.flatMap(CloudUi, ({ accounts }) =>
    Stream.runForEach(accounts, (who) =>
      self.send({ _tag: 'AccountsTold', who }),
    ),
  ).pipe(
    Effect.ignoreCause({ log: true }),
    Effect.andThen(Effect.sleep(BEFORE_ANOTHER_TRY)),
    Effect.forever,
  );
