import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { keep } from './commands.ts';
import type { DevtoolsShape } from './shared/index.ts';

export const init: InitOf<typeof DevtoolsShape> = (input) => ({ model: input });

export const updates: UpdatesOf<typeof DevtoolsShape> = {
  Sized: ({ size }, { model }) => ({
    model: { size },
    command: keep({ size, tab: model.tab }),
  }),
  Toggled: (_, { model }) => {
    const size = model.size === 'min' ? 'half' : 'min';
    return { model: { size }, command: keep({ size, tab: model.tab }) };
  },
  Switched: ({ tab }, { model }) => ({
    model: { tab },
    command: keep({ size: model.size, tab }),
  }),
  Located: (_, { model }) =>
    model.size === 'full' ? { model: { size: 'half' } } : {},
};
