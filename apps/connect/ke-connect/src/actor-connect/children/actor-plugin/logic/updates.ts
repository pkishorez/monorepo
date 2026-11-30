import type { InstanceOf, InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { type PluginShape, statusOf } from './shared/index.js';

type Model = InstanceOf<typeof PluginShape>['model'];
type State = InstanceOf<typeof PluginShape>['state'];

export const init: InitOf<typeof PluginShape> = (input) => ({
  model: { ...input, readyAt: null },
  state: { _tag: 'Downloading' },
});

const moved = (model: Model, state: State) => ({
  state,
  emit: {
    _tag: 'StatusChanged',
    name: model.name,
    status: statusOf(state),
  } as const,
});

export const updates: UpdatesOf<typeof PluginShape> = {
  PluginDownloaded: (_, { model, state }) =>
    state._tag === 'Downloading'
      ? moved(model, { _tag: 'Starting', step: null })
      : {},
  PluginStep: ({ step }, { model, state }) =>
    state._tag === 'Downloading' || state._tag === 'Starting'
      ? moved(model, { _tag: 'Starting', step })
      : {},
  PluginReady: (_, { model, state, at }) =>
    state._tag === 'Downloading' || state._tag === 'Starting'
      ? { model: { readyAt: at }, ...moved(model, { _tag: 'Ready' }) }
      : {},
  PluginFailed: ({ why, log }, { model, state }) =>
    state._tag === 'Failed'
      ? {}
      : {
          model: { readyAt: null },
          ...moved(model, { _tag: 'Failed', why, log }),
        },
};
