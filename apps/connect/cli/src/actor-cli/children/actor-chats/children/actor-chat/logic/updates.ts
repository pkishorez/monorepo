import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { ChatShape } from './shared/index.js';

export const init: InitOf<typeof ChatShape> = (input) => ({
  model: { ...input, turns: 0 },
  state: { _tag: 'Running' },
});

export const runningUpdates: UpdatesOf<typeof ChatShape, 'Running'> = {
  TurnRan: (_, { model }) => ({ model: { turns: model.turns + 1 } }),
  TurnsDone: () => ({
    state: { _tag: 'Done' },
    emit: { _tag: 'TurnsEnded' },
  }),
};
