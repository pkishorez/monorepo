import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { KnownComputers, KnownApps } from '../../../replica/index.ts';
import { CloudUi } from '../../../services/cloud-ui/contract/index.ts';
import { ConnectServer } from '../../../services/connect-server/contract/index.ts';
import { Account, Connection, Connections } from '../../shared/index.ts';

export const ConnectionsShape = Actor.define('Connections', {
  description:
    'Keeps a connection open to every online Computer, and reads Cloud again while one is missing or knows better',
  requires: [
    CloudUi,
    ConnectServer,
    ...Replica.requires(KnownComputers, KnownApps),
  ],
  props: { account: Account, connections: Connections },
  message: {
    Said: { computerId: Schema.String, connection: Connection },
    CloudOutdated: {},
  },
  emits: { Said: { computerId: Schema.String, connection: Connection } },
  data: { computers: KnownComputers.data, apps: KnownApps.data },
});
