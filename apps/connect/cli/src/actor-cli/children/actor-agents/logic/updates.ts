import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { type AgentsShape, offIn, offOf, twiceIn } from './shared/index.js';

export const init: InitOf<typeof AgentsShape> = () => ({
  model: { on: [], models: [], stored: { on: [], models: [] } },
  state: { _tag: 'Recovering' },
});

export const recoveringUpdates: UpdatesOf<typeof AgentsShape, 'Recovering'> = {
  Recovered: ({ on, models }) => ({
    model: {
      on: [...on],
      models: [...models],
      stored: { on: [...on], models: [...models] },
    },
    state: { _tag: 'Ready' },
    emit: { _tag: 'OffChanged', off: offOf(on) },
  }),
};

export const readyUpdates: UpdatesOf<typeof AgentsShape, 'Ready'> = {
  AgentTurned: ({ provider, on }, { model }) => {
    const was = model.on.includes(provider);
    if (was === on) return {};
    const now = on
      ? [...model.on, provider]
      : model.on.filter((each) => each !== provider);
    return {
      model: { on: now },
      emit: { _tag: 'OffChanged', off: offOf(now) },
    };
  },
  ModelsSet: ({ models }, { model }) =>
    offIn(models, model.on).length > 0 || twiceIn(models).length > 0
      ? {}
      : { model: { models: [...models] } },
  Kept: ({ on, models }) => ({
    model: { stored: { on: [...on], models: [...models] } },
  }),
};
