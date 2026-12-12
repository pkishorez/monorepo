import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

export const FILTERS = ['All', 'Active', 'Done'] as const;
export type Filter = (typeof FILTERS)[number];

export const Todo = Actor.define('Todo', {
  input: Schema.Struct({ text: Schema.String }),
  props: Schema.Struct({ filter: Schema.Literals(FILTERS) }),
  state: Schema.TaggedUnion({ Active: {}, Done: {} }),
  model: Schema.Struct({ text: Schema.String }),
  message: Schema.TaggedUnion({ Toggled: {} }),
});

export const TodoLive = Todo.build({
  init: ({ text }) => ({ state: { _tag: 'Active' }, model: { text } }),
  states: {
    Active: { on: { Toggled: () => ({ state: { _tag: 'Done' } }) } },
    Done: { on: { Toggled: () => ({ state: { _tag: 'Active' } }) } },
  },
});

export const Todos = Actor.define('Todos', {
  state: Schema.TaggedUnion({ All: {}, Active: {}, Done: {} }),
  model: Schema.Struct({
    items: Schema.Array(
      Schema.Struct({ id: Schema.String, text: Schema.String }),
    ),
    next: Schema.Number,
  }),
  message: Schema.TaggedUnion({
    Added: { text: Schema.String },
    Filtered: { to: Schema.Literals(FILTERS) },
  }),
});

export const TodosLive = Todos.build({
  init: () => ({ state: { _tag: 'All' }, model: { items: [], next: 0 } }),
  children: {
    todos: Actor.child(TodoLive, {
      each: ({ model }) => model.items.map((item) => item.id),
      input: ({ model }, id) => ({
        text: model.items.find((item) => item.id === id)?.text ?? '',
      }),
      props: ({ state }) => ({ filter: state._tag }),
    }),
  },
  on: {
    Added: ({ text }, { model }) => ({
      model: {
        items: [...model.items, { id: `${model.next}`, text }],
        next: model.next + 1,
      },
    }),
    Filtered: ({ to }) => ({ state: { _tag: to } }),
  },
});
