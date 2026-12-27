import { Context } from 'effect';
import type { Effect } from 'effect';
import type { InstanceRefused } from '../../../rpc/workbench/contract/index.js';

export class Copies extends Context.Service<Copies, CopiesCalls>()(
  'Workbench/server/Copies',
) {}

export interface CopiesCalls {
  readonly take: (worktree: string) => Effect.Effect<string, InstanceRefused>;
  readonly folderFor: (at: CopyAt) => string;
  readonly isCopy: (folder: string) => boolean;
  readonly bring: (asked: {
    readonly worktree: string;
    readonly commit: string;
    readonly folder: string;
  }) => Effect.Effect<void, InstanceRefused>;
}

export interface CopyAt {
  readonly project: string;
  readonly worktree: string;
}
