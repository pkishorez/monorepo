import { Context } from 'effect';
import type { Result } from 'effect';
import type { Runner } from '@kestack/connect/heartbeat';
import type { PackageFiles, PluginUses } from '@kestack/connect-plugin';
import type {
  CatalogPlugin,
  PluginNotFound,
  PluginOff,
} from '../../../rpc/app/contract/index.js';
import type {
  KeptPlugin,
  KeptPlugins,
} from '../../connections/contract/index.js';

export class Catalog extends Context.Service<Catalog, CatalogCalls>()(
  'ConnectCloud/server/Catalog',
) {}

export interface CatalogEntry {
  readonly hash: string;
  readonly line?: string;
  readonly url: string;
  readonly minCli: string;
  readonly enabledByDefault: boolean;
  readonly about: string;
  readonly mcp: boolean;
  readonly title?: string;
  readonly uses?: PluginUses;
  readonly files?: PackageFiles;
}
export type CatalogEntries = Readonly<Record<string, CatalogEntry>>;
export interface OfferedPlugin extends KeptPlugin {
  readonly entry: CatalogEntry;
}
export interface TurnedOn {
  readonly plugin: string;
  readonly runner: Runner;
}
export type Changed<E> = Result.Result<KeptPlugins, E>;
export interface CatalogCalls {
  readonly plugins: ReadonlyArray<CatalogPlugin>;
  readonly entry: (plugin: string) => CatalogEntry | null;
  readonly pluginsOn: (kept: KeptPlugins) => ReadonlyArray<OfferedPlugin>;
  readonly turnOn: (
    kept: KeptPlugins,
    plugin: TurnedOn,
  ) => Changed<PluginNotFound>;
  readonly turnOff: (
    kept: KeptPlugins,
    plugin: string,
  ) => Changed<PluginNotFound | PluginOff>;
  readonly run: (
    kept: KeptPlugins,
    plugin: string,
    running: boolean,
  ) => Changed<PluginNotFound | PluginOff>;
}
