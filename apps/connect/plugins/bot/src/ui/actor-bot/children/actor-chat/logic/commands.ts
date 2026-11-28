import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { clientOf } from '@kestack/connect/plugin';
import type { Entity } from '@kestack/std-toolkit/core';
import { Action } from '@kestack/std-toolkit/replica';
import { BotPlugin } from '../../../../../server/rpc/contract/index.ts';
import {
  Message,
  Session,
} from '../../../../../server/rpc/bot/contract/index.ts';
import { BotReplica } from '../../../logic/shared/index.ts';
import { DeliverArgs, RepickArgs } from './shared/index.ts';

const encodeMessage = Schema.encodeEffect(Message.entity);
const encodeSession = Schema.encodeEffect(Session.entity);

const tagOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : null;

const plainly = (error: unknown) => {
  switch (tagOf(error)) {
    case 'SessionBusy':
      return new Error(
        'Claude is still answering. Wait for it, or stop it, then send again.',
      );
    case 'SessionNotFound':
      return new Error(
        'This chat is gone from its Computer, which may have restarted.',
      );
    default:
      return new Error(
        'Couldn’t reach the Computer. Check that it’s online, then try again.',
      );
  }
};

export const deliver = Action.make('Delivered', {
  args: DeliverArgs,
  run: ({ computer, session, id, text }) =>
    Effect.gen(function* () {
      const bot = yield* BotReplica.get(computer);
      yield* Action.optimistic(() =>
        bot.messages.insert({
          id,
          session,
          role: 'user',
          parts: [{ _tag: 'Text', text }],
          state: 'done',
          createdAt: Date.now(),
        }),
      );
      const client = yield* clientOf(BotPlugin, computer);
      const sent = yield* client
        .Send({ session, id, text })
        .pipe(Effect.mapError(plainly));
      const stored = yield* encodeMessage(sent);
      yield* bot.confirm([stored as Entity<unknown>]);
    }),
});

export const repick = Action.make('Repicked', {
  args: RepickArgs,
  run: ({ computer, session, mcps }) =>
    Effect.gen(function* () {
      const bot = yield* BotReplica.get(computer);
      yield* Action.optimistic(() =>
        bot.sessions.update(session, (draft) => {
          draft.mcps = [...mcps];
        }),
      );
      const client = yield* clientOf(BotPlugin, computer);
      const saved = yield* client
        .SetMcps({ session, mcps })
        .pipe(Effect.mapError(plainly));
      const stored = yield* encodeSession(saved);
      yield* bot.confirm([stored as Entity<unknown>]);
    }),
});

export const cancel = Command.make('cancel', {
  args: Schema.Struct({ computer: Schema.String, session: Schema.String }),
  run: ({ computer, session }) =>
    Effect.flatMap(clientOf(BotPlugin, computer), (client) =>
      client.Cancel({ session }),
    ).pipe(
      Effect.as({ _tag: 'Cancelled' as const }),
      Effect.scoped,
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'CancelFailed' as const,
          reason: plainly(error).message,
        }),
      ),
    ),
});
