import { Effect, Schema } from 'effect';
import { Actor } from '../../../core/index.ts';

export const Counter = Actor.define('Counter', {
  model: { count: Schema.Number },
  message: { Bumped: {} },
}).build({
  init: () => ({ model: { count: 0 } }),
  on: { Bumped: (_, { model }) => ({ model: { count: model.count + 1 } }) },
});

export const Row = Actor.define('Row', {
  input: { text: Schema.String },
  props: { selected: Schema.Boolean },
  model: { text: Schema.String, bumps: Schema.Number },
  message: { Bumped: {} },
}).build({
  init: ({ text }) => ({ model: { text, bumps: 0 } }),
  on: {
    Bumped: (_, { model }) => ({ model: { ...model, bumps: model.bumps + 1 } }),
  },
});

export const Header = Actor.define('Header', {
  model: { clicks: Schema.Number },
  message: { Clicked: {} },
}).build({
  init: () => ({ model: { clicks: 0 } }),
  on: { Clicked: (_, { model }) => ({ model: { clicks: model.clicks + 1 } }) },
});

export const List = Actor.define('List', {
  model: {
    ids: Schema.Array(Schema.String),
    selected: Schema.String,
    title: Schema.String,
  },
  message: {
    Arranged: { ids: Schema.Array(Schema.String) },
    Selected: { id: Schema.String },
    Retitled: { title: Schema.String },
  },
}).build({
  init: () => ({
    model: { ids: ['a', 'b', 'c'], selected: 'a', title: 'List' },
  }),
  children: {
    header: Actor.child(Header),
    rows: Actor.child(Row, {
      each: ({ model }) => model.ids,
      input: (_, id) => ({ text: id }),
      props: ({ model }, id) => ({ selected: id === model.selected }),
    }),
  },
  on: {
    Arranged: ({ ids }, { model }) => ({ model: { ...model, ids } }),
    Selected: ({ id }, { model }) => ({ model: { ...model, selected: id } }),
    Retitled: ({ title }, { model }) => ({ model: { ...model, title } }),
  },
});

export const Shelf = Actor.define('Shelf', {
  model: { ids: Schema.Array(Schema.String), ticks: Schema.Number },
  message: { Dropped: {}, Ticked: {} },
}).build({
  init: () => ({ model: { ids: ['x'], ticks: 0 } }),
  children: {
    lists: Actor.child(List, { each: ({ model }) => model.ids }),
  },
  on: {
    Dropped: (_, { model }) => ({ model: { ...model, ids: [] } }),
    Ticked: (_, { model }) => ({
      model: { ...model, ticks: model.ticks + 1 },
    }),
  },
});

export const Lamp = Actor.define('Lamp', {
  model: { on: Schema.Boolean },
  message: { Toggled: {} },
}).build({
  init: () => ({ model: { on: true } }),
  children: {
    shade: Actor.child(Header, { while: ({ model }) => model.on }),
  },
  on: { Toggled: (_, { model }) => ({ model: { on: !model.on } }) },
});

export const Editor = Actor.define('Editor', {
  model: { draft: Schema.String },
  state: { Editing: {}, Saving: { since: Schema.Number } },
  message: { Typed: { text: Schema.String }, Saved: {} },
}).build({
  init: () => ({ model: { draft: '' }, state: { _tag: 'Editing' } }),
  states: {
    Editing: {
      on: {
        Typed: ({ text }) => ({ model: { draft: text } }),
        Saved: (_, { at }) => ({ state: { _tag: 'Saving', since: at } }),
      },
    },
  },
});

export const Greeting = Actor.define('Greeting', {
  model: { name: Schema.String },
  message: { Named: { name: Schema.String } },
  data: { hello: { schema: Schema.String } },
}).build({
  init: () => ({ model: { name: 'a' } }),
  on: { Named: ({ name }) => ({ model: { name } }) },
  data: {
    hello: {
      args: ({ model }) => model.name,
      read: ({ args, set }) =>
        args === 'slow' ? Effect.never : set(`hello ${args}`),
    },
  },
});

export const Ticker = Actor.define('Ticker', {
  model: { count: Schema.Number },
}).build({ init: () => ({ model: { count: 0 } }) });

export const Page = Actor.define('Page', {}).build({
  children: { ticker: Actor.child(Ticker) },
});
