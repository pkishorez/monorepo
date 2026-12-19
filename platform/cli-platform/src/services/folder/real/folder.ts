import { mkdirSync, renameSync } from 'node:fs';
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

  return Layer.succeed(Folder)({
    path,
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
