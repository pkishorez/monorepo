import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Effect, Layer, Stream } from 'effect';
import { Folder } from '@kestack/cli-platform';
import { UI_FILE } from '@kestack/connect-contracts/connect';
import { howToBuild, loginPath, readPackage } from '../../shared/index.ts';
import { Folders } from '../../folders/contract/index.ts';
import { BuildFailed, LocalApps, NotMade } from '../contract/index.ts';
import type { BuildSaid } from '../contract/index.ts';
import { createApp } from './create-app.ts';
import { findSdk } from './find-sdk.ts';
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

const NO_SDK =
  'The Connect SDK is not on this Computer yet: there is no connect-app command in a terminal';

const sdkHere = Effect.flatMap(loginPath, (path) => {
  const sdk = findSdk(path);
  return sdk === null
    ? Effect.fail(new NotMade({ message: NO_SDK }))
    : Effect.succeed(sdk);
});

const notMade = ({ message }: { readonly message: string }) =>
  new NotMade({ message });

export const nodeLocalAppsLayer = (sources: string) =>
  Layer.effect(LocalApps)(
    Effect.gen(function* () {
      const folder = yield* Folder;
      const { list } = yield* Folders;
      const here = Effect.mapError(folder.directory(sources), notMade);
      return {
        made: here.pipe(
          Effect.flatMap((path) => list(path, { hidden: false })),
          Effect.mapBoth({
            onFailure: notMade,
            onSuccess: ({ folders }) => folders,
          }),
        ),
        placeFor: (id) =>
          Effect.gen(function* () {
            yield* sdkHere;
            const place = join(yield* here, id);
            return existsSync(place)
              ? yield* new NotMade({
                  message: `There is already something in ${place}`,
                })
              : place;
          }),
        create: (app) =>
          Effect.gen(function* () {
            return yield* createApp(yield* here, app, yield* sdkHere);
          }),
        build: ({ folder, into }) =>
          Stream.unwrap(
            Effect.gen(function* () {
              const app = yield* appIn(folder);
              const path = yield* loginPath;
              const how = howToBuild(app, path);
              const chosen: BuildSaid = {
                _tag: 'Chosen',
                buildsWith: how.said,
              };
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
      };
    }),
  );
