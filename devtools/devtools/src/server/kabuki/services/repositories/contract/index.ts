import { Context } from 'effect';
import type { Effect } from 'effect';

import type {
  FolderList,
  FolderRefused,
  Package,
  Where,
  Worktree,
} from '../../../../rpc/contract/index.js';

export class Repositories extends Context.Service<
  Repositories,
  RepositoriesShape
>()('FakeApps/service/Repositories') {}

export interface Repository {
  readonly folder: string;
  readonly path: string;
  readonly name: string;
  readonly worktrees: number;
}

export interface RepositoriesShape {
  readonly where: (folder: string) => Effect.Effect<Where>;
  readonly folders: (path: string) => Effect.Effect<FolderList, FolderRefused>;
  readonly repository: (
    folder: string,
  ) => Effect.Effect<Repository, FolderRefused>;
  readonly worktrees: (
    folder: string,
  ) => Effect.Effect<ReadonlyArray<Worktree>, FolderRefused>;
  readonly packages: (
    folder: string,
  ) => Effect.Effect<ReadonlyArray<Package>, FolderRefused>;
}
