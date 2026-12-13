import { Context, Data, type Effect, type Scope } from 'effect';

export class DoorFailed extends Data.TaggedError('DoorFailed')<{
  readonly why: string;
}> {}

export class Door extends Context.Service<
  Door,
  {
    readonly open: (
      gate: Gate,
    ) => Effect.Effect<Opened, DoorFailed, Scope.Scope>;
  }
>()('Cli/service/Door') {
  static readonly SERVER = 'connect';
}

export interface Tool {
  readonly name: string;
  readonly description?: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
  readonly annotations?: Readonly<Record<string, unknown>>;
  readonly _meta?: Readonly<Record<string, unknown>>;
}

export interface Called {
  readonly content: ReadonlyArray<{
    readonly type: string;
    readonly text?: string;
  }>;
  readonly isError?: boolean;
  readonly structuredContent?: unknown;
}

export interface Gate {
  readonly instructions: string;
  readonly tools: Effect.Effect<ReadonlyArray<Tool>>;
  readonly call: (
    name: string,
    args: Readonly<Record<string, unknown>>,
  ) => Effect.Effect<Called>;
}

export interface Opened {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
}
