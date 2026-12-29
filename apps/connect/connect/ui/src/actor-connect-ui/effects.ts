import { Effect, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { MOMENT_PATTERNS, moments } from '@kestack/plugin-haptics';
import { hapticsOn } from '../replica/index.ts';
import { Address } from '../services/address/contract/index.ts';
import { CloudUi } from '../services/cloud-ui/contract/index.ts';
import { Haptics } from '../services/haptics/contract/index.ts';
import type { ConnectUiShape } from './shape.ts';

type Self = SelfOf<typeof ConnectUiShape>;

const BEFORE_ANOTHER_TRY = '5 seconds';

export const open = (self: Self) =>
  Effect.gen(function* () {
    const { accounts, release } = yield* CloudUi;
    const { serverSha256 } = yield* release.get;
    const who = yield* Stream.runHead(accounts.watch).pipe(
      Effect.flatMap(Effect.fromOption),
    );
    yield* self.send({
      _tag: 'Opened',
      address: yield* (yield* Address).now,
      who,
      connectServer: serverSha256,
    });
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
    Stream.runForEach(accounts.watch, (who) =>
      self.send({ _tag: 'AccountsTold', who }),
    ),
  ).pipe(
    Effect.ignoreCause({ log: true }),
    Effect.andThen(Effect.sleep(BEFORE_ANOTHER_TRY)),
    Effect.forever,
  );

export const feel = () =>
  Effect.flatMap(Haptics, ({ play }) =>
    Stream.runForEach(moments, (moment) =>
      Effect.when(play(MOMENT_PATTERNS[moment]), hapticsOn).pipe(
        Effect.ignore,
        Effect.forkChild,
      ),
    ),
  );
