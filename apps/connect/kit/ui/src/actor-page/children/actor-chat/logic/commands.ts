import { Effect, Option, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import { ModelChoice } from '@kestack/connect-plugin-contract/shared';
import { Host } from '../../../../services/host/contract/index.js';

const refusedOf = (error: { readonly why: string }) => ({
  _tag: 'Refused' as const,
  why: error.why,
});

export const start = Command.make('start', {
  args: Schema.Struct({
    computer: Schema.String,
    target: Schema.String,
    model: ModelChoice,
    text: Schema.String,
    turn: Schema.Finite,
  }),
  run: ({ turn, ...input }) =>
    Effect.gen(function* () {
      const { agent } = yield* Host;
      const first = yield* Stream.runHead(agent.start(input));
      const started = Option.getOrNull(first);
      return started?._tag === 'Started'
        ? {
            _tag: 'ChatBegan' as const,
            computer: started.computer,
            chat: started.chat,
            turn,
          }
        : {
            _tag: 'StartFailed' as const,
            why: 'The agent didn’t start. Try again.',
            turn,
          };
    }).pipe(
      Effect.catch(({ why }) =>
        Effect.succeed({ _tag: 'StartFailed' as const, why, turn }),
      ),
    ),
});

export const send = Command.make('send', {
  args: Schema.Struct({
    computer: Schema.String,
    chat: Schema.String,
    text: Schema.String,
    model: Schema.optionalKey(ModelChoice),
    turn: Schema.Finite,
  }),
  run: ({ turn, ...input }) =>
    Effect.flatMap(Host, ({ agent }) =>
      Stream.runHead(agent.send(input)).pipe(
        Effect.as(undefined),
        Effect.catch(({ why }) =>
          Effect.succeed({ _tag: 'SendFailed' as const, why, turn }),
        ),
      ),
    ),
});

export const respond = Command.make('respond', {
  args: Schema.Struct({
    computer: Schema.String,
    chat: Schema.String,
    approval: Schema.String,
    approve: Schema.Boolean,
  }),
  run: (input) =>
    Effect.flatMap(Host, ({ agent }) =>
      agent.respond(input).pipe(
        Effect.as({
          _tag: 'Responded' as const,
          approval: input.approval,
          approved: input.approve,
          why: null,
        }),
        Effect.catch((error) =>
          Effect.succeed({
            _tag: 'Responded' as const,
            approval: input.approval,
            approved: false,
            why: error.why,
          }),
        ),
      ),
    ),
});

export const cancel = Command.make('cancel', {
  args: Schema.Struct({ computer: Schema.String, chat: Schema.String }),
  run: (input) =>
    Effect.flatMap(Host, ({ agent }) => Effect.ignore(agent.cancel(input))),
});

export const openSettings = Command.make('openSettings', {
  args: Schema.Struct({}),
  run: () =>
    Effect.flatMap(Host, (host) =>
      host.openSettings('computers').pipe(
        Effect.as(undefined),
        Effect.catch((error) => Effect.succeed(refusedOf(error))),
      ),
    ),
});
