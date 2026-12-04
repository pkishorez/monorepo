import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { LogShape } from './shared/index.ts';

export const init: InitOf<typeof LogShape> = ({ key, id }) => ({
  model: { key, id, following: true },
});

export const updates: UpdatesOf<typeof LogShape> = {
  FollowChanged: ({ following }) => ({ model: { following } }),
};
