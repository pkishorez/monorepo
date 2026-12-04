import type { Branch, Branches, Where } from '@kestack/connect-plugin-code/api';
import type { WhereDraft } from '../index.ts';
import { type Data, titlesOf } from './page.ts';

type Git = Extract<Branches, { readonly _tag: 'Git' }>;

export const gitOf = ({ model }: Data): Git | null =>
  model.branches?._tag === 'Git' ? model.branches : null;

export const isNotGit = ({ model }: Data) => model.branches?._tag === 'NotGit';

export const shortPathOf = (path: string, home: string) =>
  path === home
    ? '~'
    : path.startsWith(`${home}/`)
      ? `~${path.slice(home.length)}`
      : path;

const RUNNING = 'A Session is running in the main folder.';
const CHANGED = 'The main folder has uncommitted changes.';

export const switchBlockOf = (git: Git | null) =>
  git === null
    ? null
    : git.running.length > 0
      ? RUNNING
      : git.changed
        ? CHANGED
        : null;

const branchOf = (git: Git | null, name: string | null) =>
  git?.branches.find((branch) => branch.name === name) ?? null;

const switches = (draft: WhereDraft, git: Git | null) => {
  if (git === null) return null;
  if (draft.kind === 'new')
    return draft.worktree ? null : draft.name.trim() || 'a new branch';
  if (draft.kind !== 'branch' || draft.branch === null) return null;
  if (draft.branch === git.current) return null;
  const branch = branchOf(git, draft.branch);
  return branch?.worktree === null && draft.switching ? draft.branch : null;
};

export const whereOf = (draft: WhereDraft, git: Git | null): Where | null => {
  if (git === null || draft.kind === 'here') return { _tag: 'Here' };
  if (draft.kind === 'branch') {
    if (draft.branch === null) return null;
    if (draft.branch === git.current) return { _tag: 'Here' };
    return {
      _tag: 'Branch',
      branch: draft.branch,
      worktree: !draft.switching,
    };
  }
  const base = draft.base ?? git.current;
  if (base === null) return null;
  const name = draft.name.trim();
  return {
    _tag: 'NewBranch',
    name: name === '' ? null : name,
    base,
    worktree: draft.worktree,
  };
};

export const whereProblemOf = ({ model }: Data, git: Git | null) => {
  const draft = model.where;
  if (git === null) return null;
  if (draft.kind === 'branch' && draft.branch === null)
    return 'Pick a branch to run on.';
  if (draft.kind === 'new' && (draft.base ?? git.current) === null)
    return 'Pick a branch to start the new one from.';
  if (draft.kind === 'new' && git.empty)
    return 'This Project has no commits yet, so there is nothing to branch from.';
  return switches(draft, git) === null ? null : switchBlockOf(git);
};

export const whereLineOf = (data: Data) => {
  const git = gitOf(data);
  if (git === null) return 'main folder';
  const draft = data.model.where;
  const current = git.current ?? 'no branch';
  if (draft.kind === 'here') return `main folder · ${current}`;
  if (draft.kind === 'new') {
    const name = draft.name.trim() || 'new branch';
    const base = draft.base ?? git.current ?? '…';
    return `${name} from ${base} · ${draft.worktree ? 'new worktree' : 'main folder'}`;
  }
  const branch = branchOf(git, draft.branch);
  if (branch === null) return 'pick a branch';
  if (branch.name === git.current) return `main folder · ${branch.name}`;
  if (branch.worktree !== null) return `${branch.name} · its worktree`;
  return draft.switching
    ? `main folder · switch to ${branch.name}`
    : `${branch.name} · new worktree`;
};

export interface BranchRow {
  readonly name: string;
  readonly caption: string;
  readonly used: ReadonlyArray<string>;
}

const captionOf = (branch: Branch, git: Git) => {
  if (branch.name === git.current) return 'The main folder is on it.';
  if (branch.worktree !== null)
    return `Runs in its worktree ${shortPathOf(branch.worktree, git.home)} · safe`;
  if (branch.remote) return 'On the remote; made a local branch following it.';
  return 'No worktree yet.';
};

export const branchRowsOf = (data: Data): ReadonlyArray<BranchRow> => {
  const git = gitOf(data);
  if (git === null) return [];
  return git.branches.map((branch) => ({
    name: branch.name,
    caption: captionOf(branch, git),
    used: titlesOf(data, branch.sessions),
  }));
};

export const pickedBranchOf = (data: Data) =>
  branchOf(gitOf(data), data.model.where.branch);

export const basesOf = (data: Data) =>
  (gitOf(data)?.branches ?? []).map(({ name }) => name);

export const confirmOf = (draft: WhereDraft, git: Git | null) => {
  const branch = switches(draft, git);
  return branch === null || git === null || git.idle.length === 0
    ? null
    : { branch, sessions: git.idle };
};
