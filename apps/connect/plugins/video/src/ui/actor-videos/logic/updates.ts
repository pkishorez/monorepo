import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { VideosShape } from './shared/index.ts';

export const init: InitOf<typeof VideosShape> = () => ({
  model: { dropped: [] },
});

export const updates: UpdatesOf<typeof VideosShape> = {
  Dropped: ({ keys }) => ({ model: { dropped: keys } }),
};
