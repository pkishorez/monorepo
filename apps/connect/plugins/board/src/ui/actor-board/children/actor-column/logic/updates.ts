import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { add } from './commands.ts';
import type { ColumnShape } from './shared/index.ts';

export const init: InitOf<typeof ColumnShape> = ({ column }) => ({
  model: { column, text: '' },
});

export const updates: UpdatesOf<typeof ColumnShape> = {
  Drafted: ({ text }) => ({ model: { text } }),
  AddAsked: (_, { model }) => {
    const title = model.text.trim();
    return title === ''
      ? {}
      : {
          model: { text: '' },
          command: add({ column: model.column, title }),
        };
  },
  AddEnded: ({ title, added }, { model }) =>
    !added && model.text === '' ? { model: { text: title } } : {},
  DraggedOver: ({ before }, { model }) => ({
    emit: { _tag: 'DraggedOver', column: model.column, before },
  }),
  DragLeft: (_, { model }) => ({
    emit: { _tag: 'DragLeft', column: model.column },
  }),
  Dropped: ({ before }, { model }) => ({
    emit: { _tag: 'Dropped', column: model.column, before },
  }),
  CardRenamed: ({ id, title }) => ({ emit: { _tag: 'Renamed', id, title } }),
  CardMoved: ({ id, column }) => ({
    emit: { _tag: 'Moved', id, column, before: null },
  }),
  CardDragStarted: ({ id }) => ({ emit: { _tag: 'DragStarted', id } }),
  CardDragEnded: () => ({ emit: { _tag: 'DragEnded' } }),
};
