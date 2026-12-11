import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { reload, rememberDoor } from './commands.ts';
import { brokenOf, type PluginTabShape } from './shared/index.ts';

export const init: InitOf<typeof PluginTabShape> = (input) => ({
  model: { ...input, reloading: false, refused: null },
  state: { _tag: 'Finding' },
});

export const updates: UpdatesOf<typeof PluginTabShape> = {
  ReloadChosen: (_, { model, props }) => {
    const computers = brokenOf({ props });
    return model.reloading || computers.length === 0
      ? {}
      : {
          model: { reloading: true, refused: null },
          command: reload({
            plugin: model.plugin,
            account: model.account,
            computers: [...computers],
          }),
        };
  },
  ReloadEnded: ({ refused }) => ({ model: { reloading: false, refused } }),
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
    command: rememberDoor({ plugin: model.plugin, account: model.account }),
  }),
  PageFailed: ({ why }, { state }) => ({
    state: { _tag: 'Failed', url: state.url, why },
  }),
  Loaded: (_, { model, state }) =>
    state.heard
      ? {}
      : {
          state: { _tag: 'Shown', url: state.url },
          command: rememberDoor({
            plugin: model.plugin,
            account: model.account,
          }),
        },
};

export const shownUpdates: UpdatesOf<typeof PluginTabShape, 'Shown'> = {
  PageOpening: (_, { state }) => ({
    state: { _tag: 'Loading', url: state.url, heard: true },
    emit: { _tag: 'Filled', fills: false },
  }),
  PageFills: ({ fills }) => ({ emit: { _tag: 'Filled', fills } }),
};

export const failedUpdates: UpdatesOf<typeof PluginTabShape, 'Failed'> = {
  Retried: (_, { state }) => ({
    state: { _tag: 'Loading', url: state.url, heard: false },
  }),
};
