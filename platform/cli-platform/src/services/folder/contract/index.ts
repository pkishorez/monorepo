import { Context, Data } from 'effect';
import type { Effect, Schema } from 'effect';

export class FolderFailed extends Data.TaggedError('FolderFailed')<{
  readonly path: string;
  readonly message: string;
}> {}

export class Folder extends Context.Service<Folder, FolderShape>()(
  'CliPlatform/service/Folder',
) {}

export interface FolderShape {
  readonly path: (name: string) => Effect.Effect<string, FolderFailed>;
  readonly directory: (name: string) => Effect.Effect<string, FolderFailed>;
  readonly list: (
    name: string,
  ) => Effect.Effect<ReadonlyArray<string>, FolderFailed>;
  readonly remove: (name: string) => Effect.Effect<void, FolderFailed>;
  readonly json: <T extends object>(
    name: string,
    options: JsonOptions<T>,
  ) => JsonFile<T>;
}

export interface JsonOptions<T> {
  readonly schema: Schema.Codec<T, unknown, never, never>;
  readonly default: NoInfer<T>;
}

export interface JsonFile<T> {
  readonly get: Effect.Effect<T, FolderFailed>;
  readonly set: (change: Partial<T>) => Effect.Effect<T, FolderFailed>;
}
