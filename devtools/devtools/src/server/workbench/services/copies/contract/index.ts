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
  readonly isSame: (asked: Brought) => Effect.Effect<boolean, InstanceRefused>;
  readonly bring: (asked: Brought) => Effect.Effect<void, InstanceRefused>;
}

export interface Brought {
  readonly worktree: string;
  readonly commit: string;
  readonly folder: string;
}

export interface CopyAt {
  readonly project: string;
  readonly worktree: string;
}
