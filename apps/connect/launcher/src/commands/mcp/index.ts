import { NodeStdio } from '@effect/platform-node';
import { Effect, Layer, Logger, Schedule, Stream } from 'effect';
import { McpProtocol, McpSchema, McpServer } from 'effect/ai';
import { Command } from 'effect/cli';
import { FetchHttpClient } from 'effect/http';
import type { HttpClient } from 'effect/http';
import { Folder } from '@kestack/cli-platform';
import { askTool, askTools, offerTools } from '@kestack/connect-contracts/mcp';
import manifest from '../../../package.json' with { type: 'json' };
import { ToolsFile } from '../../launcher/index.ts';
import { env, folder, inEnvironment } from '../shared/which-launcher/index.ts';

const LOOK_EVERY = '3 seconds';

export const toolsNow = Effect.gen(function* () {
  const http = yield* Effect.context<HttpClient.HttpClient>();
  const { connect } = yield* (yield* Folder).json(ToolsFile.name, ToolsFile)
    .get;
  if (connect === null) return [];
  return (yield* askTools(connect)).map((tool) => ({
    tool,
    call: (args: Readonly<Record<string, unknown>>) =>
      askTool(connect, tool, args).pipe(
        Effect.provideContext(http),
        Effect.catch(({ message }) =>
          Effect.succeed(
            new McpSchema.CallToolResult({
              isError: true,
              content: [
                { type: 'text', text: `Connect did not answer: ${message}` },
              ],
            }),
          ),
        ),
      ),
  }));
}).pipe(Effect.orElseSucceed(() => []));

const serveTools = Layer.launch(
  McpServer.layerStdio({
    name: 'connect',
    version: manifest.version,
    protocols: [
      McpProtocol.v2026_07_28,
      McpProtocol.v2025_11_25,
      McpProtocol.v2025_06_18,
      McpProtocol.v2025_03_26,
    ],
    registrations: Layer.unwrap(
      Effect.map(toolsNow, (now) =>
        offerTools(
          now,
          Stream.fromEffectSchedule(toolsNow, Schedule.spaced(LOOK_EVERY)),
        ),
      ),
    ),
  }).pipe(
    Layer.provide([
      NodeStdio.layer,
      FetchHttpClient.layer,
      Layer.succeed(Logger.LogToStderr)(true),
    ]),
  ),
);

export const mcp = Command.make(
  'mcp',
  { env, folder },
  inEnvironment(() => serveTools),
).pipe(
  Command.withDescription(
    'Gives an AI on this computer, such as Claude Code, the tools of your Apps',
  ),
);
