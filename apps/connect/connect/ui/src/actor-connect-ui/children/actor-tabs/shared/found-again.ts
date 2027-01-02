import { Effect } from 'effect';
import {
  FilesToSend,
  MessagesToSend,
  RemoveUpload,
} from '../../../../replica/index.ts';
import type { FileToSend } from '../../../../replica/index.ts';
import { FileBytes } from '../capabilities/file-bytes/contract/index.ts';
import { printOf } from './print.ts';

const isLike = (file: File, { name, bytes, print }: FileToSend) =>
  file.name !== name || file.size !== bytes
    ? Effect.succeed(false)
    : print === null
      ? Effect.succeed(true)
      : Effect.map(printOf(file), (found) => found === print);

export const foundAgain = (
  at: { readonly account: string; readonly computer: string },
  before: FileToSend,
  file: File,
) =>
  Effect.gen(function* () {
    const { fileId, name, promptId } = before;
    if (!(yield* isLike(file, before)))
      return yield* Effect.fail({
        message: `That is another file. Choose “${name}” again, or remove it.`,
      });
    const { keep, forget } = yield* FileBytes;
    if (file.lastModified === before.modified) {
      yield* keep({ ...at, fileId }, file);
      return yield* FilesToSend.effect.update(at, fileId, (row) => ({
        ...row,
        problem: null,
      }));
    }
    const newer = {
      ...before,
      fileId: crypto.randomUUID(),
      modified: file.lastModified,
      isReady: false,
      isThere: false,
      problem: null,
    };
    yield* keep({ ...at, fileId: newer.fileId }, file);
    yield* FilesToSend.effect.upsert(at, [newer]);
    if (promptId !== null)
      yield* MessagesToSend.effect.update(at, promptId, (message) => ({
        ...message,
        files: message.files.map((one) =>
          one.fileId === fileId ? { ...one, fileId: newer.fileId } : one,
        ),
      }));
    yield* FilesToSend.effect.remove(at, [fileId]);
    yield* forget({ ...at, fileId });
    yield* RemoveUpload.effect.run({ ...at, fileId });
  });
