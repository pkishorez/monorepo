import type { UpdatesOf } from '@kestack/kabuki/types';
import type { FilesShape } from './shared/index.ts';

export const updates: UpdatesOf<typeof FilesShape> = {
  Removed: ({ id }) => ({ emit: { _tag: 'Removed', id } }),
};
