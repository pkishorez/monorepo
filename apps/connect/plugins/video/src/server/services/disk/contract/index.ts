import { Context, type Effect } from 'effect';
import type { EdgeFailed } from '../../programs/contract/index.ts';

export class Disk extends Context.Service<
  Disk,
  {
    readonly read: (path: string) => Effect.Effect<Uint8Array, EdgeFailed>;
    readonly readText: (path: string) => Effect.Effect<string, EdgeFailed>;
    readonly write: (
      path: string,
      content: string | Uint8Array,
    ) => Effect.Effect<void, EdgeFailed>;
    readonly exists: (path: string) => Effect.Effect<boolean>;
    readonly move: (
      from: string,
      to: string,
    ) => Effect.Effect<void, EdgeFailed>;
    readonly remove: (path: string) => Effect.Effect<void>;
    readonly folder: (path: string) => Effect.Effect<void, EdgeFailed>;
    readonly size: (path: string) => Effect.Effect<number>;
    readonly at: (path: string) => string;
  }
>()('Video/server/Disk') {}
