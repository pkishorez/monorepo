import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Context, Effect, Layer, Schema, Stream } from 'effect';
import { McpServer, Tool, Toolkit } from 'effect/ai';
import { Rpc, RpcGroup } from 'effect/rpc';
import {
  Directory,
  Plugin,
  PluginHost,
  PluginSelf,
} from '../../plugin/index.js';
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
  Rpc.make('self', { success: PluginSelf }),
  Rpc.make('directory', { success: Directory, stream: true }),
);

export const EchoPlugin = Plugin.contract({
  name: 'echo',
  about: 'Says back what it is told, and remembers notes in its data folder.',
  api: Echo,
  mcp: true,
  ui: false,
});

class Notes extends Context.Service<
  Notes,
  { readonly remember: (text: string) => Effect.Effect<Array<string>> }
>()('Echo/server/Notes') {}

class Place extends Context.Service<
  Place,
  {
    readonly self: Effect.Effect<PluginSelf>;
    readonly directory: Stream.Stream<Directory>;
  }
>()('Echo/server/Place') {}

const placeLayer = Layer.effect(
  Place,
  Effect.map(PluginHost, (host) =>
    Place.of({ self: host.self, directory: host.directory }),
  ),
);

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
  services: Layer.mergeAll(notesLayer, placeLayer),
  api: Echo.toLayer({
    self: () => Effect.flatMap(Place, (place) => place.self),
    directory: () =>
      Stream.unwrap(Effect.map(Place, (place) => place.directory)),
    echo: ({ text }) => Effect.succeed(text),
    count: ({ to }) => Stream.range(1, to),
    remember: ({ text }) =>
      Effect.flatMap(Notes, (notes) => notes.remember(text)),
  }),
  mcp: McpServer.toolkit(EchoTools).pipe(Layer.provide(toolHandlers)),
});

export const runEcho = () => serve(EchoServer);
