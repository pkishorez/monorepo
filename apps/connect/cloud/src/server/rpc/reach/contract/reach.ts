import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz, type Guarded } from '@kestack/auth-toolkit';
import { ESchema } from '@kestack/std-toolkit/eschema';
import { PluginStatus } from '@kestack/connect-protocol/heartbeat';
import { PluginHash, PluginName } from '@kestack/connect-protocol/package';

export const REACH_PATH = '/rpc/reach';

export const PAGE_PREFIX = '/plugin-page';

export const PAGE_HEADER = 'ke-connect-page';

const ReachedInstanceV1 = Schema.Struct({
  plugin: PluginName,
  name: PluginName,
  hash: PluginHash,
  status: Schema.NullOr(PluginStatus),
});

const ReachedComputerV1 = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  reachable: Schema.Boolean,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  instances: Schema.Array(ReachedInstanceV1),
});

export const ReachedPlugin = Schema.Struct({
  plugin: PluginName,
  hash: PluginHash,
  status: Schema.NullOr(PluginStatus),
});
export type ReachedPlugin = typeof ReachedPlugin.Type;

export const ReachedComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  reachable: Schema.Boolean,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  plugins: Schema.Array(ReachedPlugin),
});
export type ReachedComputer = typeof ReachedComputer.Type;

const ONE_ONLY = 'default';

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
  computers: Schema.Array(ReachedComputerV1),
})
  .evolve('v2', { computers: Schema.Array(ReachedComputer) }, (v1) => ({
    ...v1,
    computers: v1.computers.map(({ instances, ...computer }) => ({
      ...computer,
      plugins: instances
        .filter(({ name }) => name === ONE_ONLY)
        .map(({ plugin, hash, status }) => ({ plugin, hash, status })),
    })),
  }))
  .build();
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
