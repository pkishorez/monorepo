import { Schema } from 'effect';
import { AppsSeen } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { Computer } from '../../replica/index.ts';

const Link = Schema.Literals(['Connecting', 'Online', 'Unreached']);

const APPS_SEEN: typeof AppsSeen.Type = {
  apps: [
    {
      id: 'todos',
      serverSha256: 'todos-server-1',
      status: { _tag: 'Running', key: 'todos-key' },
      local: null,
    },
  ],
  leftBehind: [],
};

export const Seen = AppsSeen.annotate({ examples: [APPS_SEEN] });

export const Connection = Schema.Struct({
  link: Link,
  seen: Schema.NullOr(Seen),
}).annotate({
  examples: [
    { link: 'Online', seen: APPS_SEEN },
    { link: 'Unreached', seen: null },
  ],
});

export type Connection = typeof Connection.Type;

export const Connections = Schema.Struct({
  connectServer: Schema.String,
  computers: Schema.Record(Schema.String, Connection),
});

export type Connections = typeof Connections.Type;

export const withConnection = (
  connections: Connections,
  computerId: string,
  { link, seen }: Connection,
): Connections => ({
  ...connections,
  computers: {
    ...connections.computers,
    [computerId]: {
      link,
      seen: seen ?? connections.computers[computerId]?.seen ?? null,
    },
  },
});

export const linkTo = (
  connections: Connections,
  { computerId, status, serverSha256 }: Computer,
): Connection['link'] | 'Stopped' | 'Starting' | 'Waiting' => {
  switch (status._tag) {
    case 'Stopped':
      return 'Stopped';
    case 'Offline':
      return status.isStarting === true ? 'Starting' : 'Unreached';
    case 'Online':
      return serverSha256 === connections.connectServer
        ? (connections.computers[computerId]?.link ?? 'Connecting')
        : 'Waiting';
  }
};

export const reachOf = ({
  connections,
  computer,
}: {
  readonly connections: Connections;
  readonly computer: Computer;
}) => {
  const { status } = computer;
  return status._tag === 'Online' && linkTo(connections, computer) === 'Online'
    ? { address: status.address, key: status.key }
    : null;
};

export const awayLine = (connections: Connections, computer: Computer) => {
  const { name } = computer;
  switch (linkTo(connections, computer)) {
    case 'Online':
      return null;
    case 'Connecting':
      return `Connecting to ${name}`;
    case 'Starting':
      return `${name} is starting`;
    case 'Waiting':
      return `${name} is waiting to update`;
    case 'Stopped':
      return `${name} is stopped`;
    case 'Unreached':
      return `${name} is away`;
  }
};

export const appOn = (
  connections: Connections,
  computerId: string,
  app: string,
) =>
  connections.computers[computerId]?.seen?.apps.find(({ id }) => id === app) ??
  null;

export const appServer = (
  connections: Connections,
  computer: Computer,
  {
    id,
    serverSha256,
  }: { readonly id: string; readonly serverSha256: string | null },
) => {
  const at = reachOf({ connections, computer });
  if (at === null) return null;
  const app = appOn(connections, computer.computerId, id);
  if (app === null) return null;
  if (serverSha256 !== null && app.serverSha256 !== serverSha256) return null;
  return app.status._tag === 'Running' || app.status._tag === 'Updating'
    ? { url: `${at.address}/apps/${id}`, key: app.status.key }
    : null;
};
