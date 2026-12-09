import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Action, Stage } from 'alchemy';
import type { RuntimeContext } from 'alchemy/RuntimeContext';
import { R2 } from '@alchemy.run/cloudflare';
import * as Output from 'alchemy/Output';
import { Effect, Schema, Stream } from 'effect';
import { PACKAGE_FILE, PluginPackage } from '@kestack/connect-plugin';
import {
  belowMinimum,
  latestOf,
  ReleaseLog,
} from '@kestack/connect-plugin/release-log';
import {
  type Bucket,
  BucketFailed,
  cloudRegistry,
} from '@kestack/connect-registry/bucket';
import { catalogEntryOf } from '../src/server/index.ts';
import { where } from './stage.ts';

const PLUGINS = fileURLToPath(new URL('../../plugins/', import.meta.url));

const CONNECT_PACKAGE = new URL('../../cli/package.json', import.meta.url);

const KEPT_RELEASES = 2;

const ConnectPackage = Schema.Struct({
  version: Schema.String,
  minConnect: Schema.optional(Schema.String),
});

interface Offered {
  readonly log: ReleaseLog;
  readonly folder: string;
}

interface ToPublish {
  readonly name: string;
  readonly hash: string;
}

const readJson = <T, E>(schema: Schema.Codec<T, E>, file: string): T =>
  Schema.decodeUnknownSync(Schema.fromJsonString(schema))(
    readFileSync(file, 'utf8'),
  );

const packageFolder = (name: string) => join(PLUGINS, name, 'dist', 'package');

const offeredFrom = (folder: string): Offered => {
  const log = readJson(ReleaseLog, join(PLUGINS, folder, 'releases.json'));
  if (log.name !== folder)
    throw new Error(
      `${folder}/releases.json names the Plugin ${log.name}, not its folder's name`,
    );
  return { log, folder: packageFolder(folder) };
};

const offered = (): ReadonlyArray<Offered> =>
  existsSync(PLUGINS)
    ? readdirSync(PLUGINS)
        .filter((name) => existsSync(join(PLUGINS, name, 'releases.json')))
        .map(offeredFrom)
    : [];

const sha256 = (file: string) =>
  createHash('sha256').update(readFileSync(file)).digest('hex');

const filesIn = (folder: string): Record<string, Uint8Array> =>
  Object.fromEntries(
    readdirSync(folder).map((file) => [
      file,
      new Uint8Array(readFileSync(join(folder, file))),
    ]),
  );

const failedAt =
  (key: string) =>
  (error: { readonly message: string }): BucketFailed =>
    new BucketFailed({ key, message: error.message });

const bucketOver = (r2: R2.ReadWriteBucketClient): Bucket<RuntimeContext> => ({
  get: (key) =>
    r2.get(key).pipe(
      Effect.map((found) =>
        found === null
          ? null
          : {
              size: found.size,
              body: () => found.readable ?? Stream.toReadableStream(found.body),
              bytes: () => found.bytes().pipe(Effect.mapError(failedAt(key))),
            },
      ),
      Effect.mapError(failedAt(key)),
    ),
  head: (key) =>
    r2.head(key).pipe(
      Effect.map((found) => found !== null),
      Effect.mapError(failedAt(key)),
    ),
  put: (key, bytes, meta) =>
    r2
      .put(key, bytes, { httpMetadata: { ...meta } })
      .pipe(Effect.asVoid, Effect.mapError(failedAt(key))),
  list: (prefix, cursor) =>
    r2.list(cursor === null ? { prefix } : { prefix, cursor }).pipe(
      Effect.map((page) => ({
        keys: page.objects.map((object) => object.key),
        cursor: page.truncated ? page.cursor : null,
      })),
      Effect.mapError(failedAt(prefix)),
    ),
  delete: (keys) =>
    keys.length === 0
      ? Effect.void
      : r2.delete([...keys]).pipe(Effect.mapError(failedAt(keys[0]!))),
});

export const PluginPackages = R2.Bucket(
  'PluginPackages',
  Effect.gen(function* () {
    const stage = yield* Stage;
    return {
      name: `connect-packages-${stage}`,
      forceDestroy: stage !== 'prod',
    };
  }),
);

const PublishPackages = Action(
  'PublishPackages',
  Effect.gen(function* () {
    const registry = cloudRegistry(
      bucketOver(yield* R2.ReadWriteBucket(yield* PluginPackages)),
    );
    return Effect.fn(function* ({
      packages,
      keep,
    }: {
      readonly packages: ReadonlyArray<ToPublish>;
      readonly keep: ReadonlyArray<string>;
    }) {
      const published = yield* Effect.forEach(packages, ({ name, hash }) =>
        Effect.gen(function* () {
          const done = yield* registry.publish(filesIn(packageFolder(name)));
          if (done.hash !== hash)
            return yield* Effect.die(
              new Error(
                `The ${name} Package published as ${done.hash}, not its latest Release, ${hash}`,
              ),
            );
          return done;
        }),
      );
      yield* registry.writeIndex(published.map(({ listing }) => listing));
      const pruned = yield* registry.prune(keep);
      return {
        published: published.map(({ hash }) => hash),
        pruned,
      };
    });
  }).pipe(Effect.provide(R2.ReadWriteBucketLocal)),
);

const whyUnpublishable = (name: string, hash: string, folder: string) => {
  const manifest = join(folder, PACKAGE_FILE);
  return !existsSync(manifest)
    ? `${manifest} is missing: build the ${name} Plugin before deploying`
    : sha256(manifest) !== hash
      ? `The ${name} Package in ${folder} is not the latest Release in its releases.json, ${hash}`
      : null;
};

const packageOf = ({ log, folder }: Offered) => {
  const manifest = join(folder, PACKAGE_FILE);
  return existsSync(manifest) && sha256(manifest) === latestOf(log).hash
    ? readJson(PluginPackage, manifest)
    : null;
};

const keptOf = ({ log }: Offered) =>
  log.releases.slice(-KEPT_RELEASES).map(({ hash }) => hash);

const publishable = (plugin: Offered, dev: boolean) =>
  Effect.gen(function* () {
    const { name } = plugin.log;
    const { hash } = latestOf(plugin.log);
    const why = whyUnpublishable(name, hash, plugin.folder);
    if (why === null) return [{ name, hash }];
    if (!dev) return yield* Effect.die(new Error(why));
    yield* Effect.logWarning(
      `${why}. Offered unpublished: ke-connect runs it from source under dev:real.`,
    );
    return [];
  });

export const catalog = Effect.gen(function* () {
  const plugins = offered();
  if (plugins.length === 0) return '{}';
  const at = yield* where;
  const origin = at.url();
  if (origin === undefined)
    return yield* Effect.die(
      new Error(
        `Stage ${at.stage} has no URL, so no Connection could download its Plugins: deploy prod, demo or a pull request's prN, or run \`alchemy dev\``,
      ),
    );
  const packages = (yield* Effect.forEach(plugins, (plugin) =>
    publishable(plugin, at.dev),
  )).flat();
  const published = yield* PublishPackages({
    packages,
    keep: [...new Set(plugins.flatMap(keptOf))].sort(),
  });
  const entries = Object.fromEntries(
    plugins.map((plugin) => [
      plugin.log.name,
      catalogEntryOf(plugin.log, origin, packageOf(plugin)),
    ]),
  );
  return Output.map(published, () => JSON.stringify(entries));
});

export const minConnect = Effect.gen(function* () {
  const pkg = readJson(ConnectPackage, fileURLToPath(CONNECT_PACKAGE));
  if (pkg.minConnect === undefined) return '';
  if (!belowMinimum(pkg.version, pkg.minConnect)) return pkg.minConnect;
  const at = yield* where;
  const unreleased = `The connect package's \`minConnect\`, ${pkg.minConnect}, is newer than its version, ${pkg.version}`;
  if (at.stage === 'prod') return yield* Effect.die(new Error(unreleased));
  yield* Effect.logWarning(
    `${unreleased}: until that ke-connect is released, stage ${at.stage} answers every ke-connect.`,
  );
  return '';
});
