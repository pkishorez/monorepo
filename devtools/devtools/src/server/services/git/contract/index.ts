import { Context } from 'effect';
import type { Effect } from 'effect';

import type {
  Branches,
  ChangedFile,
  ChangesRefused,
  ResolvedCommits,
  Commits,
  Diff,
  Fetched,
  FileContents,
  PullRequest,
} from '../../../rpc/contract/index.js';

export class Git extends Context.Service<Git, GitShape>()(
  'Devtools/server/Git',
) {}

export type Range =
  | { readonly _tag: 'Worktree'; readonly folder: string }
  | { readonly _tag: 'Between'; readonly base: string; readonly head: string };

export interface Changes {
  readonly summary: string;
  readonly files: ReadonlyArray<ChangedFile>;
  readonly context: ReadonlyArray<string>;
  readonly commits: ResolvedCommits | null;
}

export interface FileHash {
  readonly path: string;
  readonly hash: string;
}

export interface Tally {
  readonly files: number;
  readonly folders: number;
  readonly added: number;
  readonly removed: number;
}

export interface GitShape {
  readonly origin: (folder: string) => Effect.Effect<string | null>;
  readonly fetch: (folder: string) => Effect.Effect<Fetched, ChangesRefused>;
  readonly pullRequest: (
    folder: string,
    pullRequest: Pick<PullRequest, 'number' | 'base' | 'headOid'>,
  ) => Effect.Effect<Range, ChangesRefused>;
  readonly hashes: (
    folder: string,
    pullRequest: Pick<PullRequest, 'number' | 'base' | 'headOid'>,
  ) => Effect.Effect<ReadonlyArray<FileHash>, ChangesRefused>;
  readonly tally: (folder: string) => Effect.Effect<Tally, ChangesRefused>;
  readonly branches: (
    folder: string,
    remote: boolean,
  ) => Effect.Effect<Branches, ChangesRefused>;
  readonly commits: (
    folder: string,
    branch: string,
  ) => Effect.Effect<Commits, ChangesRefused>;
  readonly changes: (
    folder: string,
    range: Range,
  ) => Effect.Effect<Changes, ChangesRefused>;
  readonly diff: (
    folder: string,
    range: Range,
    path: string,
  ) => Effect.Effect<Diff, ChangesRefused>;
  readonly file: (
    folder: string,
    range: Range,
    path: string,
  ) => Effect.Effect<FileContents, ChangesRefused>;
}
