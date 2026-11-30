import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Action, Stage } from 'alchemy';
import { R2 } from '@alchemy.run/cloudflare';
import * as Output from 'alchemy/Output';
import { Effect, Schema } from 'effect';
import { belowMinimum } from '@kestack/connect/heartbeat';
import { ReleaseLog } from '@kestack/connect/release-log';
import { catalogEntryOf, releaseFileKey } from '../src/server/index.ts';
import { where } from './stage.ts';

const PLUGINS = fileURLToPath(new URL('../../plugins/', import.meta.url));

const CONNECT_PACKAGE = new URL(
  '../../ke-connect/package.json',
  import.meta.url,
);

const IMMUTABLE = 'public, max-age=31536000, immutable';

const ConnectPackage = Schema.Struct({
  version: Schema.String,
  minConnect: Schema.optional(Schema.String),
});

interface Offered {
  readonly log: ReleaseLog;
  readonly file: string;
}

const readJson = <T, E>(schema: Schema.Codec<T, E>, file: string): T =>
  Schema.decodeUnknownSync(Schema.fromJsonString(schema))(
    readFileSync(file, 'utf8'),
  );

const bundleFile = (name: string) => join(PLUGINS, name, 'dist', `${name}.mjs`);

const offeredFrom = (folder: string): Offered => {
  const log = readJson(ReleaseLog, join(PLUGINS, folder, 'releases.json'));
  if (log.name !== folder)
    throw new Error(
      `${folder}/releases.json names the Plugin ${log.name}, not its folder's name`,
    );
  return { log, file: bundleFile(folder) };
};

const offered = (): ReadonlyArray<Offered> =>
  existsSync(PLUGINS)
    ? readdirSync(PLUGINS)
        .filter((name) => existsSync(join(PLUGINS, name, 'releases.json')))
        .map(offeredFrom)
    : [];

const sha256 = (file: string) =>
  createHash('sha256').update(readFileSync(file)).digest('hex');

export const ReleaseFiles = R2.Bucket(
  'ReleaseFiles',
  Effect.gen(function* () {
    const stage = yield* Stage;
    return {
      name: `connect-releases-${stage}`,
      forceDestroy: stage !== 'prod',
    };
  }),
);

const PublishRelease = Action(
  'PublishRelease',
  Effect.gen(function* () {
    const bucket = yield* R2.ReadWriteBucket(yield* ReleaseFiles);
    return Effect.fn(function* ({
      key,
      file,
    }: {
      readonly key: string;
      readonly file: string;
    }) {
      if ((yield* bucket.head(key)) === null)
        yield* bucket.put(key, readFileSync(file), {
          httpMetadata: {
            contentType: 'text/javascript; charset=utf-8',
            cacheControl: IMMUTABLE,
          },
        });
      return key;
    });
  }).pipe(Effect.provide(R2.ReadWriteBucketLocal)),
);

const whyUnpublishable = (name: string, hash: string, file: string) =>
  !existsSync(file)
    ? `${file} is missing: build the ${name} Plugin before deploying`
    : sha256(file) !== hash
      ? `${file} is not the latest Release in its releases.json, ${hash}`
      : null;

const published = (origin: string, { log, file }: Offered, dev: boolean) =>
  Effect.gen(function* () {
    const offer = catalogEntryOf(log, origin);
    const entry = [log.name, offer] as const;
    const why = whyUnpublishable(log.name, offer.hash, file);
    if (why !== null && dev) {
      yield* Effect.logWarning(
        `${why}. Offered unpublished: ke-connect runs it from source under dev:real.`,
      );
      return Output.literal(entry);
    }
    if (why !== null) return yield* Effect.die(new Error(why));
    const key = yield* PublishRelease(`PublishRelease-${log.name}`, {
      key: releaseFileKey(log.name, offer.hash),
      file,
    });
    return Output.map(key, () => entry);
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
  const entries = yield* Effect.forEach(plugins, (plugin) =>
    published(origin, plugin, at.dev),
  );
  return Output.map(Output.all(...entries), (all) =>
    JSON.stringify(Object.fromEntries(all)),
  );
});

export const minConnect = Effect.suspend(() => {
  const pkg = readJson(ConnectPackage, fileURLToPath(CONNECT_PACKAGE));
  if (pkg.minConnect === undefined) return Effect.succeed('');
  return belowMinimum(pkg.version, pkg.minConnect)
    ? Effect.die(
        new Error(
          `The connect package's \`minConnect\`, ${pkg.minConnect}, is newer than its version, ${pkg.version}`,
        ),
      )
    : Effect.succeed(pkg.minConnect);
});
