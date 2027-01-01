import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { FolderList } from '@kestack/connect-contracts/connect-server/for-connect-ui';

export class FolderUnreadable extends Data.TaggedError('FolderUnreadable')<{
  readonly message: string;
}> {}

export class Folders extends Context.Service<
  Folders,
  {
    readonly home: string;
    readonly list: (
      path: string | null,
      options: { readonly hidden: boolean },
    ) => Effect.Effect<FolderList, FolderUnreadable>;
  }
>()('Server/service/Folders') {}

export type { FolderList };
