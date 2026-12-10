import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { SessionShape } from './shared/index.ts';

export const init: InitOf<typeof SessionShape> = ({ session }) => ({
  model: { session },
});

export const updates: UpdatesOf<typeof SessionShape> = {
  Wrote: ({ session }) => ({ emit: { _tag: 'Saved', session } }),
  Asked: ({ approval }) => ({ emit: { _tag: 'Asked', approval } }),
};
