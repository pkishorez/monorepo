import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { AccountShape } from './shared/index.ts';

export const init: InitOf<typeof AccountShape> = ({ id }) => ({
  model: { id },
  state: { _tag: 'Loading' },
});

export const updates: UpdatesOf<typeof AccountShape> = {
  ComputersListed: ({ computers }) => ({
    state:
      computers.length === 0
        ? { _tag: 'Onboarding' }
        : { _tag: 'Connected', computers },
  }),
};
