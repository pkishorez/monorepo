import { Clock, Duration, Effect, Schedule, Stream } from 'effect';
import type { When } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AssistantData } from '../../../../../services/assistant-data/contract/index.ts';
import { keepKey } from '../../../../shared/index.ts';
import type { SchedulesShape } from './shape.ts';
import {
  changed,
  chatWith,
  inThisZone,
  isRunFor,
  liveSchedules,
  nextAfter,
  PASSED,
  runId,
  sameSchedule,
  seenSchedule,
  seenSchedules,
  waitingSchedules,
} from './shared/index.ts';

type Self = SelfOf<typeof SchedulesShape>;

const AGAIN_LATER = Schedule.spaced('5 seconds');

const LOOKS_EVERY = 30_000;

const GONE = 'This is not scheduled any more.';

const refuse = (why: string) => Effect.fail({ _tag: 'Refused', why } as const);

export const timeAhead = (when: When) =>
  Effect.gen(function* () {
    const at = nextAfter(when, yield* Clock.currentTimeMillis);
    return at ?? (yield* refuse(PASSED));
  });

export const recover = (self: Self) =>
  Effect.gen(function* () {
    const { chats } = (yield* self.until(({ props }) => props.chats !== null))
      .props;
    const data = yield* AssistantData;
    const stored = yield* data.schedules.pipe(
      Effect.tapError(({ message }) => Effect.logWarning(message)),
      Effect.retry({ schedule: AGAIN_LATER }),
      Effect.orDie,
    );
    const schedules = liveSchedules(stored, chats);
    yield* Effect.forEach(
      stored.filter((one) => !schedules.includes(one)),
      ({ scheduleId }) =>
        Effect.catch(data.forgetSchedule(scheduleId), ({ message }) =>
          Effect.logWarning(message),
        ),
    );
    const now = yield* Clock.currentTimeMillis;
    yield* self.send({
      _tag: 'Recovered',
      schedules: schedules.map((one) => inThisZone(one, now)),
    });
  });

export const keep = (self: Self, key: string) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const schedule = model.schedules.find(({ scheduleId }) => {
      const keeping = model.keeping[scheduleId];
      return keeping !== undefined && keepKey(scheduleId, keeping) === key;
    });
    if (schedule === undefined) return;
    const { scheduleId } = schedule;
    const turn = model.keeping[scheduleId]?.turn ?? 0;
    const hasHappened =
      JSON.stringify(model.keeping[scheduleId]?.before) ===
      JSON.stringify(schedule);
    yield* (yield* AssistantData).keepSchedule(schedule).pipe(
      Effect.retry({ schedule: AGAIN_LATER, while: () => hasHappened }),
      Effect.andThen(self.send({ _tag: 'Kept', scheduleId, turn })),
      Effect.catchTag('NotKept', ({ message }) =>
        self.send({ _tag: 'NotKept', scheduleId, turn, why: message }),
      ),
      Effect.catchCause((cause) =>
        self.send({ _tag: 'NotKept', scheduleId, turn, why: String(cause) }),
      ),
    );
  });

const untilTime = (at: number) =>
  Effect.gen(function* () {
    while (true) {
      const left = at - (yield* Clock.currentTimeMillis);
      if (left <= 0) return;
      yield* Effect.sleep(Duration.millis(Math.min(left, LOOKS_EVERY)));
    }
  });

export const waitForRun = (self: Self, run: string) =>
  Effect.gen(function* () {
    const before = yield* self.get;
    const schedule = waitingSchedules(before).find((one) => runId(one) === run);
    if (schedule === undefined || schedule.nextAt === null) return;
    const { scheduleId, chatId, nextAt: due } = schedule;
    yield* untilTime(due);
    yield* self.until(
      ({ props }) =>
        !props.chats?.some(
          ({ isRemoved, prompts }) =>
            !isRemoved &&
            prompts.some((one) => one !== run && isRunFor(scheduleId, one)),
        ),
    );
    const handOver = Effect.gen(function* () {
      const at = yield* Clock.currentTimeMillis;
      yield* self.send({ _tag: 'CameDue', scheduleId, due, at });
      const { props } = yield* self
        .until(({ props }) => chatWith(props, run) !== undefined)
        .pipe(Effect.timeout(Duration.millis(LOOKS_EVERY)));
      return { chatId: chatWith(props, run)?.chatId ?? chatId, at };
    });
    const handed = yield* Effect.retry(handOver, { while: () => true });
    yield* self.send({ _tag: 'HandedOver', scheduleId, due, ...handed });
  }).pipe(Effect.ignoreCause({ log: true }));

const ready = (self: Self) => self.until(({ state }) => state._tag === 'Ready');

const scheduleAt = (self: Self, scheduleId: string) =>
  Effect.gen(function* () {
    const { model, props } = yield* ready(self);
    return (
      liveSchedules(model.schedules, props.chats).find(
        (one) => one.scheduleId === scheduleId,
      ) ?? (yield* refuse(GONE))
    );
  });

const onceKept = (self: Self, scheduleId: string) =>
  Effect.gen(function* () {
    const { model } = yield* self.until(
      ({ model }) => model.keeping[scheduleId] === undefined,
    );
    const why = model.refused[scheduleId];
    if (why !== undefined) return yield* refuse(why);
  });

export const operations = {
  schedules: (self) =>
    Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
      Stream.filter(({ state }) => state._tag === 'Ready'),
      Stream.map(seenSchedules),
      Stream.changesWith(
        (before, after) => JSON.stringify(before) === JSON.stringify(after),
      ),
      Stream.toQueue({ capacity: 'unbounded' }),
    ),
  list: (self) => Effect.map(ready(self), seenSchedules),
  add: (self, { chatId, what, when }) =>
    Effect.gen(function* () {
      yield* ready(self);
      const at = yield* Clock.currentTimeMillis;
      const nextAt = nextAfter(when, at);
      if (nextAt === null) return yield* refuse(PASSED);
      const schedule = {
        scheduleId: crypto.randomUUID(),
        list: 'all',
        chatId,
        what,
        when,
        isOn: true,
        nextAt,
        addedAt: at,
        removedAt: null,
      } as const;
      yield* self.send({ _tag: 'AddAsked', schedule });
      const { model } = yield* self.get;
      const added = sameSchedule(model.schedules, schedule) ?? schedule;
      yield* onceKept(self, added.scheduleId);
      return seenSchedule(added);
    }),
  change: (self, { scheduleId, change }) =>
    Effect.gen(function* () {
      const before = yield* scheduleAt(self, scheduleId);
      const at = yield* Clock.currentTimeMillis;
      const after = changed(before, change, at);
      if (after.isOn && nextAfter(after.when, at) === null)
        return yield* refuse(PASSED);
      yield* self.send({ _tag: 'ChangeAsked', scheduleId, change, at });
      yield* onceKept(self, scheduleId);
      return seenSchedule(after);
    }),
  remove: (self, { scheduleId }) =>
    Effect.gen(function* () {
      const { model, props } = yield* ready(self);
      const schedule = liveSchedules(model.schedules, props.chats).find(
        (one) => one.scheduleId === scheduleId,
      );
      if (schedule === undefined) return null;
      yield* self.send({
        _tag: 'RemoveAsked',
        scheduleId,
        at: yield* Clock.currentTimeMillis,
      });
      yield* onceKept(self, scheduleId);
      return seenSchedule(schedule);
    }),
  restore: (self, { scheduleId }) =>
    Effect.gen(function* () {
      const { model } = yield* ready(self);
      if (!model.schedules.some((one) => one.scheduleId === scheduleId))
        return yield* refuse(GONE);
      yield* self.send({ _tag: 'RestoreAsked', scheduleId });
      yield* onceKept(self, scheduleId);
    }),
} satisfies OperationsOf<typeof SchedulesShape>;
