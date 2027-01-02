import { Cause, Effect, Layer, Stream } from 'effect';
import { McpServer } from 'effect/ai';
import type { McpSchema } from 'effect/ai';
import { offerPages } from './page.ts';

export interface OfferedTool {
  readonly tool: McpSchema.Tool;
  readonly call: (
    args: Readonly<Record<string, unknown>>,
  ) => Effect.Effect<McpSchema.CallToolResult>;
  readonly page?: Effect.Effect<string | null>;
}

type Offered = ReadonlyArray<OfferedTool>;

export const sayWhenToolsChange = <R>(
  offered: Stream.Stream<unknown, never, R>,
) =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      const { notifications } = yield* McpServer.McpServer;
      yield* offered.pipe(
        Stream.map((now) => JSON.stringify(now)),
        Stream.changes,
        Stream.runForEach(() =>
          notifications['notifications/tools/list_changed']({}),
        ),
        Effect.forkScoped,
      );
    }),
  );

export const offerTools = <RNow, RLists>(
  now: Effect.Effect<Offered, never, RNow>,
  lists: Stream.Stream<Offered, never, RLists>,
) =>
  Layer.unwrap(
    Effect.map(Effect.context<RNow>(), (services) => {
      const offered = Effect.provideContext(now, services);
      return Layer.mergeAll(
        McpServer.toolSource({
          list: Effect.map(offered, (list) => list.map(({ tool }) => tool)),
          call: (name, args) =>
            Effect.flatMap(
              offered,
              (list) =>
                list.find(({ tool }) => tool.name === name)?.call(args) ??
                Effect.fail(new Cause.NoSuchElementError(`${name} is gone`)),
            ),
        }),
        offerPages(offered),
        sayWhenToolsChange(
          Stream.map(lists, (list) => list.map(({ tool }) => tool)),
        ),
      );
    }),
  );
