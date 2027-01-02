import { Clock, Effect } from 'effect';
import { UploadFiles } from '../../../../services/upload-files/contract/index.ts';
import type { Chat } from '../shape.ts';
import { eachAwakeHour } from './each-awake-hour.ts';

const MAY_COME_BACK_FOR = 48 * 3_600_000;

export const forgetFilesIn = (
  chatsNow: Effect.Effect<
    ReadonlyArray<Pick<Chat, 'chatId' | 'removedAt'>>,
    never
  >,
) =>
  eachAwakeHour(
    Effect.gen(function* () {
      const files = yield* UploadFiles;
      const chats = yield* chatsNow;
      const now = yield* Clock.currentTimeMillis;
      for (const { chatId, removedAt } of chats)
        if (removedAt !== null && now - removedAt >= MAY_COME_BACK_FOR)
          yield* files.forgetChat(chatId);
      yield* files.forgetLeftOvers(chats.map(({ chatId }) => chatId));
    }).pipe(Effect.catch(({ message }) => Effect.logWarning(message))),
  );
