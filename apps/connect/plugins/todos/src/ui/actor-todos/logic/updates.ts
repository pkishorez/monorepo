import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { drop } from './commands.ts';
import type { TodosShape } from './shared/index.ts';

export const init: InitOf<typeof TodosShape> = () => ({
  model: {
    instances: [],
    origins: {},
    savedAt: null,
    heard: false,
    online: true,
    dropped: [],
  },
});

export const updates: UpdatesOf<typeof TodosShape> = {
  InstancesHeard: ({ instances, origins, savedAt, live }) => ({
    model: { instances, origins, savedAt, heard: true },
    ...(live ? { command: drop({ live: instances }) } : {}),
  }),
  ConnectionChanged: ({ online }) => ({ model: { online } }),
  Dropped: ({ keys }) => ({ model: { dropped: keys } }),
  UpAsked: () => ({ emit: { _tag: 'Upped' } }),
  StatusAsked: ({ computer, instance }) => ({
    emit: { _tag: 'StatusOpened', computer, instance },
  }),
};
