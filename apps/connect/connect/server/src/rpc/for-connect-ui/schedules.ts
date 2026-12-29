import { Effect, Stream } from 'effect';
import { SchedulesCalls } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { answered, notReady } from './shared.ts';
import type { RunningServer } from './shared.ts';

export const schedulesHandlers = (server: RunningServer) => {
  const { operations } = server.children.assistant.children.schedules;
  return SchedulesCalls.toLayer({
    'Schedules.Watch': () =>
      Stream.unwrap(Effect.map(operations.schedules(), Stream.fromQueue)).pipe(
        Stream.mapError(notReady),
      ),
    'Schedules.Change': (asked) =>
      answered(Effect.asVoid(operations.change(asked))),
    'Schedules.Remove': (one) =>
      answered(Effect.asVoid(operations.remove(one))),
    'Schedules.Restore': (one) => answered(operations.restore(one)),
  });
};
