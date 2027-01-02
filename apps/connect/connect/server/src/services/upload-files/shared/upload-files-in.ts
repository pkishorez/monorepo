import { Clock, Effect, Layer, Schema, Stream } from 'effect';
import { Base64 } from 'effect/encoding';
import {
  ChatFile,
  LARGEST_FILE,
  PART_BYTES,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Disk } from '../../disk/contract/index.ts';
import type { DiskFailed } from '../../disk/contract/index.ts';
import { NotTaken, PartNotNext, UploadFiles } from '../contract/index.ts';
import type { FileInChat, ForAgent } from '../contract/index.ts';
import { pictureTypeOf } from './picture-type.ts';
import { oneAtATimeIn } from './one-at-a-time.ts';
import { promptWithFiles } from './prompt-with-files.ts';
import {
  aboutIn,
  fileIn,
  folderNameFor,
  isChatId,
  isFileId,
} from './places.ts';

const HOUR = 3_600_000;

const WAITS_FOR = 48 * HOUR;

const LEFT_OVER_AFTER = 96 * HOUR;

const MOST_PICTURES = 5;

const LARGEST_PICTURE = 3.75 * 1024 ** 2;

const LARGEST_TOGETHER = 10 * 1024 ** 2;

const LARGEST_ABOUT = 64 * 1024;

const NOT_A_FILE = 'This file cannot be taken.';
const UNREADABLE = 'What was said of this file can not be read.';
const TOO_LARGE = 'A file can be 2 GB at most.';
const NOT_OPENED = 'This file is not being uploaded.';
const TOO_MUCH = 'More of this file came than was said.';

const About = Schema.fromJsonString(ChatFile);

const refuse = (message: string) => Effect.fail(new NotTaken({ message }));

const orRefused = <A>(work: Effect.Effect<A, DiskFailed>) =>
  Effect.mapError(work, ({ message }) => new NotTaken({ message }));

const refusing = ({
  look,
  list,
  write,
  append,
  move,
  remove,
}: Disk['Service']) => ({
  look: (path: string) => orRefused(look(path)),
  list: (folder: string) => orRefused(list(folder)),
  write: (path: string, data: Uint8Array) => orRefused(write(path, data)),
  append: (path: string, data: Uint8Array) => orRefused(append(path, data)),
  move: (from: string, to: string) => orRefused(move(from, to)),
  remove: (path: string) => orRefused(remove(path)),
});

const isSame = (one: ChatFile, other: ChatFile) =>
  one.name === other.name &&
  one.mediaType === other.mediaType &&
  one.bytes === other.bytes;

const isWholeNumber = (at: number) => Number.isSafeInteger(at) && at >= 0;

export const uploadFilesIn = (root: Effect.Effect<string, NotTaken>) =>
  Layer.effect(UploadFiles)(
    Effect.gen(function* () {
      const given = yield* Disk;
      const disk = refusing(given);
      const inTurn = oneAtATimeIn(new Map());
      const places = Effect.map(root, (at) => ({
        waiting: `${at}/waiting`,
        chats: `${at}/chats`,
      }));

      const oneAtATime =
        (fileId: string) =>
        <A, E>(work: Effect.Effect<A, E>) =>
          isFileId(fileId) ? inTurn(fileId)(work) : refuse(NOT_A_FILE);

      const readWhole = (path: string, largest: number) =>
        Effect.gen(function* () {
          const found = yield* disk.look(path);
          return found === null || found.bytes > largest
            ? null
            : yield* orRefused(
                Stream.mkUint8Array(
                  given.read(path, { at: 0, bytes: found.bytes }),
                ),
              );
        });

      const fileAt = (folder: string) =>
        Effect.gen(function* () {
          if ((yield* disk.look(aboutIn(folder))) === null) return null;
          const text = yield* readWhole(aboutIn(folder), LARGEST_ABOUT);
          const about = yield* Effect.mapError(
            Schema.decodeEffect(About)(
              new TextDecoder().decode(text ?? undefined),
            ),
            () => new NotTaken({ message: UNREADABLE }),
          );
          const path = fileIn(folder, about.name);
          const found = yield* disk.look(path);
          return {
            about,
            path,
            arrived: found?.bytes ?? 0,
            changedAt: found?.changedAt ?? 0,
          };
        });

      const waitingAt = (fileId: string) =>
        Effect.map(places, ({ waiting }) => `${waiting}/${fileId}`);

      const chatAt = (chatId: string) =>
        isChatId(chatId)
          ? Effect.map(
              places,
              ({ chats }) => `${chats}/${folderNameFor(chatId)}`,
            )
          : refuse('This chat cannot have files.');

      const inChat = (chatId: string, fileId: string) =>
        Effect.gen(function* () {
          if (!isFileId(fileId)) return null;
          const found = yield* fileAt(`${yield* chatAt(chatId)}/${fileId}`);
          return found === null ? null : { ...found.about, path: found.path };
        }).pipe(
          Effect.orElseSucceed(() => null),
        ) satisfies Effect.Effect<FileInChat | null>;

      const isInAnyChat = (file: ChatFile) =>
        Effect.gen(function* () {
          const { chats } = yield* places;
          for (const chat of yield* disk.list(chats)) {
            const found = yield* fileAt(`${chats}/${chat}/${file.fileId}`);
            if (found !== null && isSame(found.about, file)) return true;
          }
          return false;
        });

      const pictureIn = ({ path }: FileInChat) =>
        Effect.map(
          Effect.orElseSucceed(readWhole(path, LARGEST_PICTURE), () => null),
          (data) => {
            const mediaType = data === null ? null : pictureTypeOf(data);
            return data === null || mediaType === null
              ? null
              : { mediaType, data: Base64.encode(data) };
          },
        );

      const removeOlder = (folder: string, age: number) =>
        Effect.gen(function* () {
          const now = yield* Clock.currentTimeMillis;
          const fileIds = (yield* disk.list(folder)).filter(isFileId);
          for (const fileId of fileIds) {
            const at = `${folder}/${fileId}`;
            yield* oneAtATime(fileId)(
              Effect.gen(function* () {
                const found = yield* fileAt(at);
                if (found === null || now - found.changedAt >= age)
                  yield* disk.remove(at);
              }),
            ).pipe(Effect.catch(({ message }) => Effect.logWarning(message)));
          }
        });

      return {
        open: (file) =>
          Effect.gen(function* () {
            if (!isWholeNumber(file.bytes)) return yield* refuse(NOT_A_FILE);
            if (file.bytes > LARGEST_FILE) return yield* refuse(TOO_LARGE);
            const folder = yield* waitingAt(file.fileId);
            const before = yield* fileAt(folder);
            if (before !== null && !isSame(before.about, file))
              return yield* refuse('Another file is being uploaded as this.');
            if (before === null && (yield* isInAnyChat(file)))
              return file.bytes;
            if (before === null)
              yield* disk.write(
                aboutIn(folder),
                new TextEncoder().encode(JSON.stringify(file)),
              );
            if (before === null || before.arrived === 0)
              yield* disk.append(fileIn(folder, file.name), new Uint8Array());
            return before?.arrived ?? 0;
          }).pipe(oneAtATime(file.fileId)),
        add: ({ fileId, at, data }) =>
          Effect.gen(function* () {
            if (!isWholeNumber(at) || data.length > PART_BYTES)
              return yield* refuse(NOT_A_FILE);
            const found = yield* fileAt(yield* waitingAt(fileId));
            if (found === null) return yield* refuse(NOT_OPENED);
            const { about, arrived, path } = found;
            if (at + data.length > about.bytes) return yield* refuse(TOO_MUCH);
            if (at > arrived) return yield* new PartNotNext({ arrived });
            const fresh = data.subarray(arrived - at);
            if (fresh.length === 0) return arrived;
            yield* disk.append(path, fresh);
            return arrived + fresh.length;
          }).pipe(oneAtATime(fileId)),
        remove: (fileId) =>
          waitingAt(fileId).pipe(
            Effect.flatMap(disk.remove),
            oneAtATime(fileId),
          ),
        moveToChat: (chatId, files) =>
          Effect.gen(function* () {
            const chat = yield* chatAt(chatId);
            const moving = yield* Effect.forEach(files, (file) =>
              Effect.gen(function* () {
                const sent = yield* inChat(chatId, file.fileId);
                const waiting = yield* waitingAt(file.fileId);
                if (sent !== null && isSame(sent, file)) {
                  yield* disk.remove(waiting);
                  return [];
                }
                const found = yield* fileAt(waiting);
                return found !== null &&
                  isSame(found.about, file) &&
                  found.arrived === file.bytes
                  ? [file.fileId]
                  : yield* refuse(
                      `“${file.name}” has not fully arrived on this Computer. Add it again.`,
                    );
              }).pipe(oneAtATime(file.fileId)),
            );
            yield* Effect.forEach(new Set(moving.flat()), (fileId) =>
              waitingAt(fileId).pipe(
                Effect.flatMap((from) => disk.move(from, `${chat}/${fileId}`)),
                oneAtATime(fileId),
              ),
            );
          }),
        inChat,
        forAgent: (chatId, { text, files }) =>
          Effect.gen(function* () {
            const found = (yield* Effect.forEach(files, ({ fileId }) =>
              inChat(chatId, fileId),
            )).filter((file) => file !== null);
            const images: Array<ForAgent['images'][number]> = [];
            let size = 0;
            for (const file of found) {
              const image = yield* pictureIn(file);
              if (image === null) continue;
              size += image.data.length;
              if (images.length === MOST_PICTURES || size > LARGEST_TOGETHER)
                break;
              images.push(image);
            }
            return {
              prompt: promptWithFiles(
                text,
                found.map(({ path }) => path),
              ),
              images,
            };
          }),
        forgetChat: (chatId) =>
          isChatId(chatId)
            ? Effect.flatMap(chatAt(chatId), disk.remove)
            : Effect.void,
        forgetLeftOvers: (chatIds) =>
          Effect.gen(function* () {
            const { waiting, chats } = yield* places;
            const kept = new Set(chatIds.map(folderNameFor));
            yield* removeOlder(waiting, WAITS_FOR);
            for (const chat of yield* disk.list(chats)) {
              if (kept.has(chat)) continue;
              yield* removeOlder(`${chats}/${chat}`, LEFT_OVER_AFTER);
              if ((yield* disk.list(`${chats}/${chat}`)).length === 0)
                yield* disk.remove(`${chats}/${chat}`);
            }
          }),
      };
    }),
  );
