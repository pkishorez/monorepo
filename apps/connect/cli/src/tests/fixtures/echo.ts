import { Effect, Schema, Stream } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { Rpc, RpcGroup } from 'effect/rpc';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { Directory, Plugin } from '@kestack/connect-plugin';

export const Echo = RpcGroup.make(
  Rpc.make('echo', {
    payload: { text: Schema.String },
    success: Schema.String,
  }),
  Rpc.make('count', {
    payload: { to: Schema.Number },
    success: Schema.Number,
    stream: true,
  }),
  Rpc.make('remember', {
    payload: { text: Schema.String },
    success: Schema.Array(Schema.String),
  }),
  Rpc.make('directory', { success: Directory, stream: true }),
  Rpc.make('assets', {
    payload: { file: Schema.String },
    success: Schema.Struct({
      ref: Schema.String,
      all: Schema.Array(Schema.String),
    }),
  }),
);

const EchoTools = Toolkit.make(
  Tool.make('echo', {
    description: 'Says back the text it is given.',
    parameters: Schema.Struct({ text: Schema.String }),
    success: Schema.Struct({ text: Schema.String }),
  }),
);

export const EchoPlugin = Plugin.define({
  name: 'echo',
  title: 'Echo',
  about: 'Says back what it is told, and remembers notes in its data folder.',
  api: Echo,
  tools: EchoTools,
});

const definition = StdTable.define('notes').primary('pk', 'sk').build();

const notes = definition
  .entity(
    EntityESchema.make('Note', 'id', {
      list: Schema.String,
      at: Schema.Finite,
      text: Schema.String,
    }).build(),
  )
  .primary({ pk: ['list'] })
  .build();

const notesTable = StdTable.make(definition, { notes });

export const echoServer = Plugin.server(
  EchoPlugin,
  Effect.gen(function* () {
    yield* Plugin.status('finding its notes');
    const table = yield* Plugin.table(notesTable);
    const directory = yield* Plugin.directory;
    const assets = yield* Plugin.assets;
    const remember = (text: string) =>
      Effect.gen(function* () {
        yield* notesTable.notes.insert({
          id: crypto.randomUUID(),
          list: 'all',
          at: Date.now() + performance.now(),
          text,
        });
        const { items } = yield* notesTable.notes.query('primary', {
          pk: { list: 'all' },
          '>=': null,
        });
        return items
          .map(({ value }) => value)
          .sort((a, b) => a.at - b.at)
          .map((note) => note.text);
      }).pipe(Effect.provideContext(table), Effect.orDie);
    return {
      api: {
        echo: ({ text }) => Effect.succeed(text),
        count: ({ to }) => Stream.range(1, to),
        remember: ({ text }) => remember(text),
        directory: () => directory,
        assets: ({ file }) =>
          Effect.map(assets.list, (all) => ({ ref: assets.ref(file), all })),
      },
      tools: { echo: ({ text }) => Effect.succeed({ text }) },
    };
  }),
  { tables: [notesTable] },
);

export const failingServer = Plugin.server(
  EchoPlugin,
  Effect.gen(function* () {
    yield* Plugin.status('reading its config');
    yield* Effect.sync(() => console.error('no config at ~/.echo'));
    return yield* Plugin.cannotRun('its config file is missing');
  }),
);
