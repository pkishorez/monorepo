import { Context } from 'effect';
import type { Effect, Result } from 'effect';
import type { Principal } from '@kestack/auth-toolkit';
import type {
  ConnectionRemoved,
  ConnectionTaken,
  LocalPlugin,
  Report,
  Runner,
} from '@kestack/connect/heartbeat';
import type { InstanceStatuses } from '@kestack/connect-plugin';
import type { ConnectionNotFound } from '../../../rpc/app/contract/index.js';

export class Connections extends Context.Service<
  Connections,
  ConnectionsCalls
>()('ConnectCloud/server/Connections') {}

export interface KeptInstance {
  readonly plugin: string;
  readonly name: string;
  readonly runner: Runner;
  readonly running: boolean;
}
export interface KeptInstances {
  readonly instances: ReadonlyArray<KeptInstance>;
  readonly deletedDefaults: ReadonlyArray<string>;
}
export interface KeptConnection extends KeptInstances {
  readonly id: string;
  readonly name: string;
  readonly displayName: string | null;
  readonly version: string;
  readonly url: string | null;
  readonly key: string;
  readonly lastSeen: number;
  readonly statuses: InstanceStatuses;
  readonly trusted: ReadonlyArray<string>;
  readonly locals: ReadonlyArray<LocalPlugin>;
}
export type InstancesChange<E> = (
  kept: KeptInstances,
) => Result.Result<KeptInstances, E>;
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
  readonly trust: (
    principal: Principal,
    id: string,
    plugin: string,
    trusted: boolean,
  ) => Effect.Effect<void, ConnectionNotFound>;
  readonly change: <E>(
    principal: Principal,
    id: string,
    change: InstancesChange<E>,
  ) => Effect.Effect<void, ConnectionNotFound | E>;
}
