import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { ChatShape } from './shared/index.ts';

export const init: InitOf<typeof ChatShape> = (asked) => ({ model: asked });

export const updates: UpdatesOf<typeof ChatShape> = {
  Ended: () => ({ emit: { _tag: 'Answered' } }),
};
