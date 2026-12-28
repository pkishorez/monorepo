import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type { FolderList } from '@kestack/connect-contracts/connect-server/for-connect-ui';

export class FolderUnreadable extends Data.TaggedError('FolderUnreadable')<{
  readonly message: string;
}> {}

export class BuildFailed extends Data.TaggedError('BuildFailed')<{
  readonly message: string;
}> {}

export class AppFolders extends Context.Service<
  AppFolders,
  {
    readonly list: (
      path: string | null,
      options: { readonly hidden: boolean },
    ) => Effect.Effect<FolderList, FolderUnreadable>;
    readonly build: (
      wanted: BuildWanted,
    ) => Stream.Stream<BuildSaid, BuildFailed>;
    readonly ui: (serverFile: string) => Effect.Effect<string, BuildFailed>;
  }
>()('Server/service/AppFolders') {}

export interface BuildWanted {
  readonly folder: string;
  readonly into: string;
}

export interface Built {
  readonly serverSha256: string;
  readonly uiSha256: string;
  readonly size: number;
}

export type BuildSaid =
  | { readonly _tag: 'Chosen'; readonly buildsWith: string }
  | { readonly _tag: 'Line'; readonly line: string }
  | ({ readonly _tag: 'Built' } & Built);

export type { FolderList };
