import { Context } from 'effect';
import type { Effect } from 'effect';

export class FileBytes extends Context.Service<
  FileBytes,
  {
    readonly keep: (which: Which, bytes: Blob) => Effect.Effect<void>;
    readonly read: (
      which: Which,
    ) => Effect.Effect<Blob | null, { readonly message: string }>;
    readonly arrived: (which: Which) => Effect.Effect<void>;
    readonly keepOnly: (
      computer: Omit<Which, 'fileId'>,
      fileIds: ReadonlySet<string>,
    ) => Effect.Effect<void>;
    readonly forget: (which: Which) => Effect.Effect<void>;
  }
>()('Tabs/capability/FileBytes') {}

export interface Which {
  readonly account: string;
  readonly computer: string;
  readonly fileId: string;
}
