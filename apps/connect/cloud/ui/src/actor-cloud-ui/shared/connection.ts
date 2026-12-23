import { Schema } from 'effect';
import { AppsSeen } from '@kestack/connect-contracts/connect-server/for-cloud-ui';
import type { Computer } from '../../replica/index.ts';

const Link = Schema.Literals(['Connecting', 'Online', 'Unreached']);

const APPS_SEEN: typeof AppsSeen.Type = {
  apps: [
    {
      id: 'todos',
      version: '0.0.1',
      status: { _tag: 'Running', key: 'todos-key' },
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

export const Connections = Schema.Record(Schema.String, Connection);

export type Connections = typeof Connections.Type;

export const withConnection = (
  connections: Connections,
  computerId: string,
  { link, seen }: Connection,
): Connections => ({
  ...connections,
  [computerId]: { link, seen: seen ?? connections[computerId]?.seen ?? null },
});

export const linkTo = (
  connections: Connections,
  { computerId, status }: Computer,
): Connection['link'] | 'Stopped' => {
  switch (status._tag) {
    case 'Stopped':
      return 'Stopped';
    case 'Offline':
      return 'Unreached';
    case 'Online':
      return connections[computerId]?.link ?? 'Connecting';
  }
};
