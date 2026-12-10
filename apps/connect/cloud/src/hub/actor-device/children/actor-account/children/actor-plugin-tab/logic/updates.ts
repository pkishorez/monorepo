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
    state: url === null ? { _tag: 'Unreachable' } : { _tag: 'Loading', url },
  }),
};

export const loadingUpdates: UpdatesOf<typeof PluginTabShape, 'Loading'> = {
  Loaded: (_, { model, state }) => ({
    state: { _tag: 'Shown', url: state.url },
    command: rememberDoor(model),
  }),
};
