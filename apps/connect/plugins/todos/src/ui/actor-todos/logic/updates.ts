import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { TodosShape } from './shared/index.ts';

export const init: InitOf<typeof TodosShape> = () => ({
  model: { dropped: [] },
});

export const updates: UpdatesOf<typeof TodosShape> = {
  Dropped: ({ keys }) => ({ model: { dropped: keys } }),
};
