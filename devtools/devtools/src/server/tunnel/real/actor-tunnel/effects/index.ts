import { randomBytes } from 'node:crypto';
import { Cause, Duration, Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { openCloudflared } from './cloudflared.js';
import { openGate } from './gate.js';
import type { TunnelShape } from '../shape.js';

type Self = SelfOf<typeof TunnelShape>;

const LONGEST_UNUSED = Duration.hours(2);

const untilUnused = (unusedFor: Effect.Effect<number>) =>
  Effect.gen(function* () {
    while ((yield* unusedFor) < Duration.toMillis(LONGEST_UNUSED))
      yield* Effect.sleep('1 minute');
    return null;
  });

export const hold = (self: Self) =>
  Effect.gen(function* () {
    const { devtools } = (yield* self.get).model;
    const key = randomBytes(24).toString('base64url');
    const { local, unusedFor } = yield* openGate({ devtools, key });
    const { address, ended } = yield* openCloudflared(local);
    yield* self.send({ _tag: 'Opened', tunnel: { address, key } });
    return yield* Effect.raceFirst(ended, untilUnused(unusedFor));
  }).pipe(
    Effect.scoped,
    Effect.catch(({ message }) => Effect.succeed(message)),
    Effect.catchDefect((defect) =>
      Effect.succeed(Cause.pretty(Cause.die(defect))),
    ),
    Effect.flatMap((problem) => self.send({ _tag: 'Ended', problem })),
  );

export const open = (self: Self) =>
  Effect.gen(function* () {
    yield* self.send({ _tag: 'OpenAsked' });
    const { model, state } = yield* self.until(
      (now) => now.state._tag !== 'Opening',
    );
    return state._tag === 'Open'
      ? { _tag: 'Open' as const, tunnel: state.tunnel }
      : {
          _tag: 'Closed' as const,
          problem: model.problem ?? 'It was closed while it opened.',
        };
  });
