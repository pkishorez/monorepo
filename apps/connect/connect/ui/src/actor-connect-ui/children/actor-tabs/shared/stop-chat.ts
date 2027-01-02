import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { ConnectServer } from '../../../../services/connect-server/contract/index.ts';

export const stopChat = Command.make('stopChat', {
  args: Schema.Struct({
    address: Schema.String,
    key: Schema.String,
    chatId: Schema.String,
  }),
  run: ({ chatId, ...at }) =>
    Effect.flatMap(ConnectServer, ({ chats }) => chats.stop(at, chatId)).pipe(
      Effect.match({
        onSuccess: () => ({ _tag: 'Stopped' }) as const,
        onFailure: ({ message }: { readonly message: string }) =>
          ({ _tag: 'NotStopped', why: message }) as const,
      }),
    ),
});
