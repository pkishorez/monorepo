import { Schema } from 'effect';

export const Detail = Schema.String.check(Schema.isMaxLength(2000));

export const StatusKind = Schema.Literals(['success', 'warning', 'danger']);
export type StatusKind = typeof StatusKind.Type;

export const PluginName = Schema.String.check(
  Schema.isPattern(/^[a-z0-9][a-z0-9-]{0,62}$/),
);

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
  tagged('Ready', {
    line: Schema.optionalKey(Schema.NullOr(Detail)),
    kind: Schema.optionalKey(StatusKind),
  }),
  tagged('Failed', { why: Detail }),
  tagged('Stopped', {}),
]);
export type PluginStatus = typeof PluginStatus.Type;

export type StatusTone = 'ready' | 'busy' | 'failed' | 'idle';

const KIND_TONE = {
  success: 'ready',
  warning: 'busy',
  danger: 'failed',
} as const satisfies Record<StatusKind, StatusTone>;

export const statusTone = (status: PluginStatus | null): StatusTone => {
  switch (status?._tag) {
    case 'Preparing':
    case 'Starting':
      return 'busy';
    case 'Ready':
      return KIND_TONE[status.kind ?? 'success'];
    case 'Failed':
      return 'failed';
    default:
      return 'idle';
  }
};

export const statusLine = (status: PluginStatus | null): string => {
  switch (status?._tag) {
    case undefined:
      return 'No report yet';
    case 'Preparing':
      return 'Preparing';
    case 'Starting':
      return status.line ?? 'Starting';
    case 'Ready':
      return status.line ?? 'Ready';
    case 'Failed':
      return `Failed: ${status.why}`;
    case 'Stopped':
      return 'Stopped';
  }
};

export const Statuses = Schema.Record(Schema.String, PluginStatus);
export type Statuses = typeof Statuses.Type;

export const statusOf = (
  statuses: Statuses,
  plugin: string,
): PluginStatus | null =>
  Object.hasOwn(statuses, plugin) ? statuses[plugin]! : null;
