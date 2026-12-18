import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { open } from './commands.js';
import type { HomeShape } from './shared/index.js';

export const init: InitOf<typeof HomeShape> = () => ({
  model: { recent: null },
  state: { _tag: 'Choosing', refusal: null },
});

export const updates: UpdatesOf<typeof HomeShape> = {
  Listed: ({ recent }) => ({ model: { recent } }),
  OpenAsked: ({ path }, { state }) =>
    state._tag === 'Opening' || path.trim() === ''
      ? {}
      : {
          state: { _tag: 'Opening', path: path.trim() },
          command: open({ path: path.trim() }),
        },
  Opened: ({ path }) => ({
    state: { _tag: 'Choosing', refusal: null },
    emit: { _tag: 'Opened', path },
  }),
  Refused: ({ message }) => ({
    state: { _tag: 'Choosing', refusal: message },
  }),
};
