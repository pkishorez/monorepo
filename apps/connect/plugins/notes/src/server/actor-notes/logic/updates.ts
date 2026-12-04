import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { Note } from '../../../contract/index.ts';
import type { NotesShape } from './shared/index.ts';

const inOrder = (notes: ReadonlyArray<Note>): ReadonlyArray<Note> =>
  [...notes].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt,
  );

export const init: InitOf<typeof NotesShape> = () => ({
  state: { _tag: 'Opening' },
  model: { notes: [], turns: [] },
});

export const updates: UpdatesOf<typeof NotesShape> = {
  Asked: ({ turn }, { model }) => ({
    model: { turns: [...model.turns, turn] },
  }),
  Wrote: ({ note }, { model }) => ({
    model: {
      notes: inOrder([...model.notes.filter(({ id }) => id !== note.id), note]),
    },
  }),
  Removed: ({ id }, { model }) => ({
    model: { notes: model.notes.filter((note) => note.id !== id) },
  }),
  Finished: ({ turn }, { model }) =>
    model.turns.includes(turn)
      ? { model: { turns: model.turns.filter((kept) => kept !== turn) } }
      : {},
};

export const openingUpdates: UpdatesOf<typeof NotesShape, 'Opening'> = {
  Opened: ({ notes }) => ({
    state: { _tag: 'Open' },
    model: { notes: inOrder(notes) },
  }),
  OpenFailed: ({ why }) => ({ state: { _tag: 'Failed', why } }),
};
