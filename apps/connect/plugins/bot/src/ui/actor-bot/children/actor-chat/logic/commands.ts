import { Effect } from 'effect';
import { Command } from '@kestack/kabuki';
import { clientOf } from '@kestack/connect/plugin';
import { nextUlid } from '@kestack/std-toolkit/core';
import { Replica } from '@kestack/std-toolkit/replica';
import { BotPlugin, Chat } from '@kestack/connect-plugin-bot/api';
import {
  BotReplica,
  encodeChat,
  encodeMessage,
  failedOf,
  instanceAt,
} from '../../../logic/shared/index.ts';
import {
  DeliverArgs,
  OneChatArgs,
  RepickArgs,
  RetitleArgs,
} from './shared/index.ts';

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
      return new Error('This chat is gone from its Instance.');
    default:
      return new Error(
        'Couldn’t reach its Computer, so nothing changed. Try again.',
      );
  }
};

const botAt = (key: string) => clientOf(BotPlugin, instanceAt(key));

const Deliver = Replica.mutation('Deliver', {
  uses: [BotReplica],
  into: ({ key }: typeof DeliverArgs.Type) => [BotReplica.at(key)],
  optimistic: ({ key, chat, id, text }: typeof DeliverArgs.Type) =>
    BotReplica.at(key).messages.insert({
      id,
      chat,
      role: 'user',
      parts: [{ _tag: 'Text', text }],
      state: 'done',
      createdAt: Date.now(),
    }),
  run: ({ key, chat, id, text }) =>
    Effect.gen(function* () {
      const bot = yield* botAt(key);
      const sent = yield* bot
        .Send({ chat, id, text })
        .pipe(Effect.mapError(plainly));
      return [yield* encodeMessage(sent)];
    }).pipe(Effect.scoped),
});

const Repick = Replica.mutation('Repick', {
  uses: [BotReplica],
  into: ({ key }: typeof RepickArgs.Type) => [BotReplica.at(key)],
  optimistic: ({ key, chat, mcps, web }: typeof RepickArgs.Type) =>
    BotReplica.at(key).chats.update(chat, (draft) => {
      draft.mcps = [...mcps];
      draft.web = { ...web };
    }),
  run: ({ key, chat, mcps, web }) =>
    Effect.gen(function* () {
      const bot = yield* botAt(key);
      yield* bot.SetMcps({ chat, mcps }).pipe(Effect.mapError(plainly));
      const saved = yield* bot
        .SetWeb({ chat, web })
        .pipe(Effect.mapError(plainly));
      return [yield* encodeChat(saved)];
    }).pipe(Effect.scoped),
});

const Retitle = Replica.mutation('Retitle', {
  uses: [BotReplica],
  into: ({ key }: typeof RetitleArgs.Type) => [BotReplica.at(key)],
  optimistic: ({ key, chat, title }: typeof RetitleArgs.Type) =>
    BotReplica.at(key).chats.update(chat, (draft) => {
      draft.title = title;
    }),
  run: ({ key, chat, title }) =>
    Effect.gen(function* () {
      const bot = yield* botAt(key);
      const saved = yield* bot
        .Rename({ chat, title })
        .pipe(Effect.mapError(plainly));
      return [yield* encodeChat(saved)];
    }).pipe(Effect.scoped),
});

const Remove = Replica.mutation('RemoveChat', {
  uses: [BotReplica],
  into: ({ key }: typeof OneChatArgs.Type) => [BotReplica.at(key)],
  optimistic: ({ key, chat }: typeof OneChatArgs.Type) =>
    BotReplica.at(key).chats.delete(chat),
  run: ({ key, chat }) =>
    Effect.gen(function* () {
      const row = BotReplica.at(key).chats.get(chat);
      const bot = yield* botAt(key);
      yield* bot.Delete({ chat }).pipe(Effect.mapError(plainly));
      if (row === undefined) return [];
      const _u = yield* nextUlid;
      return [
        yield* encodeChat({
          value: {
            id: row.id,
            title: row.title,
            mcps: row.mcps,
            web: row.web,
            state: row.state,
            problem: row.problem,
            createdAt: row.createdAt,
            lastActivity: row.lastActivity,
          },
          meta: { _e: 'Chat', _v: Chat.latestVersion, _d: true, _u },
        }),
      ];
    }).pipe(Effect.scoped),
});

const ended =
  <T extends 'Delivered' | 'Repicked' | 'Retitled' | 'Removed', A>(
    tag: T,
    args: A,
  ) =>
  (exit: Parameters<typeof failedOf>[0]) => ({
    _tag: tag,
    args,
    failed: failedOf(exit),
  });

export const deliver = Command.make('deliver', {
  args: DeliverArgs,
  run: (args) =>
    Effect.map(Effect.exit(Deliver(args)), ended('Delivered', args)),
});

export const repick = Command.make('repick', {
  args: RepickArgs,
  run: (args) => Effect.map(Effect.exit(Repick(args)), ended('Repicked', args)),
});

export const retitle = Command.make('retitle', {
  args: RetitleArgs,
  run: (args) =>
    Effect.map(Effect.exit(Retitle(args)), ended('Retitled', args)),
});

export const remove = Command.make('remove', {
  args: OneChatArgs,
  run: (args) => Effect.map(Effect.exit(Remove(args)), ended('Removed', args)),
});

export const cancel = Command.make('cancel', {
  args: OneChatArgs,
  run: ({ key, chat }) =>
    Effect.flatMap(botAt(key), (bot) => bot.Cancel({ chat })).pipe(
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
