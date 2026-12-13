import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { reload } from './commands.ts';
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
  Found: ({ url, local }) => ({
    state:
      url === null
        ? { _tag: 'Unreachable' }
        : local
          ? { _tag: 'Installing' }
          : { _tag: 'Loading', url, heard: false },
  }),
};

export const installingUpdates: UpdatesOf<typeof PluginTabShape, 'Installing'> =
  {
    Installed: ({ url }) => ({ state: { _tag: 'Loading', url, heard: false } }),
    InstallFailed: ({ why }) => ({ state: { _tag: 'NotInstalled', why } }),
  };

export const notInstalledUpdates: UpdatesOf<
  typeof PluginTabShape,
  'NotInstalled'
> = {
  Retried: () => ({ state: { _tag: 'Installing' } }),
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
