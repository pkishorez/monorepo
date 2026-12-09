import { Context } from 'effect';
import type { Effect, Result } from 'effect';
import type { Principal } from '@kestack/auth-toolkit';
import type { Runner } from '@kestack/connect/heartbeat';
import type { PackageFiles, PluginUses } from '@kestack/connect-plugin';
import type {
  OwnPlugin,
  Uploaded,
  UploadRefused,
} from '@kestack/connect/upload';
import type {
  CollectionPlugin,
  PluginNotFound,
  PluginOff,
} from '../../../rpc/app/contract/index.js';
import type {
  KeptPlugin,
  KeptPlugins,
} from '../../connections/contract/index.js';

export class Collection extends Context.Service<
  Collection,
  CollectionService
>()('ConnectCloud/server/Collection') {}

export interface CollectionEntry {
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
  readonly owner?: string | null;
  readonly fresh?: boolean;
}
export type CollectionEntries = Readonly<Record<string, CollectionEntry>>;
export interface OfferedPlugin extends KeptPlugin {
  readonly entry: CollectionEntry;
}
export interface TurnedOn {
  readonly plugin: string;
  readonly runner: Runner;
}
export type Changed<E> = Result.Result<KeptPlugins, E>;
export interface CollectionCalls {
  readonly plugins: ReadonlyArray<CollectionPlugin>;
  readonly entry: (plugin: string) => CollectionEntry | null;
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
export interface Upload {
  readonly files: Readonly<Record<string, Uint8Array>>;
  readonly force: boolean;
}
export interface CollectionService {
  readonly of: (principal: Principal) => Effect.Effect<CollectionCalls>;
  readonly owner: (principal: Principal) => Effect.Effect<string>;
  readonly yours: (
    principal: Principal,
  ) => Effect.Effect<ReadonlyArray<OwnPlugin>>;
  readonly upload: (
    principal: Principal,
    upload: Upload,
  ) => Effect.Effect<Uploaded, UploadRefused>;
  readonly remove: (
    principal: Principal,
    name: string,
  ) => Effect.Effect<void, PluginNotFound>;
}
