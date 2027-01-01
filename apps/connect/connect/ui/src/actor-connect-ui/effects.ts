import { Effect, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { Voice } from '@kestack/plugin-voice';
import { setReduceMotion } from '@kestack/web-platform/ui/foundations';
import { ReduceMotion } from '../replica/index.ts';
import { Address } from '../services/address/contract/index.ts';
import { CloudUi } from '../services/cloud-ui/contract/index.ts';
import { Pointer } from '../services/pointer/contract/index.ts';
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

export const followReduceMotion = () =>
  Stream.runForEach(ReduceMotion.effect.stream, (chosen) =>
    Effect.sync(() => setReduceMotion(chosen)),
  );

export const followMicrophone = (self: Self) =>
  Effect.flatMap(Voice, ({ support }) =>
    Stream.runForEach(support, ({ _tag }) =>
      self.send({ _tag: 'MicrophoneTold', isThere: _tag === 'Available' }),
    ),
  );

export const followPointer = (self: Self) =>
  Effect.flatMap(Pointer, ({ isTouch }) =>
    Stream.runForEach(isTouch, (now) =>
      self.send({ _tag: 'PointerTold', isTouch: now }),
    ),
  );

export const sayReady = () => Effect.flatMap(CloudUi, ({ ready }) => ready);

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
