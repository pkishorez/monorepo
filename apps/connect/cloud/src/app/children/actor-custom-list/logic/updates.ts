import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { CustomListShape } from './shared/index.ts';

export const init: InitOf<typeof CustomListShape> = () => ({
  model: { listed: {} },
});

export const updates: UpdatesOf<typeof CustomListShape> = {
  Listed: ({ computer, customs }, { model }) => ({
    model: { listed: { ...model.listed, [computer]: customs } },
  }),
};
