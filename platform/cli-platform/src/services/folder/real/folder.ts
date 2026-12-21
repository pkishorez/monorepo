import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Effect, Layer } from 'effect';
import { messageOf } from '../../../shared/index.ts';
import { Folder, FolderFailed } from '../contract/index.ts';
import { changeJson, readJson, within } from '../shared/index.ts';
import { readText, writeText } from './text.ts';

const trying = <A>(path: string, work: () => A) =>
  Effect.try({
    try: work,
    catch: (cause) => new FolderFailed({ path, message: messageOf(cause) }),
  });

export const folderLayer = (given: string) => {
  const root = resolve(given);

  const at = (name: string) => {
    const path = within(root, name);
    return path === null
      ? Effect.fail(
          new FolderFailed({
            path: name,
            message: `"${name}" is outside the app's own folder`,
          }),
        )
      : Effect.succeed(path);
  };

  const makeRoomFor = (path: string) =>
    mkdirSync(path === root ? root : dirname(path), {
      recursive: true,
      mode: 0o700,
    });

  const path = (name: string) =>
    Effect.tap(at(name), (full) => trying(full, () => makeRoomFor(full)));

  const isMissing = (cause: unknown) =>
    cause instanceof Error && 'code' in cause && cause.code === 'ENOENT';

  return Layer.succeed(Folder)({
    path,
    directory: (name) =>
      Effect.tap(at(name), (full) =>
        trying(full, () => mkdirSync(full, { recursive: true, mode: 0o700 })),
      ),
    list: (name) =>
      Effect.flatMap(at(name), (full) =>
        trying(full, () => {
          try {
            return readdirSync(full);
          } catch (cause) {
            if (isMissing(cause)) return [];
            throw cause;
          }
        }),
      ),
    remove: (name) =>
      Effect.flatMap(at(name), (full) =>
        full === root
          ? Effect.fail(
              new FolderFailed({
                path: full,
                message: "The app's own folder cannot be removed",
              }),
            )
          : trying(full, () => rmSync(full, { recursive: true, force: true })),
      ),
    json: (name, options) => ({
      get: Effect.flatMap(at(name), (file) =>
        Effect.map(
          trying(file, () => readText(file)),
          (text) => readJson(options, text).value,
        ),
      ),
      set: (change) =>
        Effect.gen(function* () {
          const file = yield* path(name);
          const { value, damaged } = yield* trying(file, () => {
            const before = readJson(options, readText(file));
            const after = changeJson(options, before, change);
            if (before.damaged) renameSync(file, `${file}.damaged`);
            writeText(file, after.text);
            return { value: after.value, damaged: before.damaged };
          });
          if (damaged)
            yield* Effect.logWarning(
              `${file} was damaged: it is kept as ${file}.damaged, and starts again`,
            );
          return value;
        }),
    }),
  });
};
