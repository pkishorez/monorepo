import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { rememberDoor } from './commands.ts';
import type { PluginTabShape } from './shared/index.ts';

export const init: InitOf<typeof PluginTabShape> = (input) => ({
  model: input,
  state: { _tag: 'Finding' },
});

export const updates: UpdatesOf<typeof PluginTabShape> = {
  ComputersChosen: () => ({ emit: { _tag: 'ComputersChosen' } }),
};

export const findingUpdates: UpdatesOf<typeof PluginTabShape, 'Finding'> = {
  Found: ({ url }) => ({
    state:
      url === null
        ? { _tag: 'Unreachable' }
        : { _tag: 'Loading', url, heard: false },
  }),
};

export const loadingUpdates: UpdatesOf<typeof PluginTabShape, 'Loading'> = {
  PageOpening: (_, { state }) => ({ state: { ...state, heard: true } }),
  PageDrawn: (_, { model, state }) => ({
    state: { _tag: 'Shown', url: state.url },
    command: rememberDoor(model),
  }),
  PageFailed: ({ why }, { state }) => ({
    state: { _tag: 'Failed', url: state.url, why },
  }),
  Loaded: (_, { model, state }) =>
    state.heard
      ? {}
      : {
          state: { _tag: 'Shown', url: state.url },
          command: rememberDoor(model),
        },
};

export const shownUpdates: UpdatesOf<typeof PluginTabShape, 'Shown'> = {
  PageOpening: (_, { state }) => ({
    state: { _tag: 'Loading', url: state.url, heard: true },
  }),
};

export const failedUpdates: UpdatesOf<typeof PluginTabShape, 'Failed'> = {
  Retried: (_, { state }) => ({
    state: { _tag: 'Loading', url: state.url, heard: false },
  }),
};
