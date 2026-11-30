import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { TodosShape } from './shared/index.ts';

export const init: InitOf<typeof TodosShape> = () => ({
  model: { instances: [], heard: false, picked: null },
});

export const updates: UpdatesOf<typeof TodosShape> = {
  InstancesChanged: ({ instances }, { model }) => ({
    model: {
      instances,
      heard: true,
      picked:
        model.picked ?? instances.find((each) => each.reachable)?.id ?? null,
    },
  }),
  Picked: ({ instance }, { model }) =>
    model.instances.some((each) => each.id === instance)
      ? { model: { picked: instance } }
      : {},
};
