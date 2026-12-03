import { Schema } from 'effect';

const Detail = Schema.String.check(Schema.isMaxLength(2000));

export const PluginName = Schema.String.check(
  Schema.isPattern(/^[a-z0-9][a-z0-9-]{0,62}$/),
);

export const InstanceName = PluginName;

export const PluginHash = Schema.String.check(
  Schema.isPattern(/^[a-f0-9]{64}$/),
);

const tagged = <
  const Tag extends string,
  const Fields extends Schema.Struct.Fields,
>(
  tag: Tag,
  fields: Fields,
) => Schema.Struct({ _tag: Schema.Literal(tag), ...fields });

export const PluginStatus = Schema.Union([
  tagged('Preparing', {}),
  tagged('Starting', { line: Schema.NullOr(Detail) }),
  tagged('Ready', {}),
  tagged('Failed', { why: Detail }),
  tagged('Stopped', {}),
]);
export type PluginStatus = typeof PluginStatus.Type;

export const InstanceStatuses = Schema.Record(
  Schema.String,
  Schema.Record(Schema.String, PluginStatus),
);
export type InstanceStatuses = typeof InstanceStatuses.Type;

export const statusOf = (
  statuses: InstanceStatuses,
  plugin: string,
  name: string,
): PluginStatus | null => {
  const of = Object.hasOwn(statuses, plugin) ? statuses[plugin]! : {};
  return Object.hasOwn(of, name) ? of[name]! : null;
};
