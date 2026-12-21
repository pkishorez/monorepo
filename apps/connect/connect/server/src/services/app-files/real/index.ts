import { Effect, Layer, Schema } from 'effect';
import { Downloads, Folder } from '@kestack/cli-platform';
import {
  AppId,
  AppManifest,
  AppVersion,
} from '@kestack/connect-contracts/cloud/for-connect-server';
import { AppFiles, AppFilesFailed } from '../contract/index.ts';

const APPS = 'apps';
const DATA = 'data';

const failed = <A, R>(
  work: Effect.Effect<A, { readonly message: string }, R>,
) => Effect.mapError(work, ({ message }) => new AppFilesFailed({ message }));

const isAppId = Schema.is(AppId);
const isAppVersion = Schema.is(AppVersion);

const plain = <A>(
  { id, version }: { readonly id: string; readonly version?: string },
  work: Effect.Effect<A, AppFilesFailed>,
) =>
  isAppId(id) && (version === undefined || isAppVersion(version))
    ? work
    : Effect.fail(
        new AppFilesFailed({
          message: `${id} ${version ?? ''} is not a plain App id and version, so it has no folder`,
        }),
      );

export const appFilesLayer = Layer.effect(AppFiles)(
  Effect.gen(function* () {
    const folder = yield* Folder;
    const downloads = yield* Downloads;
    const versionFolder = (id: string, version: string) =>
      `${APPS}/${id}/${version}`;
    const listed = (name: string) => failed(folder.list(name));
    return {
      install: ({ id, version, manifest, server }) =>
        plain(
          { id, version },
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
        ),
      dataFolder: (id) =>
        plain({ id }, failed(folder.directory(`${APPS}/${id}/${DATA}`))),
      scan: Effect.gen(function* () {
        const found = yield* Effect.forEach(
          (yield* listed(APPS)).filter(isAppId),
          (id) =>
            Effect.map(listed(`${APPS}/${id}`), (names) => ({ id, names })),
        );
        return {
          withData: found
            .filter(({ names }) => names.includes(DATA))
            .map(({ id }) => id),
          versions: found.flatMap(({ id, names }) =>
            names.filter(isAppVersion).map((version) => ({ id, version })),
          ),
        };
      }),
      removeData: (id) =>
        plain({ id }, failed(folder.remove(`${APPS}/${id}/${DATA}`))),
      removeVersion: ({ id, version }) =>
        plain(
          { id, version },
          failed(folder.remove(versionFolder(id, version))),
        ),
    };
  }),
);
