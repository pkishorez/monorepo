import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ConnectUiHost, InstanceApi } from '@kestack/connect-plugin/ui';
import { Column } from '@kestack/connect-plugin-board/api';

export const CardArgs = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const CardShape = Actor.define('Card', {
  description:
    'One card on the board: its title renamed in place, the card dragged or moved to the column beside it, or deleted once the App confirms it.',
  requires: [ConnectUiHost, InstanceApi],
  input: Schema.Struct({ id: Schema.String }),
  props: { title: Schema.String, column: Column, dragging: Schema.Boolean },
  model: {
    id: Schema.String,
    editing: Schema.Boolean,
    draft: Schema.String,
  },
  message: {
    EditStarted: asked(
      {},
      'Start renaming this card in place, its title as the draft',
    ),
    Drafted: asked(
      { title: Schema.String },
      'Type the new title of this card, without saving it yet',
    ),
    EditSaved: asked(
      {},
      'Save the drafted title; a blank or unchanged one saves nothing',
    ),
    EditCancelled: asked({}, 'Stop renaming this card and keep its title'),
    MoveAsked: asked(
      { column: Column },
      'Move this card to the end of the column beside it',
    ),
    RemoveAsked: asked(
      {},
      'Delete this card from the board, on every device, once the App confirms it',
    ),
    DragStarted: asked({}, 'Start dragging this card'),
    DragEnded: asked({}, 'Stop dragging this card, dropped or not'),
  },
  emits: {
    Renamed: { title: Schema.String },
    Moved: { column: Column },
    DragStarted: {},
    DragEnded: {},
  },
});
