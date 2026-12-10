import { Cause, Effect, Exit, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Phone, Plugin } from '@kestack/connect-plugin/ui';
import {
  answer as answerAction,
  removeBot,
  runBot,
  saveBot,
  sendMessage,
  stopSession,
} from '../../../actions.ts';
import { BotPlugin } from '../../../plugin.ts';
import { AppPick, Schedule, Web } from '../../../tables.ts';
import { answerKey, BotReplica } from './shared/index.ts';

const SaveBot = Plugin.mutation(BotReplica, saveBot, { into: 'bots' });

const RemoveBot = Plugin.mutation(BotReplica, removeBot, {
  into: 'bots',
  optimistic: ({ computer, input }) => {
    const bots = BotReplica.at(computer).bots;
    if (bots.has(input.id)) bots.delete(input.id);
  },
  answer: ({ input }) => ({ removed: [input.id] }),
});

const RunBot = Plugin.mutation(BotReplica, runBot, { into: 'sessions' });

const SendMessage = Plugin.mutation(BotReplica, sendMessage, {
  into: 'sessions',
  optimistic: ({ computer, input }) => {
    const sessions = BotReplica.at(computer).sessions;
    if (sessions.has(input.session))
      sessions.update(input.session, (session) => {
        session.state = 'running';
        session.last = 'Starting…';
        session.error = null;
      });
  },
});

const StopSession = Plugin.mutation(BotReplica, stopSession, {
  into: 'sessions',
});

const Answer = Plugin.mutation(BotReplica, answerAction, {
  into: 'approvals',
  optimistic: ({ computer, input }) => {
    const approvals = BotReplica.at(computer).approvals;
    if (approvals.get(input.approval)?.state === 'waiting')
      approvals.update(input.approval, (approval) => {
        approval.state = input.approve ? 'approved' : 'declined';
      });
  },
});

const WHY: Readonly<Record<string, string>> = {
  BotNotFound: 'That bot is gone.',
  SessionNotFound: 'That session is gone.',
  SessionBusy: 'It’s still working. Send this once it stops.',
  ApprovalNotFound: 'That request is gone.',
  AlreadyAnswered: 'That was already answered.',
};

const whyOf = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return null;
  const error = Cause.squash(exit.cause);
  const tag =
    typeof error === 'object' && error !== null && '_tag' in error
      ? String(error._tag)
      : '';
  return (
    WHY[tag] ?? 'Couldn’t reach that Computer, so nothing changed. Try again.'
  );
};

const ended = (key: string) => (exit: Exit.Exit<unknown, unknown>) => ({
  _tag: 'Ended' as const,
  key,
  failed: whyOf(exit),
});

export const save = Command.make('save', {
  args: Schema.Struct({
    computer: Schema.String,
    id: Schema.NullOr(Schema.String),
    name: Schema.String,
    instructions: Schema.String,
    model: Schema.String,
    apps: Schema.Array(AppPick),
    web: Web,
    schedule: Schema.NullOr(Schedule),
  }),
  run: ({ computer, ...input }) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(SaveBot({ computer, input }));
      return Exit.isSuccess(exit)
        ? { _tag: 'Saved' as const, computer, id: exit.value.id }
        : ended('save')(exit);
    }),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({ computer: Schema.String, id: Schema.String }),
  run: ({ computer, id }) =>
    Effect.map(
      Effect.exit(RemoveBot({ computer, input: { id } })),
      ended('remove'),
    ),
});

export const run = Command.make('run', {
  args: Schema.Struct({
    computer: Schema.String,
    bot: Schema.String,
    message: Schema.NullOr(Schema.String),
    link: Schema.NullOr(Schema.String),
  }),
  run: ({ computer, bot, message, link }) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(
        RunBot({ computer, input: { bot, message } }),
      );
      const phone = yield* Phone;
      yield* phone.feel(Exit.isSuccess(exit) ? 'tap' : 'failure');
      if (Exit.isSuccess(exit) && link !== null) yield* phone.took(link);
      return Exit.isSuccess(exit)
        ? { _tag: 'Started' as const, computer, id: exit.value.id, link }
        : ended('run')(exit);
    }),
});

export const send = Command.make('send', {
  args: Schema.Struct({
    computer: Schema.String,
    session: Schema.String,
    text: Schema.String,
  }),
  run: ({ computer, session, text }) =>
    Effect.map(
      Effect.exit(SendMessage({ computer, input: { session, text } })),
      ended('send'),
    ),
});

export const stop = Command.make('stop', {
  args: Schema.Struct({ computer: Schema.String, session: Schema.String }),
  run: ({ computer, session }) =>
    Effect.map(
      Effect.exit(StopSession({ computer, input: { session } })),
      ended('stop'),
    ),
});

export const answer = Command.make('answer', {
  args: Schema.Struct({
    computer: Schema.String,
    approval: Schema.String,
    approve: Schema.Boolean,
  }),
  run: ({ computer, approval, approve }) =>
    Effect.gen(function* () {
      const phone = yield* Phone;
      yield* phone.feel('tap');
      const exit = yield* Effect.exit(
        Answer({ computer, input: { approval, approve } }),
      );
      yield* phone.feel(Exit.isSuccess(exit) ? 'success' : 'failure');
      return ended(answerKey(approval, approve))(exit);
    }),
});

export const dropLink = Command.make('dropLink', {
  args: Schema.Struct({ link: Schema.String }),
  run: ({ link }) => Effect.flatMap(Phone, (phone) => phone.took(link)),
});

export const favourites = Command.make('favourites', {
  args: Schema.Struct({
    computer: Schema.String,
    models: Schema.Array(Schema.String),
  }),
  run: ({ computer, models }) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(
        Plugin.client(BotPlugin).on(computer).set_favourites({ models }),
      );
      return Exit.isSuccess(exit)
        ? { _tag: 'Starred' as const, computer, status: exit.value }
        : ended('favourites')(exit);
    }),
});
