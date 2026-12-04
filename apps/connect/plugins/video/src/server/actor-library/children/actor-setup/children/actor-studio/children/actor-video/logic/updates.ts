import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { stateOf, type VideoShape } from './shared/index.ts';

export const init: InitOf<typeof VideoShape> = ({ id }) => ({
  state: { _tag: 'Opening' },
  model: { id },
});

export const updates: UpdatesOf<typeof VideoShape> = {
  Reached: ({ step }) => ({ state: { _tag: stateOf(step) } }),
};
