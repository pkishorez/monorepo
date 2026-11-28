import { Schema } from 'effect';
import { ESchema } from '@kestack/std-toolkit/eschema';

const Bounded = (max: number) =>
  Schema.NonEmptyString.check(Schema.isMaxLength(max));

export const PluginName = Schema.String.check(
  Schema.isPattern(/^[a-z0-9][a-z0-9-]{0,62}$/),
);

export const PluginHash = Schema.String.check(
  Schema.isPattern(/^[a-f0-9]{64}$/),
);

export const Address = Bounded(256).check(
  Schema.isPattern(/^https:\/\/[^/?#\s]+$/),
);

export const Release = Schema.Struct({
  hash: PluginHash,
  url: Schema.String,
});
export type Release = typeof Release.Type;

export const EnabledPlugins = Schema.Record(Schema.String, Release);
export type EnabledPlugins = typeof EnabledPlugins.Type;

export const PluginState = Schema.Literals([
  'Downloading',
  'Starting',
  'Ready',
  'Failed',
]);
export type PluginState = typeof PluginState.Type;

export const PluginStatus = Schema.Struct({
  state: PluginState,
  detail: Schema.NullOr(Schema.String.check(Schema.isMaxLength(2000))),
});
export type PluginStatus = typeof PluginStatus.Type;

export const PluginStatuses = Schema.Record(Schema.String, PluginStatus);
export type PluginStatuses = typeof PluginStatuses.Type;

export const Report = ESchema.make('Report', {
  id: Bounded(64),
  name: Bounded(64),
  version: Schema.String.check(Schema.isMaxLength(32)),
  url: Schema.NullOr(Address),
  key: Bounded(128),
})
  .evolve('v2', { statuses: PluginStatuses }, (v1) => ({
    ...v1,
    statuses: {},
  }))
  .build();
export type Report = typeof Report.Type;

export const ListedPlugin = Schema.Struct({
  hash: PluginHash,
  about: Schema.String,
  mcp: Schema.Boolean,
});
export type ListedPlugin = typeof ListedPlugin.Type;

export const ListedComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  lastSeen: Schema.Finite,
  reachable: Schema.Boolean,
  plugins: Schema.Record(Schema.String, ListedPlugin),
  statuses: PluginStatuses,
});
export type ListedComputer = typeof ListedComputer.Type;

export const Answer = ESchema.make('Answer', {
  plugins: EnabledPlugins,
})
  .evolve('v2', { computers: Schema.Array(ListedComputer) }, (v1) => ({
    ...v1,
    computers: [],
  }))
  .build();
export type Answer = typeof Answer.Type;

export const AuthInfo = ESchema.make('AuthInfo', {
  url: Schema.String,
}).build();
export type AuthInfo = typeof AuthInfo.Type;

export class ConnectionRemoved extends Schema.TaggedError<ConnectionRemoved>()(
  'ConnectionRemoved',
  { id: Schema.String },
) {}

export class ConnectionTaken extends Schema.TaggedError<ConnectionTaken>()(
  'ConnectionTaken',
  { id: Schema.String },
) {}
