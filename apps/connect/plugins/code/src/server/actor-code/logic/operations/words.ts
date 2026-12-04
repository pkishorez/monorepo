import { Effect } from 'effect';
import { GitFailed } from '../../../../contract/index.ts';
import type { GitError } from '../../../services/git/contract/index.ts';

export type Doing = 'switching' | 'worktree';

export const wordsOf = (
  { kind }: GitError,
  doing: Doing,
  branch: string,
): string => {
  switch (kind) {
    case 'changes':
      return `Switching to ${branch} would overwrite uncommitted changes in the main folder. Commit or stash them first, or open it in a worktree.`;
    case 'exists':
      return doing === 'switching'
        ? `A branch named ${branch} already exists.`
        : `A branch or a folder for ${branch} already exists.`;
    case 'missing':
      return `The branch ${branch} is not there any more. Look at the branches again.`;
    case 'busy':
      return `The branch ${branch} is checked out in another folder.`;
    case 'locked':
      return 'Git is busy in this Project, another git command is running. Try again in a moment.';
    case 'badName':
      return `${branch} cannot be a branch name.`;
    case 'other':
      return doing === 'switching'
        ? `Git could not switch the main folder to ${branch}.`
        : `Git could not make a worktree for ${branch}.`;
  }
};

export const failedAs =
  (doing: Doing, branch: string) =>
  (error: GitError): Effect.Effect<never, GitFailed> =>
    Effect.andThen(
      Effect.logWarning(`git failed ${doing} ${branch}`, error.detail),
      Effect.fail(new GitFailed({ why: wordsOf(error, doing, branch) })),
    );
