import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { reload } from './commands.ts';
import { brokenOf, type PluginTabShape } from './shared/index.ts';

export const init: InitOf<typeof PluginTabShape> = (input) => ({
  model: {
    ...input,
    local: false,
    version: null,
    tries: 0,
    reloading: false,
    refused: null,
  },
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
  PageTookLink: ({ id }) => ({ emit: { _tag: 'LinkTaken', id } }),
};

export const findingUpdates: UpdatesOf<typeof PluginTabShape, 'Finding'> = {
  Found: ({ local }) => ({
    model: { local },
    state: local ? { _tag: 'Installing' } : { _tag: 'Building' },
  }),
};

export const buildingUpdates: UpdatesOf<typeof PluginTabShape, 'Building'> = {
  PageBuilt: ({ url, version }) => ({
    model: { version },
    state: { _tag: 'Loading', url, heard: false },
  }),
  PageMissing: ({ why }) => ({ state: { _tag: 'NotInstalled', why } }),
};

export const installingUpdates: UpdatesOf<typeof PluginTabShape, 'Installing'> =
  {
    PageKept: ({ url }) => ({ state: { _tag: 'Loading', url, heard: false } }),
    PageMissing: ({ why }) => ({ state: { _tag: 'NotInstalled', why } }),
  };

export const notInstalledUpdates: UpdatesOf<
  typeof PluginTabShape,
  'NotInstalled'
> = {
  Retried: (_, { model }) => ({
    model: { tries: model.tries + 1 },
    state: model.local ? { _tag: 'Installing' } : { _tag: 'Building' },
  }),
};

export const loadingUpdates: UpdatesOf<typeof PluginTabShape, 'Loading'> = {
  PageOpening: (_, { state }) => ({ state: { ...state, heard: true } }),
  PageDrawn: (_, { state }) => ({
    state: { _tag: 'Shown', url: state.url },
  }),
  PageFailed: ({ why }, { state }) => ({
    state: { _tag: 'Failed', url: state.url, why },
  }),
  Loaded: (_, { state }) =>
    state.heard
      ? {}
      : {
          state: { _tag: 'Shown', url: state.url },
        },
  Reframed: ({ url }) => ({ state: { _tag: 'Loading', url, heard: false } }),
};

export const shownUpdates: UpdatesOf<typeof PluginTabShape, 'Shown'> = {
  PageOpening: (_, { state }) => ({
    state: { _tag: 'Loading', url: state.url, heard: true },
    emit: { _tag: 'Filled', fills: false },
  }),
  PageFills: ({ fills }) => ({ emit: { _tag: 'Filled', fills } }),
  PageAskedSettings: () => ({ emit: { _tag: 'SettingsAsked' } }),
  Reframed: ({ url }) => ({
    state: { _tag: 'Loading', url, heard: false },
    emit: { _tag: 'Filled', fills: false },
  }),
};

export const failedUpdates: UpdatesOf<typeof PluginTabShape, 'Failed'> = {
  Retried: (_, { state }) => ({
    state: { _tag: 'Loading', url: state.url, heard: false },
  }),
  Reframed: ({ url }) => ({ state: { _tag: 'Loading', url, heard: false } }),
};
