import { Cause, Clock, Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Ids } from '../../services/ids/contract/index.ts';
import type { SessionStored } from '../../../tables.ts';
import {
  botOf,
  type BotShape,
  dueSlot,
  nextSlot,
  putSession,
  readAll,
  resumed,
  scheduledRun,
  startScheduled,
  timerOf,
} from './shared/index.ts';

const pending = (
  rows: Effect.Success<typeof readAll>,
  session: SessionStored,
) =>
  session.next !== null ||
  rows.approvals.some(
    (approval) =>
      approval.session === session.id &&
      ['approved', 'called', 'declined'].includes(approval.state),
  );

const asking = (rows: Effect.Success<typeof readAll>, session: SessionStored) =>
  rows.approvals.some(
    ({ session: of, state }) => of === session.id && state === 'waiting',
  );

const recovered = Effect.gen(function* () {
  const rows = yield* readAll;
  const now = yield* Clock.currentTimeMillis;
  const sessions: Array<SessionStored> = [];
  for (const session of rows.sessions) {
    if (session.state !== 'running') {
      const [now] = resumed({ ...rows, sessions: [session] }, session.id);
      sessions.push(now ?? session);
      continue;
    }
    if (pending(rows, session)) {
      sessions.push(session);
      continue;
    }
    if (asking(rows, session)) {
      const waits: SessionStored = { ...session, state: 'waiting' };
      yield* putSession(waits);
      sessions.push(waits);
      continue;
    }
    const stopped: SessionStored = {
      ...session,
      state: 'stopped',
      error: 'Bot stopped while this was running. Send a message to carry on.',
      updatedAt: now,
    };
    yield* putSession(stopped);
    sessions.push(stopped);
  }
  return { ...rows, sessions };
});

const SLEEP_MAX = 60 * 1000;

const fire = (
  bot: NonNullable<ReturnType<typeof botOf>>,
  slot: number,
  now: number,
) =>
  Effect.gen(function* () {
    const session: SessionStored = {
      id: yield* (yield* Ids).next('session'),
      bot: bot.id,
      title: 'Scheduled run',
      state: 'running',
      startedBy: 'schedule',
      turn: 1,
      native: null,
      next: scheduledRun(slot),
      error: null,
      last: 'Starting…',
      entries: 0,
      createdAt: now,
      updatedAt: now,
    };
    yield* startScheduled(session, bot.id, slot);
    return session;
  });

export const openingWorkers: WorkersOf<typeof BotShape, 'Opening'> = {
  open: {
    run: (self) =>
      Effect.gen(function* () {
        const exit = yield* Effect.exit(recovered);
        if (exit._tag === 'Success')
          return yield* self.send({ _tag: 'Opened', ...exit.value });
        yield* self.send({
          _tag: 'OpenFailed',
          why: `Its table cannot be read: ${Cause.pretty(exit.cause).split('\n')[0]}`,
        });
      }),
  },
};

export const openWorkers: WorkersOf<typeof BotShape, 'Open'> = {
  schedule: {
    each: ({ model }) =>
      model.bots.flatMap((bot) =>
        bot.schedule === null
          ? []
          : [JSON.stringify([bot.id, bot.ranFor, bot.schedule])],
      ),
    run: (self, key) =>
      Effect.gen(function* () {
        while (true) {
          const { model } = yield* self.get;
          const bot = botOf(model, timerOf(key));
          if (bot === null || bot.schedule === null) return;
          const now = yield* Clock.currentTimeMillis;
          const due = dueSlot(bot.schedule, bot.ranFor, now);
          if (due !== null) {
            const session = yield* fire(bot, due, now);
            yield* self.send({ _tag: 'SessionSaved', session });
            return yield* self.send({
              _tag: 'BotRan',
              id: bot.id,
              ranFor: due,
            });
          }
          const next = nextSlot(bot.schedule, Math.max(now, bot.ranFor));
          yield* Effect.sleep(
            next === null ? SLEEP_MAX : Math.min(SLEEP_MAX, next - now),
          );
        }
      }),
  },
};
