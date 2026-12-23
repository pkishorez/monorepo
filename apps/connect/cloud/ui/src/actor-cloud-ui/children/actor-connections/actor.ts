import { Actor } from '@kestack/kabuki';
import { KnownComputers, KnownReleases } from '../../../replica/index.ts';
import { Connection } from './children/actor-connection/index.ts';
import {
  readUnlessSettled,
  readWhenNetworkIsBack,
  readWhileMissing,
} from './effects.ts';
import { ConnectionsShape } from './shape.ts';
import { differences, isMissingOne, reachable } from './shared/index.ts';

export const Connections = ConnectionsShape.build({
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    releases: KnownReleases.read(({ props }) => ({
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
        KnownReleases.refresh({ account: account.id }),
      ],
    }),
  },
  workers: {
    network: { run: readWhenNetworkIsBack },
    missing: {
      each: (self) => (isMissingOne(self) ? ['missing'] : []),
      run: readWhileMissing,
    },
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
