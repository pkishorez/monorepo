import { Effect, Schedule } from 'effect';
import {
  MessagesToSend,
  messagesToSend,
  SendToChat,
  SentMessages,
  StartChat,
} from '../../../../../../replica/index.ts';
import { FileBytes } from '../../../capabilities/file-bytes/contract/index.ts';
import { filesToSendSeen, onComputer } from '../../../shared/index.ts';
import type { Self } from './one-file.ts';

export const send = (self: Self, promptId: string) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const at = onComputer(now.props);
    const all = yield* messagesToSend(at);
    const message = all.find((one) => one.promptId === promptId);
    if (message === undefined || message.isTakenBack) return;
    const { chatId, text, start } = message;
    const rows = filesToSendSeen(now);
    const files = message.files.map((file) => {
      const { name, mediaType, bytes } =
        rows.find(({ fileId }) => fileId === file.fileId) ?? file;
      return { fileId: file.fileId, name, mediaType, bytes };
    });
    const said = { ...at, chatId, promptId, text, files, at: message.at };
    const isSent = (yield* SentMessages.effect.snapshot).some(
      (one) => one.status !== 'unreadable' && one.args.promptId === promptId,
    );
    if (!isSent)
      yield* start === null
        ? SendToChat.effect.run(said)
        : StartChat.effect.run({ ...said, ...start });
    if (start !== null)
      yield* Effect.forEach(
        all.filter((one) => one.chatId === chatId),
        (one) =>
          MessagesToSend.effect.update(at, one.promptId, (behind) => ({
            ...behind,
            start: null,
          })),
        { discard: true },
      );
    const { forget } = yield* FileBytes;
    yield* Effect.forEach(files, ({ fileId }) => forget({ ...at, fileId }), {
      discard: true,
    });
    yield* MessagesToSend.effect.remove(at, [promptId]);
  }).pipe(
    Effect.retry(Schedule.spaced('2 seconds')),
    Effect.ignoreCause({ log: true }),
  );
