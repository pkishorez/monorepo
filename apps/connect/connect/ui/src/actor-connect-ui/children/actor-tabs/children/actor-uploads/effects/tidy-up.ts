import { Effect } from 'effect';
import {
  FilesToSend,
  filesToSend,
  KnownChats,
  KnownUploadProgress,
  messagesToSend,
  UploadProgress,
} from '../../../../../../replica/index.ts';
import type { FileToSend } from '../../../../../../replica/index.ts';
import { FileBytes } from '../../../capabilities/file-bytes/contract/index.ts';
import { NEW_CHAT, onComputer, sentMessages } from '../../../shared/index.ts';
import type { Self } from './one-file.ts';

export const tidyUp = (self: Self) =>
  Effect.gen(function* () {
    const at = onComputer((yield* self.get).props);
    const chats = yield* KnownChats.effect.snapshot(at);
    if (chats._tag !== 'Success') return;
    const files = yield* filesToSend(at);
    const waiting = [...(yield* messagesToSend(at)), ...(yield* sentMessages)];
    const prompts = new Set(waiting.map(({ promptId }) => promptId));
    const places = new Set([
      NEW_CHAT,
      ...[...chats.value, ...waiting].map(({ chatId }) => chatId),
    ]);
    const isNeeded = ({ promptId, place }: FileToSend) =>
      promptId === null ? places.has(place) : prompts.has(promptId);
    const needed = files.filter(isNeeded);
    yield* (yield* FileBytes).keepOnly(
      at,
      new Set(
        needed.filter(({ isThere }) => !isThere).map(({ fileId }) => fileId),
      ),
    );
    yield* FilesToSend.effect.remove(
      at,
      files.filter((file) => !isNeeded(file)).map(({ fileId }) => fileId),
    );
    const progress = yield* KnownUploadProgress.effect.snapshot(at);
    if (progress._tag === 'Success')
      yield* UploadProgress.effect.remove(
        at,
        progress.value
          .map(({ fileId }) => fileId)
          .filter((fileId) => needed.every((one) => one.fileId !== fileId)),
      );
  }).pipe(Effect.ignoreCause({ log: true }));
