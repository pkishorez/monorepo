import { Schema } from 'effect';
import {
  InstanceName,
  isOnline,
  PluginStatus,
  Runner,
} from '@kestack/connect/heartbeat';
import {
  type CatalogPlugin,
  ComputerInstance,
  type Connection,
} from '../../../server/rpc/app/contract/index.ts';

export const LIST_EVERY = '3 seconds';

export const DEFAULT_INSTANCE = 'default';

export const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  lastSeen: Schema.Finite,
  outdated: Schema.Boolean,
  instances: Schema.Array(ComputerInstance),
  busy: Schema.Array(Schema.String),
});
export type Computer = typeof Computer.Type;

export const Offered = Schema.Struct({
  name: Schema.String,
  about: Schema.String,
});
export type Offered = typeof Offered.Type;

export const AccountData = Schema.Struct({
  id: Schema.String,
  computers: Schema.Array(Computer),
  catalog: Schema.Array(Offered),
  at: Schema.Finite,
  listed: Schema.Boolean,
  problem: Schema.NullOr(Schema.String),
});
export type AccountData = typeof AccountData.Type;

const At = { plugin: Schema.String, name: Schema.String };

export const InstanceChange = Schema.Union([
  Schema.TaggedStruct('Add', { ...At, runner: Runner }),
  Schema.TaggedStruct('Stop', At),
  Schema.TaggedStruct('Start', At),
  Schema.TaggedStruct('Delete', At),
]);
export type InstanceChange = typeof InstanceChange.Type;

export { isOnline, PluginStatus, Runner };

export const isInstanceName = Schema.is(InstanceName);

export const keyOf = (at: { readonly plugin: string; readonly name: string }) =>
  `${at.plugin}/${at.name}`;

export const computerOf = (connection: Connection): Computer => ({
  id: connection.id,
  name: connection.displayName ?? connection.name,
  url: connection.url,
  key: connection.key,
  lastSeen: connection.lastSeen,
  outdated: connection.outdated,
  instances: connection.instances,
  busy: [],
});

export const offeredOf = (
  catalog: ReadonlyArray<CatalogPlugin>,
): ReadonlyArray<Offered> =>
  catalog.map(({ name, about }) => ({ name, about }));

export const freshAccount = (id: string): AccountData => ({
  id,
  computers: [],
  catalog: [],
  at: 0,
  listed: false,
  problem: null,
});

export const listedOver = (
  was: AccountData,
  computers: ReadonlyArray<Computer>,
  catalog: ReadonlyArray<Offered>,
  at: number,
): AccountData => ({
  ...was,
  at,
  catalog,
  listed: true,
  problem: null,
  computers: computers.map((now) => {
    const before = was.computers.find(({ id }) => id === now.id);
    return before === undefined || before.busy.length === 0
      ? now
      : { ...now, busy: before.busy };
  }),
});

const busyOver = (
  was: AccountData,
  computer: string,
  change: (busy: ReadonlyArray<string>) => ReadonlyArray<string>,
): AccountData => ({
  ...was,
  computers: was.computers.map((each) =>
    each.id !== computer ? each : { ...each, busy: change(each.busy) },
  ),
});

export const askedOver = (was: AccountData, computer: string, key: string) =>
  busyOver(was, computer, (busy) => [
    ...busy.filter((each) => each !== key),
    key,
  ]);

export const settledOver = (was: AccountData, computer: string, key: string) =>
  busyOver(was, computer, (busy) => busy.filter((each) => each !== key));

export const findComputer = (account: AccountData | null, id: string) =>
  account?.computers.find((each) => each.id === id) ?? null;

export const findInstance = (
  computer: Computer | null,
  plugin: string,
  name: string,
) =>
  computer?.instances.find(
    (each) => each.plugin === plugin && each.name === name,
  ) ?? null;

export const instancesOf = (account: AccountData | null, plugin: string) =>
  account?.computers.flatMap((computer) =>
    computer.instances
      .filter((instance) => instance.plugin === plugin)
      .map((instance) => ({ computer, instance })),
  ) ?? [];

export const targetOf = (computer: Computer) =>
  computer.url === null
    ? null
    : { id: computer.id, url: computer.url, key: computer.key };

export const secondsAgo = (account: AccountData, computer: Computer) =>
  Math.max(0, Math.round((account.at - computer.lastSeen) / 1000));

export const describeStatus = (status: PluginStatus | null | undefined) => {
  if (status === null || status === undefined)
    return 'Waiting for it to report';
  switch (status._tag) {
    case 'Starting':
      return status.line === null ? 'Starting' : `Starting: ${status.line}`;
    case 'Failed':
      return `Failed: ${status.why}`;
    default:
      return status._tag;
  }
};

export const reasonOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : String(error);
