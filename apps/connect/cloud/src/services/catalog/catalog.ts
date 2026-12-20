import { Context, Effect, Layer, Option, Schema } from 'effect';
import type { AppManifest } from '@kestack/connect-contracts/cloud/for-connect-ui';

const Versions = Schema.Record(Schema.String, Schema.String);

const Manifest = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.String,
  description: Schema.String,
  version: Schema.String,
  needs: Versions,
  sha256: Versions,
});

const CONTENT_TYPES = {
  'app.json': 'application/json',
  'server.mjs': 'text/javascript',
  'ui.mjs': 'text/javascript',
} as const;

const MANIFEST: AppFileName = 'app.json';
const ROOT = 'apps/';

export interface AppsBucket {
  readonly list: (options: {
    readonly prefix: string;
    readonly cursor?: string;
  }) => Promise<{
    readonly objects: ReadonlyArray<{ readonly key: string }>;
    readonly truncated: boolean;
    readonly cursor?: string;
  }>;
  readonly get: (key: string) => Promise<{
    readonly body: ReadableStream;
    readonly text: () => Promise<string>;
  } | null>;
}

export class Catalog extends Context.Service<
  Catalog,
  {
    readonly apps: Effect.Effect<ReadonlyArray<CatalogApp>>;
    readonly app: (
      id: string,
      version: string,
    ) => Effect.Effect<AppManifest | null>;
    readonly file: (
      id: string,
      version: string,
      name: string,
    ) => Effect.Effect<AppFile | null>;
    readonly url: (id: string, version: string, name: AppFileName) => string;
  }
>()('Cloud/service/Catalog') {}

const keyFor = (id: string, version: string, name: string) =>
  `${ROOT}${id}/${version}/${name}`;

const isAppFileName = (name: string): name is AppFileName =>
  Object.hasOwn(CONTENT_TYPES, name);

const numbers = (version: string) =>
  version.split(/[.-]/).map((part) => Number.parseInt(part, 10) || 0);

const byNewest = (a: AppManifest, b: AppManifest) => {
  const [left, right] = [numbers(a.version), numbers(b.version)];
  const at = left.findIndex((part, index) => part !== (right[index] ?? 0));
  return at === -1 ? right.length - left.length : right[at]! - left[at]!;
};

const fromBucket = <A>(work: () => Promise<A>) =>
  Effect.orDie(Effect.tryPromise(work));

const everyKey = (bucket: AppsBucket) =>
  Effect.gen(function* () {
    const keys: Array<string> = [];
    let cursor: string | undefined;
    do {
      const page = yield* fromBucket(() =>
        bucket.list(
          cursor === undefined ? { prefix: ROOT } : { prefix: ROOT, cursor },
        ),
      );
      keys.push(...page.objects.map(({ key }) => key));
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor !== undefined);
    return keys;
  });

const readManifest = (bucket: AppsBucket, key: string) =>
  Effect.gen(function* () {
    const object = yield* fromBucket(() => bucket.get(key));
    if (object === null) return Option.none();
    const text = yield* fromBucket(() => object.text());
    const manifest = yield* Schema.decodeUnknownEffect(
      Schema.fromJsonString(Manifest),
    )(text).pipe(Effect.option);
    if (Option.isNone(manifest)) {
      yield* Effect.logWarning(`${key} is not an App's manifest`);
      return Option.none();
    }
    const { id, version } = manifest.value;
    if (keyFor(id, version, MANIFEST) === key) return manifest;
    yield* Effect.logWarning(`${key} says it is ${id} ${version}`);
    return Option.none();
  });

export const catalogLayer = (bucket: AppsBucket, site: string) =>
  Layer.succeed(Catalog)({
    apps: Effect.gen(function* () {
      const keys = (yield* everyKey(bucket)).filter((key) =>
        key.endsWith(`/${MANIFEST}`),
      );
      const manifests = (yield* Effect.forEach(keys, (key) =>
        readManifest(bucket, key),
      )).flatMap((manifest) => Option.toArray(manifest));
      const ids = [...new Set(manifests.map(({ id }) => id))].sort();
      return ids.map((id) => ({
        id,
        versions: manifests
          .filter((manifest) => manifest.id === id)
          .sort(byNewest),
      }));
    }),
    app: (id, version) =>
      Effect.map(
        readManifest(bucket, keyFor(id, version, MANIFEST)),
        Option.getOrNull,
      ),
    file: (id, version, name) =>
      Effect.gen(function* () {
        if (!isAppFileName(name)) return null;
        const object = yield* fromBucket(() =>
          bucket.get(keyFor(id, version, name)),
        );
        return object === null
          ? null
          : { body: object.body, contentType: CONTENT_TYPES[name] };
      }),
    url: (id, version, name) =>
      new URL(`/${keyFor(id, version, name)}`, site).href,
  });

export interface CatalogApp {
  readonly id: string;
  readonly versions: ReadonlyArray<AppManifest>;
}

export interface AppFile {
  readonly body: ReadableStream;
  readonly contentType: string;
}

export type AppFileName = keyof typeof CONTENT_TYPES;
