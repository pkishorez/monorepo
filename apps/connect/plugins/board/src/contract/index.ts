import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Plugin } from '@kestack/connect-plugin';

export const TITLE_MAX = 200;

export const COLUMNS = ['todo', 'doing', 'done'] as const;

export const Column = Schema.Literals(COLUMNS);

export const Title = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(TITLE_MAX),
);

export const Card = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  column: Column,
  rank: Schema.Finite,
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
});

export class CardNotFound extends Schema.TaggedError<CardNotFound>()(
  'CardNotFound',
  { id: Schema.String },
) {}

export const BoardApi = RpcGroup.make(
  Rpc.make('Watch', { success: Schema.Array(Card), stream: true }),
  Rpc.make('Add', {
    payload: { title: Title, column: Column },
    success: Card,
  }),
  Rpc.make('Move', {
    payload: {
      id: Schema.String,
      column: Column,
      before: Schema.NullOr(Schema.String),
    },
    success: Card,
    error: CardNotFound,
  }),
  Rpc.make('Rename', {
    payload: { id: Schema.String, title: Title },
    success: Card,
    error: CardNotFound,
  }),
  Rpc.make('Remove', {
    payload: { id: Schema.String },
    success: Schema.Void,
    error: CardNotFound,
  }),
);

const Where = Column.annotate({
  description:
    'A column of the board: "todo" (To do), "doing" (Doing) or "done" (Done).',
});

const ById = Schema.Struct({
  id: Schema.String.annotate({
    description: 'The id of the card, as list_cards gives it.',
  }),
});

export const Listed = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  column: Column,
  updatedAt: Schema.Finite,
});

export const BoardTools = Toolkit.make(
  Tool.make('list_cards', {
    description:
      'Every card on the board, column by column (todo, doing, done) and top to bottom within each, with its id, title, column and when it last changed (ms since the epoch).',
    parameters: Tool.EmptyParams,
    success: Schema.Struct({ cards: Schema.Array(Listed) }),
  }),
  Tool.make('add_card', {
    description:
      'Adds a card at the bottom of a column and gives it back with its id.',
    parameters: Schema.Struct({
      title: Title.annotate({
        description:
          'What the card is for, in one line of up to 200 characters.',
      }),
      column: Where,
    }),
    success: Card,
  }),
  Tool.make('move_card', {
    description:
      'Moves a card to the bottom of a column, the one it is in or another, and gives it back.',
    parameters: Schema.Struct({ id: ById.fields.id, column: Where }),
    success: Card,
    failure: CardNotFound,
  }),
  Tool.make('remove_card', {
    description: 'Removes a card from the board for good.',
    parameters: ById,
    success: Schema.Struct({ removed: Schema.String }),
    failure: CardNotFound,
  }),
);

export const BoardPlugin = Plugin.define({
  name: 'board',
  title: 'Board',
  about:
    'A kanban board kept on one Computer: cards in To do, Doing and Done, moved live from every device.',
  api: BoardApi,
  tools: BoardTools,
});

export type Column = typeof Column.Type;
export type Card = typeof Card.Type;
