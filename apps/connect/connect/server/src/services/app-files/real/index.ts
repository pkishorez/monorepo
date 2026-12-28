import { Effect, Layer, RcMap, Schema, Semaphore } from 'effect';
import { Downloads, Folder } from '@kestack/cli-platform';
import {
  AppId,
  WantedApp,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';
import { Builds } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { AppFiles, AppFilesFailed } from '../contract/index.ts';

const DATA = 'data';
const BUILDS = 'builds.json';

const KeptBuilds = {
  schema: Builds,
  default: { current: null, buildsWith: null, problem: null, history: [] },
};

const RememberedApps = {
  schema: Schema.Struct({ apps: Schema.NullOr(Schema.Array(WantedApp)) }),
  default: { apps: null },
};

const failed = <A, R>(
  work: Effect.Effect<A, { readonly message: string }, R>,
) => Effect.mapError(work, ({ message }) => new AppFilesFailed({ message }));

const isAppId = Schema.is(AppId);
const isSha256 = (name: string) => /^[0-9a-f]{64}$/.test(name);

const plain = <A>(
  { id, sha256 }: { readonly id: string; readonly sha256?: string },
  work: Effect.Effect<A, AppFilesFailed>,
) =>
  isAppId(id) && (sha256 === undefined || isSha256(sha256))
    ? work
    : Effect.fail(
        new AppFilesFailed({
          message: `${id} ${sha256 ?? ''} is not a plain App id and SHA-256, so it has no folder`,
        }),
      );

export const appFilesLayer = (userFolder: string) =>
  Layer.effect(AppFiles)(
    Effect.gen(function* () {
      const folder = yield* Folder;
      const downloads = yield* Downloads;
      const apps = `${userFolder}/apps`;
      const remembered = folder.json(`${userFolder}/apps.json`, RememberedApps);
      const serverFolder = (id: string, sha256: string) =>
        `${apps}/${id}/${sha256}`;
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
        install: ({ id, server: { url, sha256 } }) => {
          const file = `${serverFolder(id, sha256)}/server.mjs`;
          return plain(
            { id, sha256 },
            url === null
              ? failed(folder.path(file))
              : failed(downloads.getAt({ name: id, url, sha256 }, file)),
          );
        },
        folderFor: (id) =>
          plain({ id }, failed(folder.directory(`${apps}/${id}`))),
        builds: (id) =>
          plain(
            { id },
            failed(folder.json(`${apps}/${id}/${BUILDS}`, KeptBuilds).get),
          ),
        keepBuilds: (id, builds) =>
          plain(
            { id },
            Effect.asVoid(
              failed(
                folder.json(`${apps}/${id}/${BUILDS}`, KeptBuilds).set(builds),
              ),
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
            servers: found.flatMap(({ id, names }) =>
              names.filter(isSha256).map((sha256) => ({ id, sha256 })),
            ),
          };
        }),
        removeData: (id) =>
          plain(
            { id },
            Effect.scoped(
              Effect.andThen(
                holdData(id),
                failed(
                  Effect.andThen(
                    folder.remove(`${apps}/${id}/${DATA}`),
                    folder.remove(`${apps}/${id}/${BUILDS}`),
                  ),
                ),
              ),
            ),
          ),
        removeServer: ({ id, sha256 }) =>
          plain(
            { id, sha256 },
            failed(folder.remove(serverFolder(id, sha256))),
          ),
      };
    }),
  );
