import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { McpSchema } from 'effect/ai';

export class AppNotReached extends Data.TaggedError('AppNotReached')<{
  readonly message: string;
}> {}

export class AppTools extends Context.Service<
  AppTools,
  {
    readonly list: (
      app: RunningApp,
    ) => Effect.Effect<ReadonlyArray<McpSchema.Tool>, AppNotReached>;
    readonly call: (
      app: RunningApp,
      tool: McpSchema.Tool,
      args: Readonly<Record<string, unknown>>,
    ) => Effect.Effect<McpSchema.CallToolResult, AppNotReached>;
    readonly page: (
      app: RunningApp,
      tool: McpSchema.Tool,
    ) => Effect.Effect<string | null, AppNotReached>;
  }
>()('Server/service/AppTools') {}

export interface RunningApp {
  readonly id: string;
  readonly start: number;
  readonly port: number;
}
