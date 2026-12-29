import { Effect, Layer, Ref, Schedule, Stream } from 'effect';
import { McpSchema } from 'effect/ai';
import { FetchHttpClient, HttpRouter } from 'effect/http';
import { expect, it } from 'vitest';
import type { NodeProgram } from '@kestack/cli-platform';
import {
  askTool,
  askTools,
  mcpRoute,
  offerTools,
} from '@kestack/connect-contracts/mcp';
import { netHttpServerLayer } from '@kestack/rpc-toolkit/rpc/fake';
import {
  COMPUTER,
  CONNECT,
  connectOnFakeNet,
  followSetup,
  KEY,
  wanted,
} from './connect.ts';

const connect = { url: `${CONNECT}/mcp`, key: KEY };

const greet = new McpSchema.Tool({
  name: 'greet',
  description: 'Greets somebody',
  inputSchema: { type: 'object', properties: { name: { type: 'string' } } },
});

const greeter = (program: NodeProgram, listensAfter = 0) =>
  Effect.gen(function* () {
    const { first } = yield* followSetup(
      program.env['CONNECT_URL'] ?? '',
      program.env['APP_PASS'] ?? '',
    );
    const { port, key } = yield* first;
    const tools = offerTools(
      Effect.succeed([
        {
          tool: greet,
          call: ({ name }: Readonly<Record<string, unknown>>) =>
            Effect.succeed(
              new McpSchema.CallToolResult({
                content: [{ type: 'text', text: `Hello ${name}` }],
              }),
            ),
        },
      ]),
      Stream.empty,
    );
    yield* Effect.sleep(listensAfter);
    yield* Layer.build(
      HttpRouter.serve(
        mcpRoute(tools, { name: 'app', version: '1', path: '/mcp', key }),
        { disableListenLog: true, disableLogger: true },
      ).pipe(Layer.provide(netHttpServerLayer(COMPUTER, port))),
    );
    return yield* Effect.never;
  });

const toolNames = Effect.map(askTools(connect), (tools) =>
  tools.map(({ name }) => name),
);

const toolsAre = (names: ReadonlyArray<string>) =>
  toolNames.pipe(
    Effect.flatMap((now) =>
      now.join() === names.join() ? Effect.void : Effect.fail(now),
    ),
    Effect.retry(Schedule.spaced('10 millis')),
    Effect.timeout('5 seconds'),
  );

it('offers the tools of every App that runs, under its name, and passes a call on', () =>
  Effect.runPromise(
    connectOnFakeNet(
      {
        apps: [wanted('todos'), wanted('notes')],
        programs: { todos: greeter, notes: greeter },
      },
      () =>
        Effect.gen(function* () {
          yield* toolsAre(['todos_greet', 'notes_greet']);
          const [tool] = yield* askTools(connect);
          expect(tool).toMatchObject({ description: 'Greets somebody' });
          expect(yield* askTool(connect, tool!, { name: 'Ada' })).toMatchObject(
            { content: [{ text: 'Hello Ada' }] },
          );
        }).pipe(Effect.provide(FetchHttpClient.layer)),
    ),
  ));

it('waits for an App that is still starting before it says which tools there are', () =>
  Effect.runPromise(
    connectOnFakeNet(
      {
        apps: [wanted('todos')],
        programs: { todos: (program) => greeter(program, 300) },
      },
      () =>
        Effect.gen(function* () {
          expect(yield* toolNames).toEqual(['todos_greet']);
        }).pipe(Effect.provide(FetchHttpClient.layer)),
    ),
  ));

it('drops the tools of an App that no longer runs, and refuses a late call', () =>
  Effect.runPromise(
    connectOnFakeNet(
      { apps: [wanted('todos')], programs: { todos: greeter } },
      ({ ui, wanted: apps }) =>
        Effect.gen(function* () {
          yield* toolsAre(['todos_greet']);
          const [tool] = yield* askTools(connect);
          yield* Ref.set(apps, [wanted('todos', 'aaaa', 'Stopped')]);
          yield* ui['Cloud.Check']();
          yield* toolsAre([]);
          const late = yield* Effect.exit(askTool(connect, tool!, {}));
          expect(late._tag).toBe('Failure');
        }).pipe(Effect.provide(FetchHttpClient.layer)),
    ),
  ));

it('answers nobody without its key', () =>
  Effect.runPromise(
    connectOnFakeNet({ apps: [] }, () =>
      Effect.gen(function* () {
        const asked = yield* Effect.exit(
          askTools({ ...connect, key: 'guess' }),
        );
        expect(asked._tag).toBe('Failure');
      }).pipe(Effect.provide(FetchHttpClient.layer)),
    ),
  ));
