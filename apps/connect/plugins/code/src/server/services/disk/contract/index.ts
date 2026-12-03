import { Context, Data, type Effect } from 'effect';

export class DiskFailed extends Data.TaggedError('DiskFailed')<{
  readonly kind: 'denied' | 'exists' | 'missing' | 'slow' | 'other';
  readonly detail: string;
}> {}

export class Disk extends Context.Service<
  Disk,
  {
    readonly find: (command: string) => Effect.Effect<string | null>;
    readonly scratch: Effect.Effect<string>;
    readonly home: Effect.Effect<string>;
    readonly worktrees: Effect.Effect<string>;
    readonly attachments: Effect.Effect<string>;
    readonly look: (path: string) => Effect.Effect<Look>;
    readonly folders: (
      path: string,
    ) => Effect.Effect<ReadonlyArray<Inside>, DiskFailed>;
    readonly make: (path: string) => Effect.Effect<void, DiskFailed>;
    readonly save: (
      path: string,
      bytes: Uint8Array,
    ) => Effect.Effect<void, DiskFailed>;
    readonly remove: (path: string) => Effect.Effect<void, DiskFailed>;
  }
>()('Code/server/Disk') {}

export type Look =
  | { readonly _tag: 'Folder'; readonly path: string }
  | { readonly _tag: 'Missing' }
  | { readonly _tag: 'Denied' };

export interface Inside {
  readonly name: string;
  readonly path: string;
}
