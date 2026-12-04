import type { Branch, Branches, Session } from '../../../../contract/index.ts';
import type { GitState } from '../../../services/git/contract/index.ts';
import { belowOf, isInside, joinPath } from './paths.ts';

const treeOf = (state: GitState, folder: string) =>
  state.worktrees
    .filter(({ path }) => isInside(path, folder))
    .reduce<GitState['worktrees'][number] | null>(
      (best, tree) =>
        best === null || tree.path.length > best.path.length ? tree : best,
      null,
    );

export const sessionsIn = (
  state: GitState,
  sessions: ReadonlyArray<Session>,
  top: string,
) => {
  const there = sessions.filter(
    ({ folder }) => treeOf(state, folder)?.path === top,
  );
  return {
    running: there
      .filter(({ state }) => state === 'running')
      .map(({ id }) => id),
    idle: there.filter(({ state }) => state !== 'running').map(({ id }) => id),
  };
};

export const localName = (remote: string) =>
  remote.slice(remote.indexOf('/') + 1);

export const describe = (
  state: GitState,
  folder: string,
  sessions: ReadonlyArray<Session>,
  home: string,
): Branches => {
  const below = belowOf(state.top, folder);
  const local = state.local.map(({ name }) => name);
  const named = [
    ...(state.branch !== null ? [state.branch] : []),
    ...local.filter((name) => name !== state.branch),
  ];
  const main = sessionsIn(state, sessions, state.top);
  const branchOf = (name: string): Branch => {
    if (name === state.branch)
      return {
        name,
        remote: false,
        worktree: null,
        sessions: [...main.running, ...main.idle],
      };
    const tree = state.worktrees.find(({ branch }) => branch === name);
    if (tree === undefined)
      return { name, remote: false, worktree: null, sessions: [] };
    const there = sessionsIn(state, sessions, tree.path);
    return {
      name,
      remote: false,
      worktree: joinPath(tree.path, below),
      sessions: [...there.running, ...there.idle],
    };
  };
  return {
    _tag: 'Git',
    home,
    current: state.branch,
    empty: state.commit === null,
    changed: state.changed,
    running: main.running,
    idle: main.idle,
    branches: [
      ...named.map(branchOf),
      ...state.remote
        .filter((name) => !local.includes(localName(name)))
        .map((name) => ({ name, remote: true, worktree: null, sessions: [] })),
    ],
  };
};
