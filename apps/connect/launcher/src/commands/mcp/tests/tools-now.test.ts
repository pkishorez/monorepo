import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeHttpServer } from '@effect/platform-node';
import { Effect, Layer, Stream } from 'effect';
import { McpSchema } from 'effect/ai';
import { FetchHttpClient, HttpRouter, HttpServer } from 'effect/http';
import { expect, it } from 'vitest';
import { Folder } from '@kestack/cli-platform';
import { CliPlatform } from '@kestack/cli-platform/node';
import { mcpRoute, offerTools } from '@kestack/connect-contracts/mcp';
import { ToolsFile } from '../../../launcher/index.ts';
import { toolsNow } from '../index.ts';

const KEY = 'the-tools-key';

const connect = mcpRoute(
  offerTools(
    [
      {
        tool: new McpSchema.Tool({
          name: 'todos_add_todo',
          inputSchema: { type: 'object' },
        }),
        call: ({ title }) =>
          Effect.succeed(
            new McpSchema.CallToolResult({
              content: [{ type: 'text', text: `Added ${title}` }],
            }),
          ),
      },
    ],
    Stream.empty,
  ),
  { name: 'connect', version: '1', path: '/mcp', key: KEY },
);

const computer = () =>
  CliPlatform.layer({
    app: 'connect',
    environment: 'test',
    folder: mkdtempSync(join(tmpdir(), 'connect-mcp-')),
  });

const keepAddress = (url: string) =>
  Effect.flatMap(Folder, (folder) =>
    folder
      .json(ToolsFile.name, ToolsFile)
      .set({ connect: { url: `${url}/mcp`, key: KEY } }),
  );

it('gives the tools Connect has now, and none while it is away', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      expect(yield* toolsNow).toEqual([]);
      const late = yield* Effect.scoped(
        Effect.gen(function* () {
          yield* Layer.build(
            HttpRouter.serve(connect, {
              disableLogger: true,
              disableListenLog: true,
            }).pipe(
              Layer.provideMerge(
                Layer.effectDiscard(
                  HttpServer.addressFormattedWith(keepAddress),
                ).pipe(
                  Layer.provideMerge(
                    NodeHttpServer.layer(createServer, {
                      host: '127.0.0.1',
                      port: 0,
                    }),
                  ),
                ),
              ),
            ),
          );
          const [addTodo] = yield* toolsNow;
          expect(addTodo?.tool.name).toBe('todos_add_todo');
          expect(yield* addTodo!.call({ title: 'Buy milk' })).toMatchObject({
            content: [{ text: 'Added Buy milk' }],
          });
          return addTodo!;
        }),
      );
      expect(yield* toolsNow).toEqual([]);
      expect(yield* late.call({})).toMatchObject({ isError: true });
    }).pipe(Effect.provide([computer(), FetchHttpClient.layer])),
  ));
