import { Effect, Layer } from 'effect';
import { Downloads, Folder } from '@kestack/cli-platform';
import { AppManifest } from '@kestack/connect-contracts/cloud/for-connect-server';
import { AppFiles, AppFilesFailed } from '../contract/index.ts';

const APPS = 'apps';
const DATA = 'data';

const failed = <A, R>(
  work: Effect.Effect<A, { readonly message: string }, R>,
) => Effect.mapError(work, ({ message }) => new AppFilesFailed({ message }));

export const appFilesLayer = Layer.effect(AppFiles)(
  Effect.gen(function* () {
    const folder = yield* Folder;
    const downloads = yield* Downloads;
    const versionFolder = (id: string, version: string) =>
      `${APPS}/${id}/${version}`;
    const listed = (name: string) => failed(folder.list(name));
    return {
      install: ({ id, version, manifest, server }) =>
        failed(
          Effect.gen(function* () {
            const at = versionFolder(id, version);
            const file = yield* downloads.getAt(
              { name: `${id}-${version}`, ...server },
              `${at}/server.mjs`,
            );
            yield* folder
              .json(`${at}/app.json`, {
                schema: AppManifest,
                default: manifest,
              })
              .set(manifest);
            return file;
          }),
        ),
      dataFolder: (id) => failed(folder.directory(`${APPS}/${id}/${DATA}`)),
      scan: Effect.gen(function* () {
        const found = yield* Effect.forEach(yield* listed(APPS), (id) =>
          Effect.map(listed(`${APPS}/${id}`), (names) => ({ id, names })),
        );
        return {
          withData: found
            .filter(({ names }) => names.includes(DATA))
            .map(({ id }) => id),
          versions: found.flatMap(({ id, names }) =>
            names
              .filter((name) => name !== DATA)
              .map((version) => ({ id, version })),
          ),
        };
      }),
      removeData: (id) => failed(folder.remove(`${APPS}/${id}/${DATA}`)),
      removeVersion: ({ id, version }) =>
        failed(folder.remove(versionFolder(id, version))),
    };
  }),
);
