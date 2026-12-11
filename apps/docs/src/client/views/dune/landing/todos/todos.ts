import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

export const FILTERS = ['Active', 'Completed'] as const;
export type Filter = (typeof FILTERS)[number];

export type Item = {
  readonly id: string;
  readonly text: string;
  readonly done: boolean;
};

export const Todos = Actor.define('Todos', {
  state: Schema.TaggedUnion({ Active: {}, Completed: {} }),
  model: Schema.Struct({
    items: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        text: Schema.String,
        done: Schema.Boolean,
      }),
    ),
    next: Schema.Number,
  }),
  message: Schema.TaggedUnion({
    Added: { text: Schema.String },
    Toggled: { id: Schema.String },
    Removed: { id: Schema.String },
    ClearedCompleted: {},
    Filtered: { to: Schema.Literals(FILTERS) },
  }),
});

export const SEED: ReadonlyArray<Omit<Item, 'id'>> = [
  { text: 'Book the flights to Lisbon', done: false },
  { text: 'Send Sam the photos from the trip', done: false },
  { text: 'Water the plants', done: false },
  { text: 'Renew the passport', done: true },
  { text: 'Pick a restaurant for Friday', done: true },
];

export const TodosLive = Todos.build({
  init: () => ({
    state: { _tag: 'Active' },
    model: {
      items: SEED.map((item, i) => ({ id: `${i}`, ...item })),
      next: SEED.length,
    },
  }),
  on: {
    Added: ({ text }, { model }) => ({
      model: {
        items: [{ id: `${model.next}`, text, done: false }, ...model.items],
        next: model.next + 1,
      },
    }),
    Toggled: ({ id }, { model }) => ({
      model: {
        ...model,
        items: model.items.map((item) =>
          item.id === id ? { ...item, done: !item.done } : item,
        ),
      },
    }),
    Removed: ({ id }, { model }) => ({
      model: { ...model, items: model.items.filter((item) => item.id !== id) },
    }),
    ClearedCompleted: (_, { model }) => ({
      model: { ...model, items: model.items.filter((item) => !item.done) },
    }),
    Filtered: ({ to }) => ({ state: { _tag: to } }),
  },
});
