import { Effect, Schedule } from 'effect';
import {
  FilesToSend,
  MessagesToSend,
  messagesToSend,
  SendToChat,
  StartChat,
} from '../../../../../../replica/index.ts';
import type {
  FileToSend,
  MessageToSend,
} from '../../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../../services/connect-server/contract/index.ts';
import { FileBytes } from '../../../capabilities/file-bytes/contract/index.ts';
import {
  alone,
  chatSeen,
  filesToSendSeen,
  isSent,
  messagesToSendSeen,
  onComputer,
} from '../../../shared/index.ts';
import { chatFile, reached } from './one-file.ts';
import type { Self } from './one-file.ts';

const filesOf = (
  { files }: Pick<MessageToSend, 'files'>,
  rows: ReadonlyArray<FileToSend>,
) =>
  files.map((file) =>
    chatFile(rows.find(({ fileId }) => fileId === file.fileId) ?? file),
  );

const areStillThere = (self: Self, promptId: string) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const at = onComputer(now.props);
    const message = messagesToSendSeen(now).find(
      (one) => one.promptId === promptId,
    );
    if (message === undefined || message.files.length === 0) return true;
    const { uploads } = yield* ConnectServer;
    const to = yield* reached(self);
    const gone = yield* Effect.filter(
      filesOf(message, filesToSendSeen(now)),
      (file) =>
        uploads.open(to, file).pipe(
          Effect.map((arrived) => arrived < file.bytes),
          Effect.catchTag('AskRefused', () => Effect.succeed(true)),
        ),
      { concurrency: 'unbounded' },
    );
    yield* Effect.forEach(
      gone,
      ({ fileId }) =>
        FilesToSend.effect.update(at, fileId, (file) => ({
          ...file,
          isThere: false,
        })),
      { discard: true },
    );
    return gone.length === 0;
  });

const handOver = (self: Self, promptId: string) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const at = onComputer(now.props);
    const all = yield* messagesToSend(at);
    const message = all.find((one) => one.promptId === promptId);
    if (message === undefined || message.isTakenBack) return;
    const { chatId, text, start } = message;
    const files = filesOf(message, filesToSendSeen(now));
    const said = { ...at, chatId, promptId, text, files, at: message.at };
    if (!(yield* isSent(promptId)))
      yield* start === null || chatSeen(now, chatId) !== null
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
    yield* MessagesToSend.effect.remove(at, [promptId]);
    const { forget } = yield* FileBytes;
    yield* Effect.forEach(files, ({ fileId }) => forget({ ...at, fileId }), {
      discard: true,
    });
  });

export const send = (self: Self, promptId: string) =>
  Effect.gen(function* () {
    if (yield* areStillThere(self, promptId))
      yield* handOver(self, promptId).pipe(
        alone(`message-to-send/${promptId}`),
      );
  }).pipe(
    Effect.retry(Schedule.spaced('2 seconds')),
    Effect.ignoreCause({ log: true }),
  );
