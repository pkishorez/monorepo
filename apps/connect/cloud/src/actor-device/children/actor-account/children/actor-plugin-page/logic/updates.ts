import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { PluginPageShape } from './shared/index.ts';

export const init: InitOf<typeof PluginPageShape> = (input) => ({
  model: input,
  state: { _tag: 'Finding' },
});

export const findingUpdates: UpdatesOf<typeof PluginPageShape, 'Finding'> = {
  Found: ({ url }) => ({
    state: url === null ? { _tag: 'Unreachable' } : { _tag: 'Loading', url },
  }),
};

export const loadingUpdates: UpdatesOf<typeof PluginPageShape, 'Loading'> = {
  Loaded: (_, { state }) => ({ state: { _tag: 'Shown', url: state.url } }),
};
