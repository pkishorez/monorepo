import { Effect } from 'effect';
import { connectServerTable } from '../../../db/index.ts';
import type { ScheduleRecord } from '../contract/index.ts';
import { EVERY_ROW } from './every-row.ts';
import { SURE } from './sure.ts';

const { schedules } = connectServerTable.entities;

const LIST = 'all';

export const readSchedules = Effect.map(
  schedules.query('primary', { pk: { list: LIST }, '>=': null }, EVERY_ROW),
  ({ items }) => items.map(({ value }) => value),
);

export const keepSchedule = (schedule: ScheduleRecord) =>
  Effect.gen(function* () {
    const key = { list: LIST, scheduleId: schedule.scheduleId } as const;
    const known = yield* schedules.get(key);
    yield* known === null
      ? schedules.insert(schedule)
      : schedules.getAndUpdate(key, schedule);
  });

export const forgetSchedule = (scheduleId: string) =>
  schedules.danger.hardDelete({ list: LIST, scheduleId }, SURE);
