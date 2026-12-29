import { Schema } from 'effect';
import { When } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const ScheduleRecord = EntityESchema.make('Schedule', 'scheduleId', {
  list: Schema.Literal('all'),
  chatId: Schema.String,
  what: Schema.String,
  when: When,
  isOn: Schema.Boolean,
  nextAt: Schema.NullOr(Schema.Finite),
  addedAt: Schema.Finite,
  removedAt: Schema.NullOr(Schema.Finite),
}).build();

export type ScheduleRecord = typeof ScheduleRecord.Type;
