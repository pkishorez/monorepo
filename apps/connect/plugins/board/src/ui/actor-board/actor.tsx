import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { COLUMNS } from '@kestack/connect-plugin-board/api';
import { Column, ColumnView } from './children/actor-column/index.ts';
import {
  BoardShape,
  columnOf,
  columnPropsOf,
  init,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Board = BoardShape.build({
  init,
  on: updates,
  workers,
  children: {
    column: Actor.child(Column, {
      each: () => COLUMNS,
      input: (_, key) => ({ column: columnOf(key) }),
      props: columnPropsOf,
      emits: {
        Renamed: ({ id, title }) => ({ _tag: 'RenameAsked', id, title }),
        Moved: ({ id, column, before }) => ({
          _tag: 'MoveAsked',
          id,
          column,
          before,
        }),
        DragStarted: ({ id }) => ({ _tag: 'DragStarted', id }),
        DragEnded: () => ({ _tag: 'DragEnded' }),
        DraggedOver: ({ column, before }) => ({
          _tag: 'DraggedOver',
          column,
          before,
        }),
        DragLeft: ({ column }) => ({ _tag: 'DragLeft', column }),
        Dropped: ({ column, before }) => ({ _tag: 'Dropped', column, before }),
      },
    }),
  },
});

export const BoardView = View.make(Board, (self) => (
  <Body
    {...self}
    columns={self.children.column.map((column) => (
      <ColumnView key={column.key} instance={column} />
    ))}
  />
));
