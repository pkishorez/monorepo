import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ConnectUiHost, InstanceApi } from '@kestack/connect-plugin/ui';
import { Card, Column } from '@kestack/connect-plugin-board/api';

export const TITLES: Record<Column, string> = {
  todo: 'To do',
  doing: 'Doing',
  done: 'Done',
};

export const AddArgs = Schema.Struct({ column: Column, title: Schema.String });

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

const Before = Schema.NullOr(Schema.String);

export const ColumnShape = Actor.define('Column', {
  description:
    'One column of the board: its cards top to bottom, where a dragged card would land in it, and a new card added at its end.',
  requires: [ConnectUiHost, InstanceApi],
  input: Schema.Struct({ column: Column }),
  props: {
    cards: Schema.Array(Card),
    dragging: Schema.NullOr(Schema.String),
    showsDrop: Schema.Boolean,
    dropBefore: Before,
  },
  model: { column: Column, text: Schema.String },
  message: {
    Drafted: asked(
      { text: Schema.String },
      'Type the title of a new card for this column, without adding it yet',
    ),
    AddAsked: asked(
      {},
      'Add the typed card at the end of this column; a blank title adds nothing',
    ),
    AddEnded: { title: Schema.String, added: Schema.Boolean },
    DraggedOver: asked(
      { before: Before },
      'Show where the dragged card would land in this column: above the card with this id, or at the end for null',
    ),
    DragLeft: asked(
      {},
      'The dragged card left this column, so it shows no landing place',
    ),
    Dropped: asked(
      { before: Before },
      'Drop the dragged card in this column, above the card with this id, or at the end for null',
    ),
    CardRenamed: { id: Schema.String, title: Schema.String },
    CardMoved: { id: Schema.String, column: Column },
    CardDragStarted: { id: Schema.String },
    CardDragEnded: {},
  },
  emits: {
    Renamed: { id: Schema.String, title: Schema.String },
    Moved: { id: Schema.String, column: Column, before: Before },
    DragStarted: { id: Schema.String },
    DragEnded: {},
    DraggedOver: { column: Column, before: Before },
    DragLeft: { column: Column },
    Dropped: { column: Column, before: Before },
  },
});
