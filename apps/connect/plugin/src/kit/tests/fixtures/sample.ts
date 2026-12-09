import { Effect, Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { HttpRouter, HttpServerResponse } from 'effect/http';
import { Rpc, RpcGroup } from 'effect/rpc';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { Directory, Plugin } from '../../../contract/index.js';

export const SampleApi = RpcGroup.make(
  Rpc.make('Echo', {
    payload: { text: Schema.String },
    success: Schema.String,
  }),
  Rpc.make('Remember', {
    payload: { text: Schema.String },
    success: Schema.Array(Schema.String),
  }),
  Rpc.make('Directory', { success: Directory, stream: true }),
);

const SampleTools = Toolkit.make(
  Tool.make('echo', {
    description: 'Says back the text it is given.',
    parameters: Schema.Struct({ text: Schema.String }),
    success: Schema.Struct({ text: Schema.String }),
  }),
);

export const SamplePlugin = Plugin.define({
  name: 'sample',
  title: 'Sample',
  about: 'Says back what it is told, and remembers notes.',
  api: SampleApi,
  tools: SampleTools,
});

const definition = StdTable.define('notes').primary('pk', 'sk').build();

const notes = definition
  .entity(
    EntityESchema.make('Note', 'id', {
      list: Schema.String,
      text: Schema.String,
    }).build(),
  )
  .primary({ pk: ['list'] })
  .build();

const notesTable = StdTable.make(definition, { notes });

export const sampleServer = Plugin.server(
  SamplePlugin,
  Effect.gen(function* () {
    yield* Plugin.status('opening its notes');
    const table = yield* Plugin.table(notesTable);
    const directory = yield* Plugin.directory;
    const remember = (text: string) =>
      Effect.gen(function* () {
        yield* notesTable.notes.insert({
          id: crypto.randomUUID(),
          list: 'all',
          text,
        });
        const { items } = yield* notesTable.notes.query('primary', {
          pk: { list: 'all' },
          '>=': null,
        });
        return items.map(({ value }) => value.text);
      }).pipe(Effect.provideContext(table), Effect.orDie);
    return {
      api: {
        Echo: ({ text }) => Effect.succeed(text),
        Remember: ({ text }) => remember(text),
        Directory: () => directory,
      },
      tools: { echo: ({ text }) => Effect.succeed({ text }) },
      http: [
        HttpRouter.route(
          'GET',
          '/hello',
          Effect.map(Plugin.caller, (caller) =>
            HttpServerResponse.text(`hello ${caller ?? 'nobody'}`),
          ),
        ),
      ],
    };
  }),
  { tables: [notesTable] },
);

export const brokenServer = Plugin.server(
  SamplePlugin,
  Effect.gen(function* () {
    yield* Plugin.status('reading its config');
    return yield* Plugin.cannotRun('its config file is missing');
  }),
);
