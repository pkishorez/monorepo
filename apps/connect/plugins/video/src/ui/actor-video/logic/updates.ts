import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { VideoShape } from './shared/index.ts';

export const init: InitOf<typeof VideoShape> = () => ({
  model: { dropped: [] },
});

export const updates: UpdatesOf<typeof VideoShape> = {
  Dropped: ({ keys }) => ({ model: { dropped: keys } }),
};
