import { Effect, Stream } from 'effect';
import {
  ChatsCalls,
  Refused,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { AssistantData } from '../../services/assistant-data/contract/index.ts';
import { ShownFiles } from '../../services/shown-files/contract/index.ts';
import { answered, notReady } from './shared.ts';
import type { RunningServer } from './shared.ts';

export const chatsHandlers = (server: RunningServer) => {
  const { assistant } = server.children;
  const { operations } = assistant;
  const awake = (chatId: string) =>
    Effect.map(operations.settled({ chatId }), () =>
      assistant.child('chats', chatId),
    );
  return ChatsCalls.toLayer(
    Effect.gen(function* () {
      const data = yield* AssistantData;
      const files = yield* ShownFiles;
      return {
        'Chats.Watch': () =>
          Stream.unwrap(Effect.map(operations.chats(), Stream.fromQueue)).pipe(
            Stream.mapError(notReady),
          ),
        'Chats.Messages': ({ chatId, after }) =>
          data.messages(chatId, after).pipe(
            Stream.map((messages) =>
              messages.map(({ promptId, files, message }) => ({
                id: message.id,
                chatId,
                promptId,
                files,
                message,
              })),
            ),
            Stream.mapError(({ message }) => new Refused({ why: message })),
          ),
        'Chats.Links': ({ chatId, of }) => answered(files.links(chatId, of)),
        'Chats.Start': (chat) => answered(operations.start(chat)),
        'Chats.Send': (prompt) => answered(operations.send(prompt)),
        'Chats.Stop': ({ chatId }) =>
          answered(
            Effect.flatMap(
              awake(chatId),
              (chat) => chat?.operations.stop() ?? Effect.void,
            ).pipe(Effect.catchTag('Stopped', () => Effect.void)),
          ),
        'Chats.Answer': ({ chatId, request, reply }) =>
          answered(
            Effect.flatMap(
              awake(chatId),
              (chat) =>
                chat?.operations.answer({ request, reply }) ??
                Effect.succeed(false),
            ).pipe(
              Effect.catchTag('Stopped', () => Effect.succeed(false)),
              Effect.filterOrFail(
                (isTaken) => isTaken,
                () =>
                  new Refused({
                    why: 'The Assistant no longer waited for it.',
                  }),
              ),
              Effect.asVoid,
            ),
          ),
        'Chats.Change': (asked) => answered(operations.change(asked)),
        'Chats.UseApps': (asked) => answered(operations.useApps(asked)),
        'Chats.Decide': (asked) => answered(operations.decide(asked)),
        'Chats.Rename': (chat) => answered(operations.rename(chat)),
        'Chats.Archive': (chat) => answered(operations.archive(chat)),
        'Chats.Unarchive': (chat) => answered(operations.unarchive(chat)),
        'Chats.Remove': (chat) => answered(operations.remove(chat)),
        'Chats.Restore': (chat) => answered(operations.restore(chat)),
      };
    }),
  );
};
