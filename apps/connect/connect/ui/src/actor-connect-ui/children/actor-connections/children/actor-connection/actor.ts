import { listen, tellToCheck } from './effects.ts';
import { ConnectionShape } from './shape.ts';

export const Connection = ConnectionShape.build({
  init: () => ({ state: { _tag: 'Connecting' } }),
  on: {
    Dialled: () => ({
      state: { _tag: 'Connecting' },
      emit: { _tag: 'Said', connection: { link: 'Connecting', seen: null } },
    }),
    Heard: ({ seen }) => ({
      state: { _tag: 'Online' },
      emit: { _tag: 'Said', connection: { link: 'Online', seen } },
    }),
    Lost: () => ({
      state: { _tag: 'Unreached' },
      emit: { _tag: 'Said', connection: { link: 'Unreached', seen: null } },
    }),
  },
  workers: {
    listen: {
      each: ({ props }) => [`${props.address} ${props.key}`],
      run: listen,
    },
  },
  states: {
    Connecting: {},
    Online: { workers: { tellToCheck: { run: tellToCheck } } },
    Unreached: {},
  },
});
