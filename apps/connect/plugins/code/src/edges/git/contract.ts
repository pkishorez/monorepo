import { Context, Data, type Effect } from 'effect';

export interface Worktree {
  readonly path: string;
  readonly branch: string | null;
}

export interface LocalBranch {
  readonly name: string;
  readonly commit: string;
  readonly upstream: string | null;
}

export interface GitState {
  readonly top: string;
  readonly branch: string | null;
  readonly commit: string | null;
  readonly changed: boolean;
  readonly local: ReadonlyArray<LocalBranch>;
  readonly remote: ReadonlyArray<string>;
  readonly worktrees: ReadonlyArray<Worktree>;
}

export type GitFailure =
  | 'changes'
  | 'exists'
  | 'missing'
  | 'busy'
  | 'locked'
  | 'badName'
  | 'other';

export class GitError extends Data.TaggedError('GitError')<{
  readonly kind: GitFailure;
  readonly detail: string;
}> {}

export type Target =
  | { readonly branch: string }
  | {
      readonly create: string;
      readonly from: string;
      readonly track: boolean;
    };

export class Git extends Context.Service<
  Git,
  {
    readonly read: (folder: string) => Effect.Effect<GitState | null>;
    readonly switchTo: (
      folder: string,
      to: Target | { readonly commit: string },
    ) => Effect.Effect<void, GitError>;
    readonly addWorktree: (
      folder: string,
      at: string,
      to: Target,
    ) => Effect.Effect<void, GitError>;
    readonly removeWorktree: (
      folder: string,
      at: string,
    ) => Effect.Effect<void>;
    readonly dropBranch: (
      folder: string,
      name: string,
      commit: string,
    ) => Effect.Effect<void>;
    readonly renameBranch: (
      folder: string,
      from: string,
      to: string,
    ) => Effect.Effect<void, GitError>;
    readonly isBranchName: (
      folder: string,
      name: string,
    ) => Effect.Effect<boolean>;
  }
>()('Code/server/Git') {}
