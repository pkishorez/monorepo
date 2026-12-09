import { Clock, Effect, Layer, Schema } from 'effect';
import type { Principal } from '@kestack/auth-toolkit';
import type { Entity } from '@kestack/std-toolkit/core';
import { PACKAGE_FILE, PluginPackageJson } from '@kestack/connect-plugin';
import {
  isPagePluginName,
  ofPluginId,
  ownerTag,
  pluginId,
} from '@kestack/connect-plugin/page';
import { latestOf, type VersionLog } from '@kestack/connect-plugin/version-log';
import {
  type Bucket,
  cloudPackages,
  cloudTable,
  type CloudTable,
  ownPrefix,
  type OwnPluginRecord,
  type OwnVersionValue,
} from '../../../db/index.js';
import {
  type OwnPlugin,
  UPLOAD_LIMIT,
  UploadRefused,
} from '@kestack/connect/upload';
import { PluginNotFound } from '../../../rpc/app/contract/index.js';
import {
  Collection,
  type CollectionCalls,
  type CollectionEntries,
  type CollectionEntry,
  type Upload,
} from '../contract/index.js';
import { breaksIn, tablesOf } from './tables.js';
import {
  entryOf,
  pluginsOf,
  pluginsOn,
  ran,
  turnedOff,
  turnedOn,
} from './plugins.js';

export const OWN_PATH = '/own';

const KEEP = 2;

export const NAME_LIMIT = 51;

const trimmed = (origin: string) => origin.replace(/\/+$/, '');

export const ownUrl = (origin: string, owner: string) =>
  `${trimmed(origin)}${OWN_PATH}/${owner}`;

export const officialEntryOf = (
  log: VersionLog,
  origin: string,
  pkg: typeof PluginPackageJson.Type | null = null,
): CollectionEntry => {
  const { hash, line, minCli, about, mcp } = latestOf(log);
  return {
    hash,
    line,
    url: trimmed(origin),
    minCli,
    enabledByDefault: log.enabledByDefault,
    about,
    mcp,
    title: pkg?.title ?? log.name,
    uses: pkg?.uses ?? [],
    files: pkg?.files ?? {},
    owner: null,
  };
};

export const callsOver = (entries: CollectionEntries): CollectionCalls => ({
  plugins: pluginsOf(entries),
  entry: (plugin) => entryOf(entries, plugin),
  pluginsOn: (kept) => pluginsOn(entries, kept),
  turnOn: (kept, plugin) => turnedOn(entries, kept, plugin),
  turnOff: (kept, plugin) => turnedOff(entries, kept, plugin),
  run: (kept, plugin, running) => ran(entries, kept, plugin, running),
});

const latestOfOwn = (record: OwnPluginRecord) =>
  record.deletedAt === null ? (record.versions.at(-1) ?? null) : null;

const ownEntry = (
  origin: string,
  owner: string,
  version: OwnVersionValue,
): CollectionEntry => ({
  hash: version.hash,
  line: '',
  url: ownUrl(origin, owner),
  minCli: version.minCli,
  enabledByDefault: true,
  about: version.about,
  mcp: version.mcp,
  title: version.title,
  uses: version.uses,
  files: version.files,
  owner,
  fresh: version.fresh,
});

const refused = (why: string) => Effect.fail(new UploadRefused({ why }));

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export interface CollectionOptions {
  readonly official: CollectionEntries;
  readonly origin: string;
  readonly packages?: Bucket;
}

const make = (options: CollectionOptions) =>
  Effect.gen(function* () {
    const table = yield* Effect.context<CloudTable>();
    const over = <A, E>(effect: Effect.Effect<A, E, CloudTable>) =>
      Effect.provideContext(effect, table);

    const owner = (principal: Principal) =>
      Effect.promise(() => ownerTag(principal.user.id));

    const recordsOf = (userId: string) =>
      Effect.gen(function* () {
        const found: Array<Entity<OwnPluginRecord>> = [];
        let after: Entity<OwnPluginRecord> | undefined;
        while (true) {
          const { items, hasMore } = yield* cloudTable.ownPlugins.query(
            'primary',
            { pk: { userId }, '>=': null },
            after === undefined ? {} : { after },
          );
          found.push(...items);
          after = items.at(-1);
          if (!hasMore || after === undefined) return found;
        }
      }).pipe(Effect.orDie);

    const live = (userId: string) =>
      Effect.map(recordsOf(userId), (records) =>
        records
          .map(({ value }) => value)
          .flatMap((record) => {
            const latest = latestOfOwn(record);
            return latest === null ? [] : [{ record, latest }];
          }),
      );

    const of = (principal: Principal) =>
      Effect.gen(function* () {
        const tag = yield* owner(principal);
        const own = yield* live(principal.user.id);
        const entries: Record<string, CollectionEntry> = {
          ...options.official,
        };
        for (const { record, latest } of own)
          entries[pluginId(record.name, tag)] = ownEntry(
            options.origin,
            tag,
            latest,
          );
        return callsOver(entries);
      });

    const yours = (principal: Principal) =>
      Effect.gen(function* () {
        const tag = yield* owner(principal);
        const own = yield* live(principal.user.id);
        return own
          .map(({ record, latest }): OwnPlugin => ({
            name: record.name,
            id: pluginId(record.name, tag),
            fresh: latest.fresh,
            title: latest.title,
            about: latest.about,
            hash: latest.hash,
            owner: tag,
            uploadedAt: latest.uploadedAt,
          }))
          .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      });

    const upload = (principal: Principal, given: Upload) =>
      Effect.gen(function* () {
        if (options.packages === undefined)
          return yield* refused('This Cloud keeps no Plugin files');
        const size = Object.values(given.files).reduce(
          (total, file) => total + file.byteLength,
          0,
        );
        if (size > UPLOAD_LIMIT)
          return yield* refused(
            `It is ${megabytes(size)}, and a Version may be at most ${megabytes(UPLOAD_LIMIT)}`,
          );
        const manifest = given.files[PACKAGE_FILE];
        if (manifest === undefined)
          return yield* refused(`It has no ${PACKAGE_FILE}`);
        const pkg = yield* Schema.decodeUnknownEffect(PluginPackageJson)(
          new TextDecoder().decode(manifest),
        ).pipe(
          Effect.mapError(
            () =>
              new UploadRefused({ why: `Its ${PACKAGE_FILE} cannot be read` }),
          ),
        );
        const name = pkg.name;
        if (!isPagePluginName(name))
          return yield* refused(`"${name}" cannot name a Plugin`);
        if (name.length > NAME_LIMIT)
          return yield* refused(
            `"${name}" is longer than ${NAME_LIMIT} characters`,
          );
        if (Object.hasOwn(options.official, name))
          return yield* refused(
            `"${name}" is an Official Plugin's name; name yours another way`,
          );
        const tables = yield* tablesOf(given.files);
        const userId = principal.user.id;
        const existing = yield* Effect.orDie(
          cloudTable.ownPlugins.get({ userId, name }),
        );
        const seen = existing?.value.tablesSeen ?? [];
        const breaks = yield* breaksIn(seen, tables.snapshots);
        if (breaks.length > 0 && !given.force)
          return yield* refused(
            `It cannot read the data an earlier Version stored: ${breaks.join('; ')}`,
          );
        const fresh = breaks.length > 0;
        const tag = yield* owner(principal);
        const packages = cloudPackages(options.packages, ownPrefix(tag));
        const published = yield* packages.publish(given.files).pipe(
          Effect.catchTags({
            PackageInvalid: ({ why }) => refused(`It is not a Plugin: ${why}`),
            BucketFailed: () =>
              refused('Its files could not be kept; try again'),
          }),
        );
        const uploadedAt = yield* Clock.currentTimeMillis;
        const version: OwnVersionValue = {
          hash: published.hash,
          title: pkg.title ?? name,
          about: pkg.about,
          mcp: pkg.mcp,
          minCli: pkg.minCli,
          uses: pkg.uses ?? [],
          files: pkg.files,
          tables: tables.text,
          uploadedAt,
          fresh,
        };
        const before =
          existing === null || existing.value.deletedAt !== null
            ? []
            : existing.value.versions;
        const same = before.at(-1)?.hash === version.hash;
        const versions = same
          ? before
          : [...before.filter((each) => each.hash !== version.hash), version];
        const kept = versions.slice(-KEEP);
        const tablesSeen =
          tables.text === null
            ? seen
            : fresh
              ? [tables.text]
              : [...new Set([...seen, tables.text])];
        if (existing === null)
          yield* Effect.orDie(
            cloudTable.ownPlugins.insert({
              userId,
              name,
              versions: kept,
              deletedAt: null,
              tablesSeen,
            }),
          );
        else
          yield* Effect.orDie(
            cloudTable.ownPlugins.getAndUpdate({ userId, name }, () => ({
              versions: kept,
              deletedAt: null,
              tablesSeen,
            })),
          );
        const keptHashes = new Set(kept.map((each) => each.hash));
        for (const dropped of versions)
          if (!keptHashes.has(dropped.hash))
            yield* Effect.ignore(packages.remove(dropped.hash));
        return {
          name,
          id: pluginId(name, tag),
          hash: version.hash,
          owner: tag,
          fresh,
        };
      });

    const remove = (principal: Principal, asked: string) =>
      Effect.gen(function* () {
        const tag = yield* owner(principal);
        const found = ofPluginId(asked);
        const name =
          found === null || (found.owner !== null && found.owner !== tag)
            ? null
            : found.plugin;
        if (name === null) return yield* new PluginNotFound({ name: asked });
        const userId = principal.user.id;
        const existing = yield* Effect.orDie(
          cloudTable.ownPlugins.get({ userId, name }),
        );
        if (existing === null || existing.value.deletedAt !== null)
          return yield* new PluginNotFound({ name: asked });
        const deletedAt = yield* Clock.currentTimeMillis;
        yield* Effect.orDie(
          cloudTable.ownPlugins.getAndUpdate({ userId, name }, () => ({
            deletedAt,
          })),
        );
        if (options.packages === undefined) return;
        const packages = cloudPackages(options.packages, ownPrefix(tag));
        for (const version of existing.value.versions)
          yield* Effect.ignore(packages.remove(version.hash));
      });

    return Collection.of({
      of: (principal) => over(of(principal)),
      owner,
      yours: (principal) => over(yours(principal)),
      upload: (principal, given) => over(upload(principal, given)),
      remove: (principal, name) => over(remove(principal, name)),
    });
  });

export const collectionOver = <E, R>(
  table: Layer.Layer<CloudTable, E, R>,
  options: CollectionOptions,
) => Layer.effect(Collection, make(options)).pipe(Layer.provide(table));
