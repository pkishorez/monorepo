import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { drop } from './commands.ts';
import type { VideoShape } from './shared/index.ts';

export const init: InitOf<typeof VideoShape> = () => ({
  model: {
    instances: [],
    origins: {},
    savedAt: null,
    heard: false,
    online: true,
    dropped: [],
    move: 'none',
  },
  state: { _tag: 'Listing' },
});

const back = {
  model: { move: 'back' as const },
  state: { _tag: 'Listing' as const },
};

export const updates: UpdatesOf<typeof VideoShape> = {
  InstancesHeard: ({ instances, origins, savedAt, live }) => ({
    model: { instances, origins, savedAt, heard: true },
    ...(live ? { command: drop({ live: instances }) } : {}),
  }),
  ConnectionChanged: ({ online }) => ({ model: { online } }),
  Dropped: ({ keys }) => ({ model: { dropped: keys } }),
  VideoOpened: ({ key, id }, { state }) =>
    state._tag === 'Watching' && state.key === key && state.id === id
      ? {}
      : {
          model: { move: state._tag === 'Watching' ? 'none' : 'push' },
          state: { _tag: 'Watching', key, id },
        },
  ScreenClosed: (_, { state }) => (state._tag === 'Watching' ? back : {}),
  BackAsked: (_, { state }) => (state._tag === 'Watching' ? back : {}),
  UpAsked: () => ({ emit: { _tag: 'Upped' } }),
  StatusAsked: ({ computer, instance }) => ({
    emit: { _tag: 'StatusOpened', computer, instance },
  }),
};
