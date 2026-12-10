import { Context, Data, type Effect } from 'effect';

export class BuildFailed extends Data.TaggedError('BuildFailed')<{
  readonly message: string;
}> {}

export class Build extends Context.Service<
  Build,
  {
    readonly build: (folder: string) => Effect.Effect<Built, BuildFailed>;
    readonly typecheck: (folder: string) => Effect.Effect<Ran, BuildFailed>;
    readonly test: (folder: string) => Effect.Effect<Ran, BuildFailed>;
  }
>()('Cli/service/Build') {}

export interface Built {
  readonly out: string;
  readonly name: string;
  readonly entries: ReadonlyArray<string>;
  readonly files: ReadonlyArray<{
    readonly file: string;
    readonly bytes: number;
  }>;
  readonly tables: string | null;
}

export type Ran =
  | { readonly _tag: 'Passed' }
  | { readonly _tag: 'Failed'; readonly output: string }
  | { readonly _tag: 'Missing'; readonly tool: string };
