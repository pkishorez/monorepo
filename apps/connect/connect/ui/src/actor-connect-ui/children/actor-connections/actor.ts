import { Actor } from '@kestack/kabuki';
import { KnownComputers, KnownApps } from '../../../replica/index.ts';
import { reachable } from '../../shared/index.ts';
import { Connection } from './children/actor-connection/index.ts';
import {
  checkRelease,
  readIfComputerDiffers,
  readUnlessSettled,
  readWhenNetworkIsBack,
  readWhileMissing,
  readWhileStarting,
} from './effects.ts';
import { ConnectionsShape } from './shape.ts';
import { differences, heardFrom, missing, starting } from './shared/index.ts';

export const Connections = ConnectionsShape.build({
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    apps: KnownApps.read(({ props }) => ({
      account: props.account.id,
    })),
  },
  on: {
    Said: ({ computerId, connection }) => ({
      emit: { _tag: 'Said', computerId, connection },
    }),
    CloudOutdated: (_, { props: { account } }) => ({
      command: [
        KnownComputers.refresh({ account: account.id }),
        KnownApps.refresh({ account: account.id }),
        checkRelease({}),
      ],
    }),
  },
  workers: {
    network: { run: readWhenNetworkIsBack },
    missing: { each: missing, run: readWhileMissing },
    starting: { each: starting, run: readWhileStarting },
    heard: { each: heardFrom, run: readIfComputerDiffers },
    differences: { each: differences, run: readUnlessSettled },
  },
  children: {
    connection: Actor.child(Connection, {
      each: reachable,
      key: ({ computerId }) => computerId,
      props: ({ row: { address, key } }) => ({ address, key }),
      emits: {
        Said: ({ connection }, computerId) => ({
          _tag: 'Said',
          computerId,
          connection,
        }),
      },
    }),
  },
});
