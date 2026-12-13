import { Effect, Layer, Schema, Stream } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { Action, Plugin } from '@kestack/connect-plugin';
import {
  PluginCannotRun,
  Plugin as Server,
} from '@kestack/connect-plugin/server';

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

export const EchoPlugin = Plugin.define({
  name: 'echo',
  title: 'Echo',
  about: 'Says back what it is told, and remembers notes in its data folder.',
  minCli: '0.0.0',
  tables: [notesTable],
  actions: [
    Action.query('echo', {
      for: 'rpc',
      input: { text: Schema.String },
      output: Schema.String,
    }),
    Action.stream('count', {
      input: { to: Schema.Number },
      output: Schema.Number,
    }),
    Action.mutation('remember', {
      for: 'rpc',
      input: { text: Schema.String },
      output: Schema.Array(Schema.String),
      risk: 'safe',
    }),
    Action.mutation('keep', {
      for: 'rpc',
      risk: 'safe',
      input: { file: Schema.String },
      output: Schema.Struct({
        url: Schema.String,
        all: Schema.Array(Schema.String),
      }),
    }),
    Action.query('echo_text', {
      about: 'Says back the text it is given.',
      for: 'mcp',
      input: { text: Schema.String },
      output: Schema.Struct({ text: Schema.String }),
    }),
  ],
});

export const Echo = EchoPlugin.rpc;

const remember = (text: string) =>
  Effect.gen(function* () {
    yield* notesTable.entities.notes.insert({
      id: crypto.randomUUID(),
      list: 'all',
      at: Date.now() + performance.now(),
      text,
    });
    const { items } = yield* notesTable.entities.notes.query('primary', {
      pk: { list: 'all' },
      '>=': null,
    });
    return items
      .map(({ value }) => value)
      .sort((a, b) => a.at - b.at)
      .map((note) => note.text);
  }).pipe(Effect.orDie);

export const echoServer = Server.server(EchoPlugin, {
  layer: Layer.effectDiscard(Server.status('finding its notes')),
  handlers: {
    echo: ({ text }) => Effect.succeed(text),
    count: ({ to }) => Stream.range(1, to),
    remember: ({ text }) => remember(text),
    keep: ({ file }) =>
      Effect.gen(function* () {
        const files = yield* Server.files;
        yield* Effect.orDie(files.write(file, new TextEncoder().encode(file)));
        return { url: files.url(file), all: yield* Effect.orDie(files.list()) };
      }),
    echo_text: ({ text }) => Effect.succeed({ text }),
  },
});

export const failingServer = Server.server(EchoPlugin, {
  layer: Layer.effectDiscard(
    Effect.gen(function* () {
      yield* Server.status('reading its config');
      yield* Effect.sync(() => console.error('no config at ~/.echo'));
      return yield* Effect.fail(
        new PluginCannotRun({ why: 'its config file is missing' }),
      );
    }),
  ),
  handlers: {
    echo: ({ text }) => Effect.succeed(text),
    count: ({ to }) => Stream.range(1, to),
    remember: ({ text }) => remember(text),
    keep: () => Effect.die('never'),
    echo_text: ({ text }) => Effect.succeed({ text }),
  },
});
