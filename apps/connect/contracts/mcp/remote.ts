import { Effect } from 'effect';
import { McpClient, McpProtocol } from 'effect/ai';
import type { McpClientError, McpSchema } from 'effect/ai';
import type { HttpClient } from 'effect/http';
import { pageUri } from './page.ts';

export interface McpAddress {
  readonly url: string;
  readonly key: string;
}

const connected = ({ url, key }: McpAddress) =>
  McpClient.http({
    url,
    protocol: McpProtocol.v2026_07_28,
    headers: { authorization: `Bearer ${key}` },
  }).pipe(
    Effect.flatMap((transport) =>
      McpClient.make({ name: 'kestack', version: '1.0.0' }).pipe(
        Effect.provideService(McpClient.Transport, transport),
      ),
    ),
  );

export const askTools = (
  address: McpAddress,
): Effect.Effect<
  ReadonlyArray<McpSchema.Tool>,
  McpClientError.McpClientError,
  HttpClient.HttpClient
> =>
  Effect.scoped(
    Effect.flatMap(connected(address), (server) => server.listTools()),
  );

export const askPage = (
  address: McpAddress,
  tool: McpSchema.Tool,
): Effect.Effect<
  string | null,
  McpClientError.McpClientError,
  HttpClient.HttpClient
> => {
  const uri = pageUri(tool);
  return uri === null
    ? Effect.succeed(null)
    : Effect.scoped(
        Effect.flatMap(connected(address), (server) =>
          server.readResource({ uri }),
        ),
      ).pipe(
        Effect.map(({ contents: [page] }) =>
          page !== undefined && 'text' in page ? page.text : null,
        ),
      );
};

export const askTool = (
  address: McpAddress,
  tool: McpSchema.Tool,
  args: Readonly<Record<string, unknown>>,
): Effect.Effect<
  McpSchema.CallToolResult,
  McpClientError.McpClientError,
  HttpClient.HttpClient
> =>
  Effect.scoped(
    Effect.flatMap(connected(address), (server) =>
      server.callTool({ tool, arguments: args }),
    ),
  );
