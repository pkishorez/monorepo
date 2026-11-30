import type { UpdatesOf } from '@kestack/kabuki/types';
import type { ChatsShape } from './shared/index.ts';

export const updates: UpdatesOf<typeof ChatsShape> = {
  Picked: ({ key, chat }) => ({ emit: { _tag: 'Opened', key, chat } }),
};
