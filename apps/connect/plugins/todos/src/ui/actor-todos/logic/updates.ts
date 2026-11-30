import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { TodosShape } from './shared/index.ts';

export const init: InitOf<typeof TodosShape> = () => ({
  model: { computers: [], heard: false, picked: null },
});

export const updates: UpdatesOf<typeof TodosShape> = {
  ComputersChanged: ({ computers }, { model }) => ({
    model: {
      computers,
      heard: true,
      picked:
        model.picked ?? computers.find((each) => each.reachable)?.id ?? null,
    },
  }),
  Picked: ({ computer }, { model }) =>
    model.computers.some((each) => each.id === computer)
      ? { model: { picked: computer } }
      : {},
};
