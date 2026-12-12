import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { SessionShape } from './shared/index.ts';

export const init: InitOf<typeof SessionShape> = ({ session, turn }) => ({
  model: { session, turn },
});

export const updates: UpdatesOf<typeof SessionShape> = {
  Wrote: ({ session }) => ({ emit: { _tag: 'Saved', session } }),
  ApprovalWrote: ({ approval }) => ({ emit: { _tag: 'Asked', approval } }),
};
