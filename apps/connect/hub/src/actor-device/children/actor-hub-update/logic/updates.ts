import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { HubUpdateShape } from './shared/index.ts';

export const init: InitOf<typeof HubUpdateShape> = () => ({
  state: { _tag: 'Starting' },
});

export const startingUpdates: UpdatesOf<typeof HubUpdateShape, 'Starting'> = {
  Started: ({ running }) => ({ state: { _tag: 'Checking', running } }),
  BrowserFound: () => ({ state: { _tag: 'Unsupported' } }),
};

export const checkingUpdates: UpdatesOf<typeof HubUpdateShape, 'Checking'> = {
  Looked: ({ live }, { state: { running } }) => ({
    state:
      live === null || live.id === null || live.id === running.id
        ? { _tag: 'Current', running, live }
        : { _tag: 'Installing', running, live },
  }),
};

export const currentUpdates: UpdatesOf<typeof HubUpdateShape, 'Current'> = {
  Waited: (_, { state: { running } }) => ({
    state: { _tag: 'Checking', running },
  }),
};

export const installingUpdates: UpdatesOf<typeof HubUpdateShape, 'Installing'> =
  {
    Installed: ({ build }, { state: { running, live } }) => ({
      state:
        build.id === running.id
          ? { _tag: 'Current', running, live }
          : { _tag: 'Ready', running, live },
    }),
    InstallFailed: ({ why }, { state: { running, live } }) => ({
      state: { _tag: 'Failed', running, live, step: 'download', why },
    }),
  };

export const readyUpdates: UpdatesOf<typeof HubUpdateShape, 'Ready'> = {
  WentAway: (_, { state: { running, live } }) => ({
    state: { _tag: 'Updating', running, live },
  }),
  RestartChosen: (_, { state: { running, live } }) => ({
    state: { _tag: 'Updating', running, live },
  }),
};

export const updatingUpdates: UpdatesOf<typeof HubUpdateShape, 'Updating'> = {
  UpdateFailed: ({ why }, { state: { running, live } }) => ({
    state: { _tag: 'Failed', running, live, step: 'restart', why },
  }),
};

export const failedUpdates: UpdatesOf<typeof HubUpdateShape, 'Failed'> = {
  Waited: (_, { state: { running } }) => ({
    state: { _tag: 'Checking', running },
  }),
};
