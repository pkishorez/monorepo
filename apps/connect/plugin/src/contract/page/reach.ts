import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz, type Guarded } from '@kestack/auth-toolkit';
import { ESchema } from '@kestack/std-toolkit/eschema';
import {
  InstanceName,
  PluginHash,
  PluginName,
  PluginStatus,
} from '../shared/index.js';

export const REACH_PATH = '/rpc/reach';

export const PAGE_PREFIX = '/plugin-page';

export const PAGE_HEADER = 'ke-connect-page';

export const ReachedInstance = Schema.Struct({
  plugin: PluginName,
  name: InstanceName,
  hash: PluginHash,
  status: Schema.NullOr(PluginStatus),
});
export type ReachedInstance = typeof ReachedInstance.Type;

export const ReachedComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  reachable: Schema.Boolean,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  instances: Schema.Array(ReachedInstance),
});
export type ReachedComputer = typeof ReachedComputer.Type;

export const PageCode = Schema.Struct({
  hash: PluginHash,
  base: Schema.String,
  withKey: Schema.Boolean,
  files: Schema.Record(Schema.String, PluginHash),
});
export type PageCode = typeof PageCode.Type;

export const Reached = ESchema.make('Reached', {
  plugin: PluginName,
  title: Schema.String,
  code: Schema.NullOr(PageCode),
  computers: Schema.Array(ReachedComputer),
}).build();
export type Reached = typeof Reached.Type;

export class NotAPage extends Schema.TaggedError<NotAPage>()('NotAPage', {
  origin: Schema.String,
}) {}

const Rpcs = RpcGroup.make(
  Rpc.make('Reach', {
    success: Reached.schema,
    error: NotAPage,
  }),
);

export const ReachApi: Guarded<typeof Rpcs> = Authz.required(Rpcs);
