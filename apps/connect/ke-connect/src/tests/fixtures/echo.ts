import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Context, Effect, Layer, Schema, Stream } from 'effect';
import { McpServer, Tool, Toolkit } from 'effect/ai';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Plugin, PluginHost } from '../../plugin/index.js';
import { serve } from '../../plugin/node.js';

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
);

export const EchoPlugin = Plugin.contract({
  name: 'echo',
  about: 'Says back what it is told, and remembers notes in its data folder.',
  api: Echo,
  mcp: true,
  computers: 'several',
  ui: false,
});

class Notes extends Context.Service<
  Notes,
  { readonly remember: (text: string) => Effect.Effect<Array<string>> }
>()('Echo/server/Notes') {}

const notesLayer = Layer.effect(
  Notes,
  Effect.gen(function* () {
    yield* Plugin.step('finding its notes');
    const host = yield* PluginHost;
    const data = host.folders?.data;
    if (data === undefined)
      return yield* Plugin.cannotRun('echo needs a data folder');
    const file = join(data, 'notes.txt');
    return Notes.of({
      remember: (text) =>
        Effect.sync(() => {
          appendFileSync(file, `${text}\n`);
          return existsSync(file)
            ? readFileSync(file, 'utf8').trim().split('\n')
            : [];
        }),
    });
  }),
);

const EchoTools = Toolkit.make(
  Tool.make('echo', {
    description: 'Says back the text it is given.',
    parameters: Schema.Struct({ text: Schema.String }),
    success: Schema.Struct({ text: Schema.String }),
  }),
);

const toolHandlers = EchoTools.toLayer({
  echo: ({ text }) => Effect.succeed({ text }),
});

export const EchoServer = Plugin.server(EchoPlugin, {
  services: notesLayer,
  api: Echo.toLayer({
    echo: ({ text }) => Effect.succeed(text),
    count: ({ to }) => Stream.range(1, to),
    remember: ({ text }) =>
      Effect.flatMap(Notes, (notes) => notes.remember(text)),
  }),
  mcp: McpServer.toolkit(EchoTools).pipe(Layer.provide(toolHandlers)),
});

export const runEcho = () => serve(EchoServer);
