import { Effect } from 'effect';
import { McpClient, McpProtocol } from 'effect/ai';
import type { McpClientError, McpSchema } from 'effect/ai';
import type { HttpClient } from 'effect/http';

/** Where an `mcpRoute` answers, and the key it asks for. */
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

/** Every tool an `mcpRoute` answers with now. */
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

/**
 * Calls one tool of an `mcpRoute`.
 *
 * A tool that says it failed is an answer, not a failure.
 */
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
