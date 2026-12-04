import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { StdTableService } from '@kestack/std-toolkit/db';
import {
  Card,
  CardNotFound,
  Column,
  Listed,
} from '../../../../contract/index.ts';
import { boardTable } from '../../../db/index.ts';

export const SHELF = 'board';

export const Ranked = Schema.Struct({ id: Schema.String, rank: Schema.Finite });
export type Ranked = typeof Ranked.Type;

const Before = Schema.NullOr(Schema.String);

export const BoardShape = Actor.define('Board', {
  description:
    'The board kept on this Computer: its cards in To do, Doing and Done, read from the table once, then each change written to the table before the board holds it, and shown to every watcher.',
  requires: [StdTableService(boardTable.logicalName)],
  model: { cards: Schema.Array(Card) },
  state: Schema.TaggedUnion({
    Opening: {},
    Open: {},
    Failed: { why: Schema.String },
  }),
  message: Schema.TaggedUnion({
    Opened: { cards: Schema.Array(Card) },
    OpenFailed: { why: Schema.String },
    Added: { card: Card },
    Moved: {
      id: Schema.String,
      column: Column,
      updatedAt: Schema.Finite,
      ranks: Schema.Array(Ranked),
    },
    Renamed: { card: Card },
    Removed: { id: Schema.String },
  }),
  operations: {
    watch: { stream: Schema.Array(Card) },
    list: { result: Schema.Struct({ cards: Schema.Array(Listed) }) },
    add: { args: { title: Schema.String, column: Column }, result: Card },
    move: {
      args: { id: Schema.String, column: Column, before: Before },
      result: Card,
      error: CardNotFound,
    },
    rename: {
      args: { id: Schema.String, title: Schema.String },
      result: Card,
      error: CardNotFound,
    },
    remove: {
      args: { id: Schema.String },
      result: Schema.Void,
      error: CardNotFound,
    },
  },
});
