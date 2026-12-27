import { Context, Effect, Layer, Stream } from 'effect';
import { McpSchema, McpServer } from 'effect/ai';

/** One tool an MCP server passes on: what it says of it, and how it is called. */
export interface OfferedTool {
  readonly tool: McpSchema.Tool;
  readonly call: (
    args: Readonly<Record<string, unknown>>,
  ) => Effect.Effect<McpSchema.CallToolResult>;
}

/**
 * Registers the tools of `first`, then those of the newest of `lists` and none
 * that left it, on the current `McpServer`.
 *
 * Clients that listen hear of each change.
 */
export const offerTools = <R>(
  first: ReadonlyArray<OfferedTool>,
  lists: Stream.Stream<ReadonlyArray<OfferedTool>, never, R>,
): Layer.Layer<never, never, R | McpServer.McpServer> =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      const server = yield* McpServer.McpServer;
      let offered: ReadonlyMap<string, OfferedTool> = new Map();
      let said = '';
      const offer = (list: ReadonlyArray<OfferedTool>) =>
        Effect.gen(function* () {
          offered = new Map(list.map((one) => [one.tool.name, one]));
          const says = JSON.stringify(list.map(({ tool }) => tool));
          if (says === said) return;
          said = says;
          for (const { tool } of list)
            yield* server.addTool({
              tool,
              annotations: Context.make(McpSchema.EnabledWhen, () =>
                offered.has(tool.name),
              ),
              handle: (args) =>
                Effect.suspend(
                  () =>
                    offered.get(tool.name)?.call(args ?? {}) ??
                    Effect.succeed(
                      new McpSchema.CallToolResult({
                        isError: true,
                        content: [{ type: 'text', text: 'This tool is gone' }],
                      }),
                    ),
                ),
            });
          yield* server.notifications['notifications/tools/list_changed']({});
        });
      yield* offer(first);
      yield* Effect.forkScoped(Stream.runForEach(lists, offer));
    }),
  );
