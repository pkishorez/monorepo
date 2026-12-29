import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';
import { When } from './when.ts';

export const ScheduleSeen = Schema.Struct({
  scheduleId: Schema.String,
  chatId: Schema.String,
  what: Schema.String,
  when: When,
  state: Schema.Literals(['On', 'Paused', 'Done']),
});

export const ScheduleChange = Schema.Struct({
  when: Schema.optionalKey(When),
  isOn: Schema.optionalKey(Schema.Boolean),
});

export const ScheduledAnswer = Schema.Struct({
  scheduleId: Schema.String,
  what: Schema.String,
  when: Schema.String,
});

const OneSchedule = { scheduleId: Schema.String };

export const SchedulesCalls = RpcGroup.make(
  Rpc.make('Watch', {
    success: Schema.Array(ScheduleSeen),
    error: Refused,
    stream: true,
  }),
  Rpc.make('Change', {
    payload: { ...OneSchedule, change: ScheduleChange },
    error: Refused,
  }),
  Rpc.make('Remove', { payload: OneSchedule, error: Refused }),
  Rpc.make('Restore', { payload: OneSchedule, error: Refused }),
).prefix('Schedules.');

export type ScheduleSeen = typeof ScheduleSeen.Type;
export type ScheduleChange = typeof ScheduleChange.Type;
