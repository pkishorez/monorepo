import { Effect } from 'effect';
import {
  FilesToSend,
  filesToSend,
  messagesToSend,
  SentMessages,
} from '../../../../../../replica/index.ts';
import { FileBytes } from '../../../capabilities/file-bytes/contract/index.ts';
import { onComputer } from '../../../shared/index.ts';
import type { Self } from './one-file.ts';

export const tidyUp = (self: Self) =>
  Effect.gen(function* () {
    const at = onComputer((yield* self.get).props);
    const waiting = new Set(
      (yield* messagesToSend(at)).map(({ promptId }) => promptId),
    );
    for (const one of yield* SentMessages.effect.snapshot)
      if (one.status !== 'unreadable') waiting.add(one.args.promptId);
    const files = yield* filesToSend(at);
    const isSent = (promptId: string | null) =>
      promptId !== null && !waiting.has(promptId);
    const sent = files.filter(({ promptId }) => isSent(promptId));
    const kept = new Set(
      files
        .filter((file) => !file.isThere && !isSent(file.promptId))
        .map(({ fileId }) => fileId),
    );
    yield* (yield* FileBytes).keepOnly(at, kept);
    yield* FilesToSend.effect.remove(
      at,
      sent.map(({ fileId }) => fileId),
    );
  }).pipe(Effect.ignoreCause({ log: true }));
