import { Effect, Layer, RcMap, Schema, Semaphore } from 'effect';
import { Downloads, Folder } from '@kestack/cli-platform';
import {
  AppId,
  AppVersion,
  WantedApp,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';
import { AppFiles, AppFilesFailed } from '../contract/index.ts';

const DATA = 'data';

const RememberedApps = {
  schema: Schema.Struct({ apps: Schema.NullOr(Schema.Array(WantedApp)) }),
  default: { apps: null },
};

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

export const appFilesLayer = (userFolder: string) =>
  Layer.effect(AppFiles)(
    Effect.gen(function* () {
      const folder = yield* Folder;
      const downloads = yield* Downloads;
      const apps = `${userFolder}/apps`;
      const remembered = folder.json(`${userFolder}/apps.json`, RememberedApps);
      const versionFolder = (id: string, version: string) =>
        `${apps}/${id}/${version}`;
      const dataLocks = yield* RcMap.make({
        lookup: (_id: string) => Semaphore.make(1),
      });
      const holdData = (id: string) =>
        Effect.flatMap(RcMap.get(dataLocks, id), (lock) =>
          Effect.asVoid(lock.takeScoped(1)),
        );
      const listed = (name: string) => failed(folder.list(name));
      return {
        remembered: Effect.map(failed(remembered.get), ({ apps }) => apps),
        remember: (apps) => Effect.asVoid(failed(remembered.set({ apps }))),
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
                yield* downloads.getAt(
                  { name: `${id}-${version}-manifest`, ...manifest },
                  `${at}/app.json`,
                );
                return file;
              }),
            ),
          ),
        holdData,
        dataFolder: (id) =>
          plain({ id }, failed(folder.directory(`${apps}/${id}/${DATA}`))),
        scan: Effect.gen(function* () {
          const found = yield* Effect.forEach(
            (yield* listed(apps)).filter(isAppId),
            (id) =>
              Effect.map(listed(`${apps}/${id}`), (names) => ({ id, names })),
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
          plain(
            { id },
            Effect.scoped(
              Effect.andThen(
                holdData(id),
                failed(folder.remove(`${apps}/${id}/${DATA}`)),
              ),
            ),
          ),
        removeVersion: ({ id, version }) =>
          plain(
            { id, version },
            failed(folder.remove(versionFolder(id, version))),
          ),
      };
    }),
  );
