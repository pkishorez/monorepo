import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { nextUlid } from '@kestack/std-toolkit/core';
import { ReplySchema } from '@kestack/ai-toolkit/projection';
import { Attachment, Settings } from '@kestack/connect-plugin-code/api';
import { codeAt, plainly } from '../../../logic/shared/index.ts';

const OnSession = { key: Schema.String, session: Schema.String };

const whyOf = (error: unknown) => plainly(error).message;

export const send = Command.make('send', {
  args: Schema.Struct({
    ...OnSession,
    text: Schema.String,
    attachments: Schema.Array(Attachment),
    settings: Schema.NullOr(Settings),
  }),
  run: ({ key, session, text, attachments, settings }) =>
    Effect.gen(function* () {
      const code = yield* codeAt(key);
      const prompt = yield* code.Send({
        session,
        text,
        attachments,
        ...(settings === null ? {} : { settings }),
      });
      return { _tag: 'Sent' as const, prompt };
    }).pipe(
      Effect.scoped,
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'SendFailed' as const, why: whyOf(error) }),
      ),
    ),
});

export const stop = Command.make('stop', {
  args: Schema.Struct(OnSession),
  run: ({ key, session }) =>
    Effect.gen(function* () {
      const code = yield* codeAt(key);
      yield* code.Stop({ session });
      return { _tag: 'Stopped' as const };
    }).pipe(
      Effect.scoped,
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'StopFailed' as const, why: whyOf(error) }),
      ),
    ),
});

export const askAside = Command.make('askAside', {
  args: Schema.Struct({ ...OnSession, text: Schema.String }),
  run: ({ key, session, text }) =>
    Effect.gen(function* () {
      const code = yield* codeAt(key);
      yield* code.Aside({ session, text });
      return { _tag: 'AsideAnswered' as const };
    }).pipe(
      Effect.scoped,
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'AsideFailed' as const, why: whyOf(error) }),
      ),
    ),
});

export const fork = Command.make('fork', {
  args: Schema.Struct({ ...OnSession, at: Schema.String }),
  run: ({ key, session, at }) =>
    Effect.gen(function* () {
      const code = yield* codeAt(key);
      const id = yield* nextUlid;
      const forked = yield* code.Fork({ session, id, at });
      return { _tag: 'Forked' as const, session: forked.value.id };
    }).pipe(
      Effect.scoped,
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'ForkFailed' as const, why: whyOf(error) }),
      ),
    ),
});

export const answer = Command.make('answer', {
  args: Schema.Struct({
    ...OnSession,
    request: Schema.String,
    reply: ReplySchema,
  }),
  run: ({ key, session, request, reply }) =>
    Effect.gen(function* () {
      const code = yield* codeAt(key);
      yield* code.Answer({ session, request, reply });
      return { _tag: 'Answered' as const };
    }).pipe(
      Effect.scoped,
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'AnswerFailed' as const, why: whyOf(error) }),
      ),
    ),
});
