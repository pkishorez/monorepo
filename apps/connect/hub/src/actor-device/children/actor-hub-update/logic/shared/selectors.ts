import type { InstanceOf } from '@kestack/kabuki/types';
import type { Seen } from '../../../../../services/versions/contract/index.ts';
import type { HubUpdateShape } from './shape.ts';

type HubUpdate = InstanceOf<typeof HubUpdateShape>;

export const seenOf = ({ state }: HubUpdate): Seen | null => {
  switch (state._tag) {
    case 'Starting':
    case 'Unsupported':
      return null;
    case 'Checking':
      return { running: state.running, live: null, update: 'Ready' };
    case 'Current':
    case 'Failed':
      return { running: state.running, live: state.live, update: 'Ready' };
    case 'Installing':
      return {
        running: state.running,
        live: state.live,
        update: 'Installing',
      };
    case 'Ready':
      return {
        running: state.running,
        live: state.live,
        update: 'UpdateReady',
      };
    case 'Updating':
      return { running: state.running, live: state.live, update: 'Updating' };
  }
};

export const runsOnPhone = (hub: HubUpdate) => seenOf(hub) !== null;
