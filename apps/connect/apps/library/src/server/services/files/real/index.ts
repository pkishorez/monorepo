import { Effect, FileSystem, Layer, Path, Schema } from 'effect';
import { AppData } from '@kestack/connect-sdk/server';
import { Files, FilesFailed } from '../contract/index.ts';

const VIDEOS = 'videos';
const SPEECH = 'speech';
const WORK = 'work-';
const SERVED =
  /^videos\/[0-9a-f-]{36}\/(original\.mp4|picture\.jpg|short-(Fillers|Light|Normal|Heavy)\.mp4)$/i;
const OF_SHORTS = /^(?:short|cuts)-([A-Za-z]+)\./;

const wholly = <A, R>(
  doing: string,
  work: Effect.Effect<A, { readonly message: string }, R>,
) =>
  work.pipe(
    Effect.mapError(
      ({ message }) => new FilesFailed({ why: `${doing}: ${message}` }),
    ),
    Effect.uninterruptible,
  );

export const filesLayer = Layer.effect(Files)(
  Effect.gen(function* () {
    const disk = yield* FileSystem.FileSystem;
    const { join } = yield* Path.Path;
    const { folder } = yield* AppData;
    const onDisk = (path: string) => join(folder, ...path.split('/'));
    const videoFolder = (videoId: string) => `${VIDEOS}/${videoId}`;
    const readSize = (path: string) =>
      disk.stat(onDisk(path)).pipe(
        Effect.map(({ size }) => Number(size)),
        Effect.orElseSucceed(() => null),
      );
    const remove = (path: string) =>
      disk.remove(path, { recursive: true, force: true });
    const made = (path: string) =>
      Effect.as(
        disk.makeDirectory(onDisk(path), { recursive: true }),
        onDisk(path),
      );
    return {
      path: (videoId, name) => `${videoFolder(videoId)}/${name}`,
      onDisk,
      readSize,
      served: (path) =>
        SERVED.test(path)
          ? Effect.map(readSize(path), (size) => (size === null ? null : path))
          : Effect.succeed(null),
      workFolder: (videoId) =>
        wholly(
          'The folder to work in could not be made',
          Effect.gen(function* () {
            const at = yield* made(videoFolder(videoId));
            const left = (yield* disk.readDirectory(at)).filter((name) =>
              name.startsWith(WORK),
            );
            yield* Effect.forEach(left, (name) => remove(join(at, name)));
            return yield* disk.makeTempDirectoryScoped({
              directory: at,
              prefix: WORK,
            });
          }),
        ),
      keep: (from, path) =>
        wholly(
          'A file could not be kept',
          Effect.gen(function* () {
            const { size } = yield* disk.stat(from);
            yield* disk.rename(from, onDisk(path));
            return { size: Number(size) };
          }),
        ),
      readNote: (path, schema) =>
        disk.readFileString(onDisk(path)).pipe(
          Effect.flatMap(
            Schema.decodeUnknownEffect(Schema.fromJsonString(schema)),
          ),
          Effect.orElseSucceed(() => null),
        ),
      writeNote: (path, value) =>
        wholly(
          'What was found could not be kept',
          Effect.gen(function* () {
            const part = `${onDisk(path)}.part`;
            yield* disk.writeFileString(part, JSON.stringify(value));
            yield* disk.rename(part, onDisk(path));
          }),
        ),
      removeShorts: (videoId, but) =>
        wholly(
          'The short video before it could not be deleted',
          Effect.gen(function* () {
            const at = onDisk(videoFolder(videoId));
            const old = (yield* disk.readDirectory(at)).filter((name) => {
              const shorten = OF_SHORTS.exec(name)?.[1];
              return shorten !== undefined && shorten !== but;
            });
            yield* Effect.forEach(old, (name) => remove(join(at, name)));
          }),
        ),
      removeVideo: (videoId) =>
        wholly(
          'The files of the video could not be deleted',
          remove(onDisk(videoFolder(videoId))),
        ),
      speechFolder: wholly('The speech folder could not be made', made(SPEECH)),
    };
  }),
);
