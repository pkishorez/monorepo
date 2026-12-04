import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { HarnessShape } from './shared/index.ts';

export const init: InitOf<typeof HarnessShape> = ({ harness }) => ({
  model: { harness },
  state: { _tag: 'Checking' },
});

export const updates: UpdatesOf<typeof HarnessShape> = {
  Checked: ({ round, found, models }) => ({
    state:
      found._tag === 'Ready'
        ? { _tag: 'Ready', version: found.version }
        : { _tag: 'Unready', found },
    emit: { _tag: 'Found', round, found, models: [...models] },
  }),
};
