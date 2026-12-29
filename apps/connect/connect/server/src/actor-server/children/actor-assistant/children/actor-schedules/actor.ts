import type { InstanceOf } from '@kestack/kabuki/types';
import {
  keepRow,
  refusedFor,
  settled,
  toKeep,
} from '../../../../shared/index.ts';
import { keep, operations, recover, waitForRun } from './effects.ts';
import { SchedulesShape } from './shape.ts';
import type { Schedule } from './shape.ts';
import {
  changed,
  nextAfter,
  put,
  runId,
  sameSchedule,
  waitingSchedules,
} from './shared/index.ts';

type Model = InstanceOf<typeof SchedulesShape>['model'];

const find = ({ schedules }: Model, id: string) =>
  schedules.find(({ scheduleId }) => scheduleId === id);

const asked = (
  model: Model,
  scheduleId: string,
  change: (schedule: Schedule) => Schedule,
) => {
  const before = find(model, scheduleId);
  if (before === undefined) return {};
  return {
    model: {
      ...keepRow(model, scheduleId, before),
      schedules: put(model.schedules, change(before)),
    },
  };
};

const handedOver = (
  model: Model,
  before: Schedule,
  chatId: string,
  at: number,
) => {
  const { scheduleId } = before;
  const moved = (one: Schedule) => ({
    ...one,
    chatId,
    nextAt: nextAfter(before.when, at),
  });
  return {
    ...keepRow(
      { ...model, keeping: settled(model, scheduleId) },
      scheduleId,
      moved(model.keeping[scheduleId]?.before ?? before),
    ),
    schedules: put(model.schedules, moved(before)),
  };
};

const dropped = (model: Model, scheduleId: string) => {
  const schedule = find(model, scheduleId);
  return schedule === undefined
    ? {}
    : {
        emit: {
          _tag: 'RunsDropped',
          chatId: schedule.chatId,
          scheduleId,
        } as const,
      };
};

export const Schedules = SchedulesShape.build({
  init: () => ({
    model: { schedules: [], keeping: {}, refused: {}, turn: 0 },
    state: { _tag: 'Recovering' },
  }),
  operations,
  states: {
    Recovering: {
      on: {
        Recovered: ({ schedules }) => ({
          model: { schedules },
          state: { _tag: 'Ready' },
        }),
      },
      workers: { recover: { run: recover } },
    },
    Ready: {
      on: {
        AddAsked: ({ schedule }, { model }) =>
          sameSchedule(model.schedules, schedule) === undefined
            ? {
                model: {
                  ...keepRow<Schedule>(model, schedule.scheduleId, null),
                  schedules: put(model.schedules, schedule),
                },
              }
            : {},
        ChangeAsked: ({ scheduleId, change, at }, { model }) => ({
          ...asked(model, scheduleId, (before) => changed(before, change, at)),
          ...(change.isOn === false ? dropped(model, scheduleId) : {}),
        }),
        RemoveAsked: ({ scheduleId, at }, { model }) => ({
          ...asked(model, scheduleId, (before) => ({
            ...before,
            removedAt: at,
          })),
          ...dropped(model, scheduleId),
        }),
        RestoreAsked: ({ scheduleId }, { model }) =>
          asked(model, scheduleId, (before) => ({
            ...before,
            removedAt: null,
          })),
        CameDue: ({ scheduleId, due, at }, { model }) => {
          const schedule = find(model, scheduleId);
          return schedule?.nextAt !== due
            ? {}
            : {
                emit: {
                  _tag: 'RunDue',
                  chatId: schedule.chatId,
                  runId: runId(schedule),
                  what: schedule.what,
                  due,
                  at,
                },
              };
        },
        HandedOver: ({ scheduleId, chatId, due, at }, { model }) => {
          const schedule = find(model, scheduleId);
          return schedule?.nextAt === due
            ? { model: handedOver(model, schedule, chatId, at) }
            : {};
        },
        Kept: ({ scheduleId, turn }, { model }) =>
          model.keeping[scheduleId]?.turn === turn
            ? { model: { keeping: settled(model, scheduleId) } }
            : {},
        NotKept: ({ scheduleId, turn, why }, { model }) => {
          const keeping = model.keeping[scheduleId];
          if (keeping?.turn !== turn) return {};
          return {
            model: {
              keeping: settled(model, scheduleId),
              refused: refusedFor(model, scheduleId, why),
              schedules:
                keeping.before === null
                  ? model.schedules.filter(
                      (one) => one.scheduleId !== scheduleId,
                    )
                  : put(model.schedules, keeping.before),
            },
          };
        },
      },
      workers: {
        keep: { each: ({ model }) => toKeep(model), run: keep },
        waitForRun: {
          each: (self) => waitingSchedules(self).map(runId),
          run: waitForRun,
        },
      },
    },
  },
});
