import {
  BoardShape,
  init,
  operations,
  reading,
  updates,
} from './logic/index.ts';

export const Board = BoardShape.build({
  init,
  states: {
    Opening: { on: updates.Opening, workers: reading },
    Open: { on: updates.Open },
  },
  operations,
});
