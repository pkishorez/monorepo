import { Context } from 'effect';
import type { Effect, Result } from 'effect';
import type { Principal } from '@kestack/auth-toolkit';
import type {
  ConnectionRemoved,
  ConnectionTaken,
  Report,
  Runner,
} from '@kestack/connect/heartbeat';
import type { Statuses } from '@kestack/connect-plugin';
import type { ConnectionNotFound } from '../../../rpc/app/contract/index.js';

export class Connections extends Context.Service<
  Connections,
  ConnectionsCalls
>()('ConnectCloud/server/Connections') {}

export interface KeptPlugin {
  readonly plugin: string;
  readonly runner: Runner;
  readonly running: boolean;
}
export interface KeptPlugins {
  readonly plugins: ReadonlyArray<KeptPlugin>;
  readonly turnedOff: ReadonlyArray<string>;
}
export interface KeptConnection extends KeptPlugins {
  readonly id: string;
  readonly name: string;
  readonly displayName: string | null;
  readonly version: string;
  readonly url: string | null;
  readonly key: string;
  readonly lastSeen: number;
  readonly statuses: Statuses;
}
export type PluginsChange<E> = (
  kept: KeptPlugins,
) => Result.Result<KeptPlugins, E>;
export interface ConnectionsCalls {
  readonly report: (
    principal: Principal,
    report: Report,
  ) => Effect.Effect<KeptConnection, ConnectionRemoved | ConnectionTaken>;
  readonly list: (
    principal: Principal,
  ) => Effect.Effect<ReadonlyArray<KeptConnection>>;
  readonly find: (
    principal: Principal,
    id: string,
  ) => Effect.Effect<KeptConnection, ConnectionNotFound>;
  readonly rename: (
    principal: Principal,
    id: string,
    displayName: string | null,
  ) => Effect.Effect<void, ConnectionNotFound>;
  readonly remove: (principal: Principal, id: string) => Effect.Effect<void>;
  readonly change: <E>(
    principal: Principal,
    id: string,
    change: PluginsChange<E>,
  ) => Effect.Effect<void, ConnectionNotFound | E>;
}
