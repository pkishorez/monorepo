import { Schema } from 'effect';
import { ConnectUiHost, InstanceApi } from '@kestack/connect-plugin/ui';
import { Page } from '@kestack/kabuki/routing';
import { Card, Column } from '@kestack/connect-plugin-board/api';

export const Move = Schema.Struct({
  id: Schema.String,
  column: Column,
  before: Schema.NullOr(Schema.String),
});
export type Move = typeof Move.Type;

export const Moving = Schema.Struct({ ...Move.fields, at: Schema.Finite });

const Drop = Schema.Struct({
  column: Column,
  before: Schema.NullOr(Schema.String),
});

export const BoardShape = Page.define({
  description:
    'The board on its one Computer: its cards in To do, Doing and Done, dragged or moved between columns, every change shown live from any device.',
  path: '/',
  requires: [ConnectUiHost, InstanceApi],
  model: {
    cards: Schema.NullOr(Schema.Array(Card)),
    failed: Schema.NullOr(Schema.String),
    computer: Schema.String,
    renaming: Schema.Record(Schema.String, Schema.String),
    moving: Schema.NullOr(Moving),
    moves: Schema.Finite,
    dragging: Schema.NullOr(Schema.String),
    drop: Schema.NullOr(Drop),
  },
  message: {
    Watched: { cards: Schema.Array(Card) },
    WatchFailed: { why: Schema.String },
    ComputerNamed: { name: Schema.String },
    RenameAsked: { id: Schema.String, title: Schema.String },
    RenameEnded: { id: Schema.String },
    MoveAsked: Move.fields,
    MoveEnded: { at: Schema.Finite },
    DragStarted: { id: Schema.String },
    DragEnded: {},
    DraggedOver: Drop.fields,
    DragLeft: { column: Column },
    Dropped: Drop.fields,
  },
});
