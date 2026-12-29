import type { ScheduleSeen } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { Schedule, SchedulesShape } from '../shape.ts';
import { nextAfter } from './next-after.ts';

type Self = Pick<InstanceOf<typeof SchedulesShape>, 'model' | 'props'>;

type Change = Partial<Pick<Schedule, 'what' | 'when' | 'isOn'>>;

export const put = (
  schedules: ReadonlyArray<Schedule>,
  schedule: Schedule,
): ReadonlyArray<Schedule> =>
  schedules.some(({ scheduleId }) => scheduleId === schedule.scheduleId)
    ? schedules.map((one) =>
        one.scheduleId === schedule.scheduleId ? schedule : one,
      )
    : [...schedules, schedule];

export const changed = (
  schedule: Schedule,
  change: Change,
  at: number,
): Schedule => {
  const now = { ...schedule, ...change };
  if (change.when === undefined && change.isOn === undefined) return now;
  return { ...now, nextAt: now.isOn ? nextAfter(now.when, at) : null };
};

export const goesOn = ({
  removedAt,
  isOn,
  nextAt,
}: Pick<Schedule, 'removedAt' | 'isOn' | 'nextAt'>) =>
  removedAt === null && (nextAt !== null || !isOn);

export const liveSchedules = (
  schedules: ReadonlyArray<Schedule>,
  chats: Self['props']['chats'],
) =>
  schedules.filter((schedule) => {
    const chat = chats?.find(({ chatId }) => chatId === schedule.chatId);
    return (
      schedule.removedAt === null &&
      chat !== undefined &&
      (!chat.isRemoved || goesOn(schedule))
    );
  });

export const sameSchedule = (
  schedules: ReadonlyArray<Schedule>,
  { chatId, what, when, nextAt }: Schedule,
) =>
  schedules.find(
    (one) =>
      one.removedAt === null &&
      one.nextAt === nextAt &&
      one.chatId === chatId &&
      one.what === what &&
      JSON.stringify(one.when) === JSON.stringify(when),
  );

export const inThisZone = (schedule: Schedule, now: number): Schedule =>
  schedule.nextAt === null || schedule.nextAt <= now
    ? schedule
    : { ...schedule, nextAt: nextAfter(schedule.when, now) ?? schedule.nextAt };

export const seenSchedule = ({
  scheduleId,
  chatId,
  what,
  when,
  isOn,
  nextAt,
}: Schedule): ScheduleSeen => ({
  scheduleId,
  chatId,
  what,
  when,
  state: isOn ? (nextAt === null ? 'Done' : 'On') : 'Paused',
});

const keptSchedules = ({ schedules, keeping }: Self['model']) =>
  schedules.flatMap((schedule) => {
    const kept = keeping[schedule.scheduleId];
    return (kept === undefined ? schedule : kept.before) ?? [];
  });

export const seenSchedules = ({ model, props }: Self) =>
  liveSchedules(keptSchedules(model), props.chats)
    .toSorted((one, other) => other.addedAt - one.addedAt)
    .map(seenSchedule);

export const runId = ({ scheduleId, nextAt }: Schedule) =>
  `${scheduleId}@${nextAt}`;

export const isRunFor = (scheduleId: string, run: string) =>
  run.startsWith(`${scheduleId}@`);

export const chatWith = ({ chats }: Self['props'], run: string) =>
  chats?.find(({ prompts, begun }) => prompts.includes(run) || begun === run);

export const waitingSchedules = ({ model, props }: Self) =>
  liveSchedules(model.schedules, props.chats).filter(
    ({ scheduleId, nextAt }) =>
      nextAt !== null && model.keeping[scheduleId] === undefined,
  );
