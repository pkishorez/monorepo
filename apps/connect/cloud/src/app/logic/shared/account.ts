import { Schema } from 'effect';
import { PluginStatus, PluginStatuses } from '@kestack/connect/heartbeat';
import type { Connection } from '../../../server/rpc/app/contract/index.ts';

export const ONLINE_WITHIN = 45_000;
export const LIST_EVERY = '3 seconds';

export const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  lastSeen: Schema.Finite,
  outdated: Schema.Boolean,
  releases: Schema.Record(Schema.String, Schema.String),
  statuses: PluginStatuses,
  enabled: Schema.Array(Schema.String),
  busy: Schema.Array(Schema.String),
});
export type Computer = typeof Computer.Type;

export const AccountData = Schema.Struct({
  id: Schema.String,
  computers: Schema.Array(Computer),
  at: Schema.Finite,
  listed: Schema.Boolean,
  problem: Schema.NullOr(Schema.String),
});
export type AccountData = typeof AccountData.Type;

export { PluginStatus };

export const computerOf = (
  connection: Connection,
  enabled: ReadonlyArray<string>,
): Computer => ({
  id: connection.id,
  name: connection.displayName ?? connection.name,
  url: connection.url,
  key: connection.key,
  lastSeen: connection.lastSeen,
  outdated: connection.outdated,
  releases: connection.plugins,
  statuses: connection.statuses,
  enabled,
  busy: [],
});

export const freshAccount = (id: string): AccountData => ({
  id,
  computers: [],
  at: 0,
  listed: false,
  problem: null,
});

export const listedOver = (
  was: AccountData,
  computers: ReadonlyArray<Computer>,
  at: number,
): AccountData => ({
  ...was,
  at,
  listed: true,
  problem: null,
  computers: computers.map((now) => {
    const before = was.computers.find(({ id }) => id === now.id);
    if (before === undefined || before.busy.length === 0) return now;
    return {
      ...now,
      busy: before.busy,
      enabled: [
        ...now.enabled.filter((name) => !before.busy.includes(name)),
        ...before.enabled.filter((name) => before.busy.includes(name)),
      ],
    };
  }),
});

export const toggledOver = (
  was: AccountData,
  computer: string,
  plugin: string,
  enabled: boolean,
): AccountData => ({
  ...was,
  computers: was.computers.map((each) =>
    each.id !== computer
      ? each
      : {
          ...each,
          busy: [...each.busy.filter((name) => name !== plugin), plugin],
          enabled: enabled
            ? [...each.enabled.filter((name) => name !== plugin), plugin]
            : each.enabled.filter((name) => name !== plugin),
        },
  ),
});

export const settledOver = (
  was: AccountData,
  computer: string,
  plugin: string,
): AccountData => ({
  ...was,
  computers: was.computers.map((each) =>
    each.id !== computer
      ? each
      : { ...each, busy: each.busy.filter((name) => name !== plugin) },
  ),
});

export const isOnline = (computer: Computer, at: number) =>
  at - computer.lastSeen < ONLINE_WITHIN;

export const findComputer = (account: AccountData | null, id: string) =>
  account?.computers.find((each) => each.id === id) ?? null;

export const runsOn = (account: AccountData | null, plugin: string) =>
  account?.computers.filter((each) => each.enabled.includes(plugin)) ?? [];

export const targetOf = (computer: Computer) =>
  computer.url === null
    ? null
    : { id: computer.id, url: computer.url, key: computer.key };

export const secondsAgo = (account: AccountData, computer: Computer) =>
  Math.max(0, Math.round((account.at - computer.lastSeen) / 1000));

export const describeStatus = (status: PluginStatus | null | undefined) => {
  if (status === null || status === undefined)
    return 'Waiting for it to report';
  if (status.detail === null) return status.state;
  return `${status.state}: ${status.detail}`;
};

export const reasonOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : String(error);
