import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { clientOf } from '@kestack/connect/plugin';
import { Replica } from '@kestack/std-toolkit/replica';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';
import {
  BotReplica,
  encodeMessage,
  encodeSession,
  failedOf,
  instanceAt,
} from '../../../logic/shared/index.ts';
import { DeliverArgs, RepickArgs } from './shared/index.ts';

const tagOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : null;

const plainly = (error: unknown) => {
  switch (tagOf(error)) {
    case 'ChatBusy':
      return new Error(
        'Claude is still answering. Wait for it, or stop it, then send again.',
      );
    case 'ChatNotFound':
      return new Error(
        'This chat is gone from its Computer, which may have restarted.',
      );
    default:
      return new Error(
        'Couldn’t reach the Computer. Check that it’s online, then try again.',
      );
  }
};

const Deliver = Replica.mutation('Deliver', {
  uses: [BotReplica],
  optimistic: ({ computer, session, id, text }: typeof DeliverArgs.Type) =>
    BotReplica.at(computer).messages.insert({
      id,
      chat: session,
      role: 'user',
      parts: [{ _tag: 'Text', text }],
      state: 'done',
      createdAt: Date.now(),
    }),
  run: ({ computer, session, id, text }) =>
    Effect.gen(function* () {
      const client = yield* clientOf(BotPlugin, instanceAt(computer));
      const sent = yield* client
        .Send({ chat: session, id, text })
        .pipe(Effect.mapError(plainly));
      return [yield* encodeMessage(sent)];
    }).pipe(Effect.scoped),
});

const Repick = Replica.mutation('Repick', {
  uses: [BotReplica],
  optimistic: ({ computer, session, mcps }: typeof RepickArgs.Type) =>
    BotReplica.at(computer).sessions.update(session, (draft) => {
      draft.mcps = [...mcps];
    }),
  run: ({ computer, session, mcps }) =>
    Effect.gen(function* () {
      const client = yield* clientOf(BotPlugin, instanceAt(computer));
      const saved = yield* client
        .SetMcps({ chat: session, mcps })
        .pipe(Effect.mapError(plainly));
      return [yield* encodeSession(saved)];
    }).pipe(Effect.scoped),
});

export const deliver = Command.make('deliver', {
  args: DeliverArgs,
  run: (args) =>
    Effect.map(Effect.exit(Deliver(args)), (exit) => ({
      _tag: 'Delivered' as const,
      args,
      failed: failedOf(exit),
    })),
});

export const repick = Command.make('repick', {
  args: RepickArgs,
  run: (args) =>
    Effect.map(Effect.exit(Repick(args)), (exit) => ({
      _tag: 'Repicked' as const,
      args,
      failed: failedOf(exit),
    })),
});

export const cancel = Command.make('cancel', {
  args: Schema.Struct({ computer: Schema.String, session: Schema.String }),
  run: ({ computer, session }) =>
    Effect.flatMap(clientOf(BotPlugin, instanceAt(computer)), (client) =>
      client.Cancel({ chat: session }),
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
