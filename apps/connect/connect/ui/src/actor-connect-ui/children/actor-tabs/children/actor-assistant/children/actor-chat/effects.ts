import { Effect, Schema } from 'effect';
import { ReplySchema } from '@kestack/ai-toolkit/projection';
import { Command } from '@kestack/kabuki';
import { ConnectServer } from '../../../../../../../services/connect-server/contract/index.ts';

interface Failed {
  readonly message: string;
}

const Here = {
  address: Schema.String,
  key: Schema.String,
  chatId: Schema.String,
};

export const stopChat = Command.make('stopChat', {
  args: Schema.Struct(Here),
  run: ({ chatId, ...at }) =>
    Effect.flatMap(ConnectServer, ({ chats }) => chats.stop(at, chatId)).pipe(
      Effect.match({
        onSuccess: () => ({ _tag: 'Stopped' }) as const,
        onFailure: ({ message }: Failed) =>
          ({ _tag: 'NotStopped', why: message }) as const,
      }),
    ),
});

export const answerChat = Command.make('answerChat', {
  args: Schema.Struct({
    ...Here,
    request: Schema.String,
    reply: ReplySchema,
  }),
  run: ({ chatId, request, reply, ...at }) =>
    Effect.flatMap(ConnectServer, ({ chats }) =>
      chats.answer(at, chatId, request, reply),
    ).pipe(
      Effect.match({
        onSuccess: () => ({ _tag: 'Answered' }) as const,
        onFailure: ({ message }: Failed) =>
          ({ _tag: 'NotAnswered', request, why: message }) as const,
      }),
    ),
});
