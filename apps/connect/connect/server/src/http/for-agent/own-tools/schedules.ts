import { Clock, Effect, Layer, Schema } from 'effect';
import { McpServer, Tool, Toolkit } from 'effect/ai';
import { HttpServerRequest } from 'effect/http';
import {
  momentLine,
  ScheduledAnswer,
  ScheduleSeen,
  When,
  whenLine,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { Weekday } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { LiveInstance } from '@kestack/kabuki/types';
import { timeAhead } from '../../../actor-server/index.ts';
import type { Server } from '../../../actor-server/index.ts';
import { askingChat } from '../asking-chat.ts';
import { NO } from '../no.ts';
import { NotDone, notDone, orNotDone } from './not-done.ts';

const [Once, Weekly] = When.members;

const LONGEST = 1000;

const What = Schema.String.check(
  Schema.isPattern(/\S/),
  Schema.isMaxLength(LONGEST),
).annotate({
  description:
    'What to do each time, as the User would ask it. It starts with nothing of this chat but these words, so name every App, person and thing it needs.',
});

const Day = Schema.optionalKey(
  Once.fields.day.annotate({
    description: 'For once: the day, such as 2026-01-05. Leave out for days.',
  }),
);

const Days = Schema.optionalKey(
  Weekly.fields.days.annotate({
    description:
      'For every week: its days, all seven for every day. Leave out for day.',
  }),
);

const Time = Once.fields.time.annotate({
  description: 'The time on this computer, such as 09:00 or 17:30.',
});

const OneSchedule = {
  scheduleId: Schema.String.annotate({
    description: 'Its scheduleId, as `schedules` lists it.',
  }),
};

const SchedulesAnswer = Schema.Struct({
  now: Schema.String,
  schedules: Schema.Array(
    Schema.Struct({
      ...ScheduledAnswer.fields,
      state: ScheduleSeen.fields.state,
    }),
  ),
});

const ScheduleTools = Toolkit.make(
  Tool.make('schedule', {
    description:
      'Do something later by itself, once or every week. The User is shown it and says yes first, so do not ask them yourself. Its answer lands in this chat.',
    parameters: Schema.Struct({ what: What, day: Day, days: Days, time: Time }),
    success: ScheduledAnswer,
    failure: NotDone,
    dependencies: [HttpServerRequest.HttpServerRequest],
  }).annotate(Tool.Destructive, false),
  Tool.make('schedules', {
    description:
      'Everything scheduled on this computer, from any chat, and the time now.',
    success: SchedulesAnswer,
    failure: NotDone,
  }).annotate(Tool.Readonly, true),
  Tool.make('reschedule', {
    description:
      'Change something scheduled: what it does, when, or whether it is on. Give only what changes. To pause it, say isOn false.',
    parameters: Schema.Struct({
      ...OneSchedule,
      what: Schema.optionalKey(What),
      day: Day,
      days: Days,
      time: Schema.optionalKey(Time),
      isOn: Schema.optionalKey(Schema.Boolean),
    }),
    success: ScheduledAnswer,
    failure: NotDone,
  }).annotate(Tool.Destructive, false),
  Tool.make('unschedule', {
    description: 'Never do something scheduled again.',
    parameters: Schema.Struct(OneSchedule),
    success: ScheduledAnswer,
    failure: NotDone,
  }).annotate(Tool.Destructive, false),
);

const EITHER = 'Say either day, for once, or days, for every week.';

const whenFor = (
  asked: {
    readonly day?: string;
    readonly days?: ReadonlyArray<Weekday>;
    readonly time: string;
  },
  before?: When,
): Effect.Effect<When, NotDone> => {
  const { day, days, time } = asked;
  if (day !== undefined && days === undefined)
    return Effect.succeed({ _tag: 'Once', day, time });
  if (days !== undefined && day === undefined)
    return Effect.succeed({ _tag: 'Weekly', days, time });
  return day === undefined && before !== undefined
    ? Effect.succeed({ ...before, time })
    : Effect.fail(notDone(EITHER));
};

const answerFor = ({ scheduleId, what, when }: ScheduleSeen) => ({
  scheduleId,
  what,
  when: whenLine(when),
});

export const scheduleTools = (server: LiveInstance<typeof Server>) => {
  const { assistant } = server.children;
  const { schedules } = assistant.children;
  return McpServer.toolkit(ScheduleTools).pipe(
    Layer.provide(
      ScheduleTools.toLayer({
        schedule: ({ what, ...asked }) =>
          Effect.gen(function* () {
            const chatId = yield* askingChat;
            const when = yield* whenFor(asked);
            const first = momentLine(new Date(yield* timeAhead(when)));
            const ask = yield* assistant.operations.ask({
              chatId,
              ask: {
                _tag: 'Schedule',
                askId: JSON.stringify([what, when]),
                what,
                when,
                first,
              },
            });
            if (ask?._tag !== 'Schedule') return yield* notDone(NO);
            return answerFor(
              yield* schedules.operations.add({ chatId, what, when: ask.when }),
            );
          }).pipe(orNotDone),
        schedules: () =>
          Effect.gen(function* () {
            const all = yield* schedules.operations.list();
            const now = new Date(yield* Clock.currentTimeMillis);
            return {
              now: `${momentLine(now)}, ${now.getFullYear()}`,
              schedules: all.map((one) => ({
                ...answerFor(one),
                state: one.state,
              })),
            };
          }).pipe(orNotDone),
        reschedule: ({ scheduleId, what, isOn, ...asked }) =>
          Effect.gen(function* () {
            const all = yield* schedules.operations.list();
            const before = all.find((one) => one.scheduleId === scheduleId);
            const isMoved = Object.keys(asked).length > 0;
            const after = yield* schedules.operations.change({
              scheduleId,
              change: {
                ...(what === undefined ? {} : { what }),
                ...(isOn === undefined ? {} : { isOn }),
                ...(isMoved && before !== undefined
                  ? {
                      when: yield* whenFor(
                        { time: before.when.time, ...asked },
                        before.when,
                      ),
                    }
                  : {}),
              },
            });
            return answerFor(after);
          }).pipe(orNotDone),
        unschedule: (one) =>
          Effect.gen(function* () {
            const removed = yield* schedules.operations.remove(one);
            return removed === null
              ? yield* notDone('This is not scheduled any more.')
              : answerFor(removed);
          }).pipe(orNotDone),
      }),
    ),
  );
};
