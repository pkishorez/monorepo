import { Cause, Clock, Effect, Schedule } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import {
  Chats,
  type KeptChat,
} from '../../../../../../../services/chats/contract/index.js';
import type { ChatShape } from '../shared/index.js';
import { whyOf } from './reach.js';

type RecoveringSelf = SelfOf<typeof ChatShape, 'Recovering'>;

const AGAIN = Schedule.min([
  Schedule.exponential('200 millis'),
  Schedule.spaced('10 seconds'),
]);

export const recover = (self: RecoveringSelf) =>
  Effect.gen(function* () {
    const chats = yield* Chats;
    const { model } = yield* self.get;
    const { plugin, chat, fresh } = model;
    const at = yield* Clock.currentTimeMillis;
    const found = yield* chats.chat(plugin, chat);
    if (found === null && fresh === null)
      return yield* self.send({ _tag: 'Missing' });
    const row: KeptChat = found ?? {
      id: chat,
      plugin,
      computer: fresh!.computer,
      target: fresh!.target,
      model: fresh!.model,
      session: null,
      title: null,
      status: 'done',
      startedAt: fresh!.at,
      updatedAt: fresh!.at,
      tokens: { input: 0, output: 0 },
      next: null,
      unseen: false,
      events: 0,
      skill: fresh!.skill,
    };
    if (found === null) yield* chats.create(row);
    const approvals =
      found === null ? [] : yield* chats.approvals(plugin, chat);
    yield* self.send({
      _tag: 'Recovered',
      kept: {
        computer: row.computer,
        target: row.target,
        model: row.model,
        session: row.session,
        title: row.title,
        startedAt: row.startedAt,
        updatedAt: row.updatedAt,
        tokens: row.tokens,
        skill: row.skill,
        unseen: row.unseen,
      },
      status: row.status,
      next: row.next,
      events: row.events,
      approvals: approvals.map((each) => {
        const { chat: _, ...approval } = each;
        return { ...approval, by: null };
      }),
      fresh: found === null || (fresh !== null && row.events === 0),
      at,
    });
  }).pipe(
    Effect.catchCause((cause) =>
      Cause.hasInterruptsOnly(cause)
        ? Effect.interrupt
        : Effect.fail(whyOf(cause)),
    ),
    Effect.tapError((why) =>
      Effect.logWarning(`A Chat could not be read: ${why}; trying again`),
    ),
    Effect.retry(AGAIN),
    Effect.orDie,
  );
