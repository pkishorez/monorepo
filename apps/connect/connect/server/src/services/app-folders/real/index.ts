import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Effect, Layer, Stream } from 'effect';
import { UI_FILE } from '@kestack/connect-contracts/connect';
import { loginPath } from '../../shared/index.ts';
import { AppFolders, BuildFailed } from '../contract/index.ts';
import type { BuildSaid } from '../contract/index.ts';
import { howToBuild, readPackage } from './app-package.ts';
import { listFolders } from './list-folders.ts';
import { runProgram } from './run-program.ts';
import { takeBuild } from './take-build.ts';

const appIn = (folder: string) => {
  const read = readPackage(folder);
  switch (read._tag) {
    case 'App':
      return Effect.succeed(read.app);
    case 'Unready':
      return Effect.fail(new BuildFailed({ message: read.missing }));
    case 'None':
      return Effect.fail(
        new BuildFailed({ message: `There is no App in ${folder} any more` }),
      );
  }
};

export const nodeAppFoldersLayer = Layer.effect(AppFolders)(
  Effect.map(Effect.cachedWithTTL(loginPath, '1 minute'), (knownPath) => ({
    list: (asked, { hidden }) =>
      Effect.flatMap(knownPath, (searchPath) =>
        listFolders(asked, { searchPath, hidden }),
      ),
    build: ({ folder, into }) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const app = yield* appIn(folder);
          const path = yield* loginPath;
          const how = howToBuild(app, path);
          const chosen: BuildSaid = { _tag: 'Chosen', buildsWith: how.said };
          return Stream.succeed(chosen).pipe(
            Stream.concat(runProgram(how, { folder, path })),
            Stream.concat(
              Stream.fromEffect(
                Effect.map(
                  takeBuild({ folder, output: app.output, into }),
                  (built): BuildSaid => ({ _tag: 'Built', ...built }),
                ),
              ),
            ),
          );
        }),
      ),
    ui: (serverFile) =>
      Effect.tryPromise({
        try: () => readFile(join(dirname(serverFile), UI_FILE), 'utf8'),
        catch: (cause) => new BuildFailed({ message: String(cause) }),
      }),
  })),
);
