import { Clock, Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import {
  FileToSend,
  FilesToSend,
  filesToSend,
  MessagesToSend,
  messagesToSend,
  RemoveUpload,
} from '../../../../../../replica/index.ts';
import { FileBytes } from '../../../capabilities/file-bytes/contract/index.ts';
import { NEW_CHAT, onComputer, printOf } from '../../../shared/index.ts';
import { Prompt } from '../shape.ts';
import type { ComposerShape } from '../shape.ts';
import { placeNow } from '../shared/index.ts';
import { notSent } from './not-sent.ts';

type Self = SelfOf<typeof ComposerShape>;

const OnComputer = { account: Schema.String, computer: Schema.String };

const DONE = { _tag: 'FilesDone' } as const;

const refused = ({ message }: { readonly message: string }) =>
  Effect.succeed({ _tag: 'FilesRefused', why: message } as const);

const isNew = {
  promptId: null,
  isReady: false,
  arrived: 0,
  isThere: false,
  print: null,
  picture: null,
  problem: null,
};

export const addFiles = Command.make('addFiles', {
  args: Schema.Struct({
    ...OnComputer,
    place: Schema.String,
    files: Schema.Array(
      Schema.Struct({ fileId: Schema.String, file: Schema.File }),
    ),
  }),
  run: ({ place, files, ...at }) =>
    Effect.gen(function* () {
      const { keep } = yield* FileBytes;
      const now = yield* Clock.currentTimeMillis;
      yield* Effect.forEach(
        files,
        ({ fileId, file }) => keep({ ...at, fileId }, file),
        { discard: true },
      );
      yield* FilesToSend.effect.upsert(
        at,
        files.map(({ fileId, file }, index) => ({
          ...isNew,
          fileId,
          place,
          name: file.name,
          mediaType: file.type,
          bytes: file.size,
          addedAt: now + index / 1000,
        })),
      );
      return DONE;
    }).pipe(Effect.catch(refused)),
});

export const removeFile = Command.make('removeFile', {
  args: Schema.Struct({ ...OnComputer, fileId: Schema.String }),
  run: ({ fileId, ...at }) =>
    Effect.gen(function* () {
      yield* FilesToSend.effect.remove(at, [fileId]);
      yield* (yield* FileBytes).forget({ ...at, fileId });
      yield* RemoveUpload.effect.run({ ...at, fileId });
      return DONE;
    }).pipe(Effect.catch(refused)),
});

export const findFile = Command.make('findFile', {
  args: Schema.Struct({ ...OnComputer, before: FileToSend, file: Schema.File }),
  run: ({ before, file, ...at }) =>
    Effect.gen(function* () {
      const { fileId, name, bytes, print } = before;
      const isSame =
        file.name === name &&
        file.size === bytes &&
        (print === null || (yield* printOf(file)) === print);
      if (!isSame)
        return {
          _tag: 'FilesRefused',
          why: `That is another file. Choose “${name}” again, or remove it.`,
        } as const;
      yield* (yield* FileBytes).keep({ ...at, fileId }, file);
      yield* FilesToSend.effect.update(at, fileId, (row) => ({
        ...row,
        problem: null,
      }));
      return DONE;
    }).pipe(Effect.catch(refused)),
});

export const waitToSend = Command.make('waitToSend', {
  args: Schema.Struct({
    account: Schema.String,
    prompt: Prompt,
    fileIds: Schema.Array(Schema.String),
    isNew: Schema.Boolean,
  }),
  run: ({ account, prompt, fileIds, isNew }) =>
    Effect.gen(function* () {
      const { chatId, promptId, text, computerId } = prompt;
      const { agentId, settings, without } = prompt;
      const at = { account, computer: computerId };
      const files = (yield* filesToSend(at)).filter(({ fileId }) =>
        fileIds.includes(fileId),
      );
      const now = yield* Clock.currentTimeMillis;
      const before = (yield* messagesToSend(at)).map((one) => one.at + 1);
      yield* MessagesToSend.effect.upsert(at, [
        {
          promptId,
          chatId,
          text,
          files: files.map(({ fileId, name, mediaType, bytes }) => ({
            fileId,
            name,
            mediaType,
            bytes,
          })),
          at: Math.max(now, ...before),
          start: isNew ? { agentId, settings, without } : null,
          isTakenBack: false,
        },
      ]);
      yield* Effect.forEach(
        files,
        ({ fileId }) =>
          FilesToSend.effect.update(at, fileId, (row) => ({
            ...row,
            promptId,
            place: chatId,
          })),
        { discard: true },
      );
      return { _tag: 'Sent', promptId } as const;
    }).pipe(Effect.catch(notSent(prompt))),
});

export const takeBack = (self: Self, promptId: string) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const at = onComputer(now.props);
    const message = (yield* messagesToSend(at)).find(
      (one) => one.promptId === promptId,
    );
    if (message === undefined) return;
    yield* Effect.forEach(
      message.files,
      ({ fileId }) =>
        FilesToSend.effect.update(at, fileId, (row) => ({
          ...row,
          promptId: null,
          place: placeNow(now),
        })),
      { discard: true },
    );
    yield* self.send({ _tag: 'TakenBack', text: message.text });
    yield* MessagesToSend.effect.remove(at, [promptId]);
  }).pipe(Effect.ignoreCause({ log: true }));

export const bringFiles = (self: Self, here: string) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    const account = props.account.id;
    const { keep, read, forget } = yield* FileBytes;
    for (const { computerId } of props.computers) {
      if (computerId === here) continue;
      const from = { account, computer: computerId };
      const left = (yield* filesToSend(from)).filter(
        ({ place, promptId }) => place === NEW_CHAT && promptId === null,
      );
      for (const row of left) {
        const which = { ...from, fileId: row.fileId };
        const bytes = yield* read(which);
        if (bytes === null) continue;
        const to = { account, computer: here };
        const fileId = crypto.randomUUID();
        yield* keep({ ...to, fileId }, bytes);
        yield* FilesToSend.effect.upsert(to, [
          { ...row, fileId, arrived: 0, isThere: false, problem: null },
        ]);
        yield* FilesToSend.effect.remove(from, [row.fileId]);
        yield* forget(which);
        yield* RemoveUpload.effect.run(which);
      }
    }
  }).pipe(Effect.ignoreCause({ log: true }));
