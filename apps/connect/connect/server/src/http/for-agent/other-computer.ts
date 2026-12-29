import { Effect, Layer, Redacted } from 'effect';
import type { McpSchema } from 'effect/ai';
import { FetchHttpClient } from 'effect/http';
import type { LiveInstance } from '@kestack/kabuki/types';
import {
  askTool,
  askTools,
  failed,
  MCP_PATH,
} from '@kestack/connect-contracts/mcp';
import type { Server } from '../../actor-server/index.ts';

type RunningServer = LiveInstance<typeof Server>;

const LONGEST_LIST = '6 seconds';
const LONGEST_CALL = '2 minutes';
const LONGEST_CHECK_IN = '10 seconds';

const http = Layer.merge(
  FetchHttpClient.layer,
  Layer.succeed(FetchHttpClient.RequestInit)({ redirect: 'manual' }),
);

const addressOf = (server: RunningServer, computerId: string) => {
  const status = server.model.computers.find(
    (one) => one.computerId === computerId,
  )?.status;
  return status?._tag === 'Online'
    ? {
        url: `${status.address}${MCP_PATH}`,
        key: Redacted.value(status.key),
      }
    : null;
};

export const reach = (server: RunningServer, computerId: string) =>
  Effect.gen(function* () {
    const address = addressOf(server, computerId);
    if (address === null) return null;
    const tools = yield* askTools(address).pipe(Effect.timeout(LONGEST_LIST));
    return { address, tools };
  }).pipe(
    Effect.catch(() => Effect.succeed(null)),
    Effect.provide(http),
  );

export const reachAnew = (server: RunningServer, computerId: string) =>
  Effect.gen(function* () {
    const reached = yield* reach(server, computerId);
    if (reached !== null) return reached;
    yield* server.operations
      .checkIn()
      .pipe(Effect.timeout(LONGEST_CHECK_IN), Effect.ignore);
    return yield* reach(server, computerId);
  });

export const callThere = (
  { address }: NonNullable<Effect.Success<ReturnType<typeof reach>>>,
  name: string,
  tool: McpSchema.Tool,
  args: Readonly<Record<string, unknown>>,
) =>
  askTool(address, tool, args).pipe(
    Effect.timeout(LONGEST_CALL),
    Effect.catch(() =>
      Effect.succeed(
        failed(
          tool.annotations?.readOnlyHint === true
            ? `${name} stopped answering. Ask it once more.`
            : `${name} stopped answering before it said whether this was done. Look at what it has before you do anything again.`,
        ),
      ),
    ),
    Effect.provide(http),
  );
