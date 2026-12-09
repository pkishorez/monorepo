import { Layer } from 'effect';
import type { PluginPackage } from '@kestack/connect-plugin';
import { latestOf, type ReleaseLog } from '@kestack/connect-plugin/release-log';
import {
  Catalog,
  type CatalogEntries,
  type CatalogEntry,
} from '../contract/index.js';
import {
  added,
  entryOf,
  instancesOn,
  pluginsOf,
  ran,
  removed,
} from './instances.js';

export const catalogEntryOf = (
  log: ReleaseLog,
  origin: string,
  pkg: PluginPackage | null = null,
): CatalogEntry => {
  const { hash, line, minConnect, about, mcp } = latestOf(log);
  return {
    hash,
    line,
    url: origin.replace(/\/+$/, ''),
    minConnect,
    enabledByDefault: log.enabledByDefault,
    about,
    mcp,
    title: pkg?.title ?? log.name,
    uses: pkg?.uses ?? [],
    files: pkg?.files ?? {},
  };
};

export const catalogLayer = (options: { readonly catalog: CatalogEntries }) => {
  const { catalog } = options;
  return Layer.succeed(
    Catalog,
    Catalog.of({
      plugins: pluginsOf(catalog),
      entry: (plugin) => entryOf(catalog, plugin),
      instancesOn: (kept) => instancesOn(catalog, kept),
      add: (kept, instance) => added(catalog, kept, instance),
      remove: (kept, at) => removed(catalog, kept, at),
      run: (kept, at, running) => ran(catalog, kept, at, running),
    }),
  );
};
