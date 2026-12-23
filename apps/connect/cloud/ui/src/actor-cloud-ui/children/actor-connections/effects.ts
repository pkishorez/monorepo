import { Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import type { ConnectionsShape } from './shape.ts';

type Self = SelfOf<typeof ConnectionsShape>;

const BETWEEN_READS = '30 seconds';
const TO_CATCH_UP = '5 seconds';

const whenVisible = Effect.callback<void>((resume) => {
  if (document.visibilityState === 'visible') return resume(Effect.void);
  const look = () => {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', look);
    resume(Effect.void);
  };
  document.addEventListener('visibilitychange', look);
  return Effect.sync(() =>
    document.removeEventListener('visibilitychange', look),
  );
});

const networkBack = Effect.callback<void>((resume) => {
  const back = () => resume(Effect.void);
  addEventListener('online', back, { once: true });
  return Effect.sync(() => removeEventListener('online', back));
});

export const readWhenNetworkIsBack = (self: Self) =>
  networkBack.pipe(
    Effect.andThen(self.send({ _tag: 'CloudOutdated' })),
    Effect.forever,
  );

export const readWhileMissing = (self: Self) =>
  Effect.sleep(BETWEEN_READS).pipe(
    Effect.andThen(whenVisible),
    Effect.andThen(self.send({ _tag: 'CloudOutdated' })),
    Effect.forever,
  );

export const readUnlessSettled = (self: Self) =>
  Effect.andThen(
    Effect.sleep(TO_CATCH_UP),
    self.send({ _tag: 'CloudOutdated' }),
  );
