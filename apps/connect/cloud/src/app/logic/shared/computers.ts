import { Schema } from 'effect';
import { PluginStatus, PluginStatuses } from '@kestack/connect/heartbeat';
import type { Connection } from '../../../server/rpc/app/contract/index.ts';

export const ONLINE_WITHIN = 45_000;
export const LIST_EVERY = '3 seconds';

export const ComputerRow = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  lastSeen: Schema.Finite,
  outdated: Schema.Boolean,
  plugins: Schema.Record(Schema.String, Schema.String),
  statuses: PluginStatuses,
});
export type ComputerRow = typeof ComputerRow.Type;

export { PluginStatus };

export const rowOf = (connection: Connection): ComputerRow => ({
  id: connection.id,
  name: connection.displayName ?? connection.name,
  url: connection.url,
  key: connection.key,
  lastSeen: connection.lastSeen,
  outdated: connection.outdated,
  plugins: connection.plugins,
  statuses: connection.statuses,
});

export const isOnline = (row: ComputerRow, at: number) =>
  at - row.lastSeen < ONLINE_WITHIN;

export const targetOf = (row: ComputerRow) =>
  row.url === null ? null : { id: row.id, url: row.url, key: row.key };

export const accountOf = (current: {
  readonly account: {
    readonly _tag: string;
    readonly active?: { readonly id: string };
  };
}) =>
  current.account._tag === 'SignedIn' && current.account.active !== undefined
    ? current.account.active.id
    : null;

export const describeStatus = (status: PluginStatus | null | undefined) => {
  if (status === null || status === undefined) return 'Not reported yet';
  if (status.detail === null) return status.state;
  return `${status.state}: ${status.detail}`;
};
