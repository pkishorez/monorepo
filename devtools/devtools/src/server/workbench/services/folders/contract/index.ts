import { Context } from 'effect';
import type { Effect } from 'effect';
import type {
  FolderList,
  FolderUnreadable,
} from '../../../rpc/workbench/contract/index.js';

export class Folders extends Context.Service<Folders, FoldersCalls>()(
  'Workbench/server/Folders',
) {}

export interface FoldersCalls {
  readonly list: (
    path: string | null,
  ) => Effect.Effect<FolderList, FolderUnreadable>;
}
