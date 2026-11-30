import { Context } from 'effect';
import type { Effect, Result } from 'effect';
import type { Runner } from '@kestack/connect/heartbeat';
import type {
  CatalogPlugin,
  InstanceExists,
  InstanceNotFound,
  InvalidInstanceName,
  PluginNotFound,
} from '../../../rpc/app/contract/index.js';
import type {
  KeptInstance,
  KeptInstances,
} from '../../connections/contract/index.js';

export class Catalog extends Context.Service<Catalog, CatalogCalls>()(
  'ConnectCloud/server/Catalog',
) {}

export interface CatalogEntry {
  readonly hash: string;
  readonly url: string;
  readonly minConnect: string;
  readonly enabledByDefault: boolean;
  readonly about: string;
  readonly mcp: boolean;
}
export type CatalogEntries = Readonly<Record<string, CatalogEntry>>;
export interface OfferedInstance extends KeptInstance {
  readonly entry: CatalogEntry;
}
export interface InstanceAt {
  readonly plugin: string;
  readonly name: string;
}
export interface NewInstance extends InstanceAt {
  readonly runner: Runner;
}
export interface ReleaseFiles {
  readonly get: (
    key: string,
  ) => Promise<{ readonly body: ReadableStream | null } | null>;
}
export type Changed<E> = Result.Result<KeptInstances, E>;
export interface CatalogCalls {
  readonly plugins: ReadonlyArray<CatalogPlugin>;
  readonly instancesOn: (kept: KeptInstances) => ReadonlyArray<OfferedInstance>;
  readonly add: (
    kept: KeptInstances,
    instance: NewInstance,
  ) => Changed<PluginNotFound | InvalidInstanceName | InstanceExists>;
  readonly remove: (
    kept: KeptInstances,
    at: InstanceAt,
  ) => Changed<PluginNotFound | InstanceNotFound>;
  readonly run: (
    kept: KeptInstances,
    at: InstanceAt,
    running: boolean,
  ) => Changed<PluginNotFound | InstanceNotFound>;
  readonly file: (
    name: string,
    hash: string,
  ) => Effect.Effect<ReadableStream | null>;
}
