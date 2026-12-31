import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { Refused } from './refused.ts';

const Online = Schema.TaggedStruct('Online', {
  address: Schema.String,
  key: Schema.String,
});

const Offline = Schema.TaggedStruct('Offline', {
  why: Schema.String,
  isStarting: Schema.optionalKey(Schema.Boolean),
});

const Stopped = Schema.TaggedStruct('Stopped', {});

const Status = Schema.Union([Online, Offline, Stopped]);

const AppState = Schema.Literals(['Running', 'Stopped']);

const LocalInfo = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.String,
  description: Schema.String,
  folder: Schema.String,
});

const AppOnComputer = Schema.Struct({
  id: Schema.String,
  state: AppState,
  local: Schema.NullOr(LocalInfo),
});

export const Computer = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  status: Status,
  serverSha256: Schema.NullOr(Schema.String),
  problem: Schema.NullOr(Schema.String),
  lastHeardAt: Schema.String,
  apps: Schema.Array(AppOnComputer),
  isPrimary: Schema.optionalKey(Schema.Boolean),
});

const OneComputer = { computerId: Schema.String };

export const ComputersCalls = RpcGroup.make(
  Rpc.make('Get', {
    success: Schema.Struct({ computers: Schema.Array(Computer) }),
    error: Refused,
  }).pipe(Authz.required),
  Rpc.make('Start', { payload: OneComputer, error: Refused }).pipe(
    Authz.required,
  ),
  Rpc.make('Stop', { payload: OneComputer, error: Refused }).pipe(
    Authz.required,
  ),
  Rpc.make('Remove', { payload: OneComputer, error: Refused }).pipe(
    Authz.required,
  ),
  Rpc.make('MakePrimary', { payload: OneComputer, error: Refused }).pipe(
    Authz.required,
  ),
).prefix('Computers.');

export type AppOnComputer = typeof AppOnComputer.Type;
export type LocalInfo = typeof LocalInfo.Type;
export type Computer = typeof Computer.Type;
export type Status = typeof Status.Type;
