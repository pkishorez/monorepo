import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { StudioShape } from './shared/index.ts';
export const init: InitOf<typeof StudioShape> = () => ({
  model: {},
  state: { _tag: 'Preparing' },
});
export const prepared: UpdatesOf<typeof StudioShape, 'Preparing'> = {
  Prepared: () => ({ state: { _tag: 'Waiting' } }),
};
export const picked: UpdatesOf<typeof StudioShape, 'Waiting'> = {
  Picked: ({ id }) => ({ state: { _tag: 'Producing', id } }),
};
export const finished: UpdatesOf<typeof StudioShape, 'Producing'> = {
  Finished: () => ({ state: { _tag: 'Waiting' } }),
};
