import { Layer } from 'effect';
import type { PluginPackage } from '@kestack/connect-plugin';
import { latestOf, type VersionLog } from '@kestack/connect-plugin/version-log';
import {
  Catalog,
  type CatalogEntries,
  type CatalogEntry,
} from '../contract/index.js';
import {
  entryOf,
  pluginsOf,
  pluginsOn,
  ran,
  turnedOff,
  turnedOn,
} from './plugins.js';

export const catalogEntryOf = (
  log: VersionLog,
  origin: string,
  pkg: PluginPackage | null = null,
): CatalogEntry => {
  const { hash, line, minCli, about, mcp } = latestOf(log);
  return {
    hash,
    line,
    url: origin.replace(/\/+$/, ''),
    minCli,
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
      pluginsOn: (kept) => pluginsOn(catalog, kept),
      turnOn: (kept, plugin) => turnedOn(catalog, kept, plugin),
      turnOff: (kept, plugin) => turnedOff(catalog, kept, plugin),
      run: (kept, plugin, running) => ran(catalog, kept, plugin, running),
    }),
  );
};
