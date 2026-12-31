import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import {
  Context,
  Effect,
  Layer,
  Option,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { Scope } from 'effect';
import { McpSchema, McpServer, Tool, Toolkit } from 'effect/ai';
import { FetchHttpClient, HttpRouter, HttpServer } from 'effect/http';
import type { HttpClient } from 'effect/http';
import { describe, expect, it } from 'vitest';
import {
  askPage,
  askTool,
  askTools,
  mcpRoute,
  offerTools,
  pageUri,
} from '../index.ts';
import type { McpAddress, OfferedTool } from '../index.ts';

const KEY = 'the-right-key';

class NoName extends Schema.TaggedError<NoName>()('NoName', {}) {
  override get message() {
    return 'Say who to greet';
  }
}

const Greetings = Toolkit.make(
  Tool.make('greet', {
    description: 'Greets someone',
    parameters: Schema.Struct({ name: Schema.String }),
    success: Schema.Struct({ said: Schema.String }),
    failure: NoName,
  }).annotate(Tool.Readonly, true),
);

const greetings = McpServer.toolkit(Greetings).pipe(
  Layer.provide(
    Greetings.toLayer({
      greet: ({ name }) =>
        name === ''
          ? Effect.fail(new NoName())
          : Effect.succeed({ said: `Hello, ${name}` }),
    }),
  ),
);

const serving = <R>(tools: Layer.Layer<never, never, R>) =>
  Effect.map(
    Layer.build(
      HttpRouter.serve(
        mcpRoute(tools, {
          name: 'test',
          version: '1.0.0',
          path: '/mcp',
          key: KEY,
        }),
        { disableLogger: true, disableListenLog: true },
      ).pipe(
        Layer.provideMerge(
          NodeHttpServer.layer(createServer, { host: '127.0.0.1', port: 0 }),
        ),
      ),
    ),
    (built): McpAddress => ({
      url: `${HttpServer.formatAddress(Context.get(built, HttpServer.HttpServer).address)}/mcp`,
      key: KEY,
    }),
  );

const run = <A, E>(
  test: Effect.Effect<A, E, Scope.Scope | HttpClient.HttpClient>,
) =>
  Effect.runPromise(
    Effect.scoped(test).pipe(
      Effect.provide(FetchHttpClient.layer),
      Effect.timeout('5 seconds'),
    ),
  );

describe('mcpRoute', () => {
  it('lists its tools and calls them, for whoever has the key', () =>
    run(
      Effect.gen(function* () {
        const address = yield* serving(greetings);
        const [greet] = yield* askTools(address);
        expect(greet).toMatchObject({
          name: 'greet',
          description: 'Greets someone',
          annotations: { readOnlyHint: true },
        });
        const answer = yield* askTool(address, greet!, { name: 'Ada' });
        expect(answer.structuredContent).toEqual({ said: 'Hello, Ada' });
        const failed = yield* askTool(address, greet!, { name: '' });
        expect(failed).toMatchObject({
          isError: true,
          content: [{ text: 'Say who to greet' }],
        });
      }),
    ));

  it('refuses any other key, and none', () =>
    run(
      Effect.gen(function* () {
        const { url } = yield* serving(greetings);
        const refused = yield* Effect.flip(askTools({ url, key: 'guess' }));
        expect(refused.reason).toMatchObject({ status: 401 });
        const answer = yield* Effect.promise(() =>
          fetch(url, { method: 'POST' }),
        );
        expect(answer.status).toBe(401);
      }),
    ));
});

describe('offerTools', () => {
  it('passes on the tools another server has now, and drops those that left', () =>
    run(
      Effect.gen(function* () {
        const far = yield* serving(greetings);
        const http = yield* Effect.context<HttpClient.HttpClient>();
        const [greet] = yield* askTools(far);
        const passedOn: OfferedTool = {
          tool: { ...greet!, name: 'far_greet' },
          call: (args) =>
            askTool(far, greet!, args).pipe(
              Effect.orDie,
              Effect.provideContext(http),
            ),
        };
        const list = yield* SubscriptionRef.make<ReadonlyArray<OfferedTool>>([
          passedOn,
        ]);
        const near = yield* serving(
          offerTools(SubscriptionRef.get(list), SubscriptionRef.changes(list)),
        );
        const [found] = yield* askTools(near);
        expect(found?.name).toBe('far_greet');
        expect(
          (yield* askTool(near, found!, { name: 'Ada' })).structuredContent,
        ).toEqual({ said: 'Hello, Ada' });
        yield* SubscriptionRef.set(list, []);
        yield* SubscriptionRef.changes(list).pipe(Stream.runHead);
        yield* Effect.sleep('20 millis');
        expect(yield* askTools(near)).toEqual([]);
        yield* SubscriptionRef.set(list, [passedOn]);
        yield* Effect.sleep('20 millis');
        expect(yield* askTools(near)).toHaveLength(1);
      }),
    ));

  it('serves the page of a tool’s cards, for as long as that tool is there', () =>
    run(
      Effect.gen(function* () {
        const uri = 'ui://todos/one.html';
        const withPage: OfferedTool = {
          tool: new McpSchema.Tool({
            name: 'todos_show',
            inputSchema: { type: 'object', properties: {} },
            _meta: { ui: { resourceUri: uri } },
          }),
          call: () =>
            Effect.succeed(new McpSchema.CallToolResult({ content: [] })),
          page: Effect.succeed('<p>Todos</p>'),
        };
        const list = yield* SubscriptionRef.make<ReadonlyArray<OfferedTool>>([
          withPage,
        ]);
        const near = yield* serving(
          offerTools(SubscriptionRef.get(list), Stream.empty),
        );
        const [show] = yield* askTools(near);
        expect(pageUri(show!)).toBe(uri);
        expect(yield* askPage(near, show!)).toBe('<p>Todos</p>');
        yield* SubscriptionRef.set(list, []);
        expect(
          yield* askPage(near, show!).pipe(
            Effect.option,
            Effect.map(Option.getOrNull),
          ),
        ).toBeNull();
      }),
    ));
});
