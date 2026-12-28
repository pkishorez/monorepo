import { Effect, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { networkBack } from '../../shared/index.ts';
import type { ConnectionShape } from './shape.ts';

type Self = SelfOf<typeof ConnectionShape>;

const TO_DIAL_AGAIN = '5 seconds';

export const listen = (self: Self) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    const { apps } = yield* ConnectServer;
    yield* self.send({ _tag: 'Dialled' });
    return yield* Stream.runForEach(apps.watch(props), (seen) =>
      self.send({ _tag: 'Heard', seen }),
    ).pipe(
      Effect.ignoreCause,
      Effect.andThen(self.send({ _tag: 'Lost' })),
      Effect.andThen(
        Effect.raceFirst(Effect.sleep(TO_DIAL_AGAIN), networkBack),
      ),
      Effect.forever,
    );
  });

export const tellToCheck = (self: Self) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    yield* (yield* ConnectServer).cloud.check(props);
  }).pipe(Effect.ignore);
