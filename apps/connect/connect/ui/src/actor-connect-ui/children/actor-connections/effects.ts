import { Effect, Schedule, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { CloudUi } from '../../../services/cloud-ui/contract/index.ts';
import type { ConnectionsShape } from './shape.ts';
import { differences, networkBack } from './shared/index.ts';

type Self = SelfOf<typeof ConnectionsShape>;

const SOON = '2 seconds';
const LATER = Schedule.min([
  Schedule.exponential(SOON),
  Schedule.spaced('30 seconds'),
]);
const WHILE_STARTING = '5 seconds';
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

export const readWhenNetworkIsBack = (self: Self) =>
  networkBack.pipe(
    Effect.andThen(self.send({ _tag: 'CloudOutdated' })),
    Effect.forever,
  );

export const readWhileMissing = (self: Self) =>
  Effect.andThen(whenVisible, self.send({ _tag: 'CloudOutdated' })).pipe(
    Effect.repeat(LATER),
    Effect.delay(SOON),
  );

export const readWhileStarting = (self: Self) =>
  Effect.sleep(WHILE_STARTING).pipe(
    Effect.andThen(whenVisible),
    Effect.andThen(self.send({ _tag: 'CloudOutdated' })),
    Effect.forever,
  );

export const readIfComputerDiffers = (self: Self) =>
  Effect.flatMap(self.get, (now) =>
    differences(now).length === 0
      ? Effect.void
      : self.send({ _tag: 'CloudOutdated' }),
  );

export const readUnlessSettled = (self: Self) =>
  Effect.andThen(
    Effect.sleep(TO_CATCH_UP),
    self.send({ _tag: 'CloudOutdated' }),
  );

export const checkRelease = Command.make('checkRelease', {
  args: Schema.Struct({}),
  run: () =>
    Effect.flatMap(CloudUi, ({ release }) => release.check).pipe(Effect.ignore),
});
