import { Context, Data, type Effect } from 'effect';

export class EdgeFailed extends Data.TaggedError('EdgeFailed')<{
  readonly message: string;
}> {
  static readonly whyOf = (cause: unknown): string =>
    cause instanceof Error ? cause.message : String(cause);

  static readonly failedWith = (message: string) => (cause: unknown) =>
    new EdgeFailed({ message: `${message}: ${EdgeFailed.whyOf(cause)}` });
}

export class Missing extends Data.TaggedError('Missing')<{
  readonly message: string;
  readonly instruction: string;
  readonly command: string | null;
}> {}

export class Programs extends Context.Service<
  Programs,
  {
    readonly lines: <R = never>(
      command: string,
      args: ReadonlyArray<string>,
      line?: (text: string, from: From) => Effect.Effect<void, never, R>,
    ) => Effect.Effect<Ended, EdgeFailed, R>;
    readonly has: (
      command: string,
      args: ReadonlyArray<string>,
    ) => Effect.Effect<boolean>;
    readonly capture: (
      command: string,
      args: ReadonlyArray<string>,
    ) => Effect.Effect<Ended & { readonly out: string }, EdgeFailed>;
    readonly pipe: (
      from: Command,
      to: Command,
      change: (chunk: Buffer) => Buffer,
    ) => Effect.Effect<
      { readonly from: Ended; readonly to: Ended },
      EdgeFailed
    >;
  }
>()('Video/server/Programs') {}

export interface Ended {
  readonly code: number;
  readonly tail: ReadonlyArray<string>;
}

export type From = 'out' | 'err';

export type Command = readonly [string, ReadonlyArray<string>];
