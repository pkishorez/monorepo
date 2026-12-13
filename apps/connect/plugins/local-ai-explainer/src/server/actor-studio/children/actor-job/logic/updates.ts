import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { JobShape } from './shared/index.ts';
export const init: InitOf<typeof JobShape> = ({ id }) => ({ model: { id } });
export const updates: UpdatesOf<typeof JobShape> = {
  Settled: () => ({ emit: { _tag: 'Finished' } }),
};
