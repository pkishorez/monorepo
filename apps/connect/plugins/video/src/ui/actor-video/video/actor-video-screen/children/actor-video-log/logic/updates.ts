import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { VideoLogShape } from './shared/index.ts';

export const init: InitOf<typeof VideoLogShape> = ({ key, id }) => ({
  model: { key, id, following: true },
});

export const updates: UpdatesOf<typeof VideoLogShape> = {
  FollowChanged: ({ following }) => ({ model: { following } }),
};
