import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { pin } from './commands.ts';
import type { NotesShape } from './shared/index.ts';

export const init: InitOf<typeof NotesShape> = () => ({
  model: { kept: [] },
});

export const updates: UpdatesOf<typeof NotesShape> = {
  Edited: ({ id }, { model }) =>
    model.kept.includes(id) ? {} : { model: { kept: [...model.kept, id] } },
  PinChanged: ({ id, pinned }) => ({ command: pin({ id, pinned }) }),
  Settled: ({ id }, { model }) => ({
    model: { kept: model.kept.filter((kept) => kept !== id) },
  }),
};
