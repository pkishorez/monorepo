import { Context, Data, type Effect } from 'effect';

interface ToolHints {
  readonly readOnlyHint?: boolean;
  readonly destructiveHint?: boolean;
  readonly title?: string;
}

interface Tool {
  readonly name: string;
  readonly description?: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
  readonly annotations?: ToolHints;
}

interface Content {
  readonly type: string;
  readonly text?: string;
}

interface Called {
  readonly content: ReadonlyArray<Content>;
  readonly isError?: boolean;
  readonly structuredContent?: unknown;
}

interface PlacedApp {
  readonly name: string;
  readonly title: string;
}

interface Place {
  readonly id: string;
  readonly name: string;
  readonly online: boolean;
  readonly apps: ReadonlyArray<PlacedApp>;
}

export class UpstreamAway extends Data.TaggedError('UpstreamAway')<{
  readonly why: string;
}> {}

export class Upstream extends Context.Service<
  Upstream,
  {
    readonly tools: Effect.Effect<ReadonlyArray<Tool>, UpstreamAway>;
    readonly computers: Effect.Effect<ReadonlyArray<Place>, UpstreamAway>;
    readonly call: (
      name: string,
      args: Readonly<Record<string, unknown>>,
    ) => Effect.Effect<Called, UpstreamAway>;
  }
>()('Bot/server/Upstream') {
  static readonly COMPUTER = 'computer';
  static readonly COMPUTERS = 'computers';
}

export type { ToolHints, Tool, Content, Called, PlacedApp, Place };
