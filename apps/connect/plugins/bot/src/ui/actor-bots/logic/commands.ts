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
import { BotReplica, Change } from './shared/index.ts';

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

const GONE: ReadonlySet<unknown> = new Set([
  'BotNotFound',
  'SessionNotFound',
  'ApprovalNotFound',
  'AlreadyAnswered',
]);

const tagOf = (exit: Exit.Failure<unknown, unknown>) => {
  const error = Cause.squash(exit.cause);
  return typeof error === 'object' && error !== null && '_tag' in error
    ? error._tag
    : null;
};

const ended = (
  computer: string,
  change: Change,
  exit: Exit.Exit<unknown, unknown>,
) => {
  const tag = Exit.isSuccess(exit) ? null : tagOf(exit);
  return Exit.isSuccess(exit) || GONE.has(tag)
    ? { _tag: 'Ended' as const, computer, change }
    : {
        _tag: 'Failed' as const,
        computer,
        change,
        why: tag === 'SessionBusy' ? 'it’s still working' : null,
      };
};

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
        : ended(computer, { _tag: 'Save' }, exit);
    }),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Remove }),
  run: ({ computer, change }) =>
    Effect.map(
      Effect.exit(RemoveBot({ computer, input: { id: change.id } })),
      (exit) => ended(computer, change, exit),
    ),
});

export const run = Command.make('run', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Run }),
  run: ({ computer, change }) =>
    Effect.gen(function* () {
      const { bot, message, link } = change;
      const exit = yield* Effect.exit(
        RunBot({ computer, input: { bot, message } }),
      );
      const phone = yield* Phone;
      yield* phone.feel(Exit.isSuccess(exit) ? 'tap' : 'failure');
      if (Exit.isSuccess(exit) && link !== null) yield* phone.took(link);
      return Exit.isSuccess(exit)
        ? { _tag: 'Started' as const, computer, id: exit.value.id, link }
        : ended(computer, change, exit);
    }),
});

export const send = Command.make('send', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Send }),
  run: ({ computer, change }) =>
    Effect.map(
      Effect.exit(
        SendMessage({
          computer,
          input: { session: change.session, text: change.text },
        }),
      ),
      (exit) => ended(computer, change, exit),
    ),
});

export const stop = Command.make('stop', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Stop }),
  run: ({ computer, change }) =>
    Effect.map(
      Effect.exit(
        StopSession({ computer, input: { session: change.session } }),
      ),
      (exit) => ended(computer, change, exit),
    ),
});

export const answer = Command.make('answer', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Answer }),
  run: ({ computer, change }) =>
    Effect.gen(function* () {
      const phone = yield* Phone;
      yield* phone.feel('tap');
      const exit = yield* Effect.exit(
        Answer({
          computer,
          input: { approval: change.approval, approve: change.approve },
        }),
      );
      yield* phone.feel(Exit.isSuccess(exit) ? 'success' : 'failure');
      return ended(computer, change, exit);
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
        : ended(computer, { _tag: 'Star' }, exit);
    }),
});
