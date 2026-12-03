import { Effect, Layer } from 'effect';
import {
  Git,
  GitError,
  type GitFailure,
  type GitState,
  type Target,
} from '../contract/index.ts';

const FAKE_HOME = '/fake/home';
const FAKE_WORKTREES = '/fake/code/worktrees';

interface Tree {
  path: string;
  branch: string | null;
  commit: string | null;
  changed: boolean;
}

interface Repo {
  readonly trees: Array<Tree>;
  readonly local: Map<string, { commit: string; upstream: string | null }>;
  readonly remote: Map<string, string>;
}

type Step = 'switchTo' | 'addWorktree' | 'renameBranch';

interface Failing {
  readonly kind: GitFailure;
  readonly half: boolean;
}

export const FAKE_REPOS: ReadonlyArray<FakeRepo> = [
  {
    path: `${FAKE_HOME}/code/app`,
    branches: ['main', 'feature/login', 'fix/typo'],
    remote: ['origin/main', 'origin/release'],
    upstreams: { main: 'origin/main' },
    worktrees: { [`${FAKE_WORKTREES}/app/login`]: 'feature/login' },
  },
  {
    path: `${FAKE_HOME}/code/site`,
    branches: ['main', 'redesign'],
    changed: true,
  },
];

const within = (top: string, folder: string) =>
  folder === top || folder.startsWith(`${top}/`);

export const fakeGit = (seed: ReadonlyArray<FakeRepo> = FAKE_REPOS) => {
  let made = 0;
  const commit = () => `c${++made}`;
  const failing = new Map<Step, Failing>();
  const calls: Array<string> = [];

  const repos: Array<Repo> = seed.map((given) => {
    const names = given.empty ? [] : (given.branches ?? ['main']);
    const local = new Map(
      names.map((name) => [
        name,
        { commit: commit(), upstream: given.upstreams?.[name] ?? null },
      ]),
    );
    const branch =
      given.branch === undefined
        ? (names[0] ?? given.branches?.[0] ?? 'main')
        : given.branch;
    const treeOn = (path: string, on: string | null): Tree => ({
      path,
      branch: on,
      commit: on === null ? commit() : (local.get(on)?.commit ?? null),
      changed: false,
    });
    return {
      trees: [
        { ...treeOn(given.path, branch), changed: given.changed ?? false },
        ...Object.entries(given.worktrees ?? {}).map(([path, on]) =>
          treeOn(path, on),
        ),
      ],
      local,
      remote: new Map((given.remote ?? []).map((name) => [name, commit()])),
    };
  });

  const treeOf = (folder: string) =>
    repos
      .flatMap((repo) => repo.trees.map((tree) => ({ repo, tree })))
      .filter(({ tree }) => within(tree.path, folder))
      .sort((a, b) => b.tree.path.length - a.tree.path.length)[0] ?? null;

  const fail = (kind: GitFailure, detail: string) =>
    Effect.fail(new GitError({ kind, detail }));

  const failsNow = (step: Step) => {
    const found = failing.get(step);
    failing.delete(step);
    return found ?? null;
  };

  const commitOf = (repo: Repo, name: string) =>
    repo.local.get(name)?.commit ?? repo.remote.get(name) ?? null;

  const outIn = (repo: Repo, branch: string) =>
    repo.trees.find((tree) => tree.branch === branch) ?? null;

  const branchFor = (repo: Repo, to: Target): GitError | string => {
    if ('branch' in to) {
      if (!repo.local.has(to.branch))
        return new GitError({ kind: 'missing', detail: to.branch });
      if (outIn(repo, to.branch) !== null)
        return new GitError({ kind: 'busy', detail: to.branch });
      return to.branch;
    }
    if (repo.local.has(to.create))
      return new GitError({ kind: 'exists', detail: to.create });
    const from = commitOf(repo, to.from);
    if (from === null)
      return new GitError({ kind: 'missing', detail: to.from });
    repo.local.set(to.create, {
      commit: from,
      upstream: to.track ? to.from : null,
    });
    return to.create;
  };

  const git = Git.of({
    read: (folder) =>
      Effect.sync((): GitState | null => {
        const found = treeOf(folder);
        if (found === null) return null;
        const { repo, tree } = found;
        return {
          top: tree.path,
          branch: tree.branch,
          commit: tree.commit,
          changed: tree.changed,
          local: [...repo.local].map(([name, { commit, upstream }]) => ({
            name,
            commit,
            upstream,
          })),
          remote: [...repo.remote.keys()],
          worktrees: repo.trees.map(({ path, branch }) => ({ path, branch })),
        };
      }),
    switchTo: (folder, to) =>
      Effect.suspend(() => {
        calls.push(`switch ${JSON.stringify(to)}`);
        const found = treeOf(folder);
        if (found === null) return fail('other', 'not a git repository');
        const { repo, tree } = found;
        const failure = failsNow('switchTo');
        if (failure !== null && !failure.half)
          return fail(failure.kind, 'switch failed');
        if ('commit' in to) {
          tree.branch = null;
          tree.commit = to.commit;
          return Effect.void;
        }
        const branch = branchFor(repo, to);
        if (branch instanceof GitError) return Effect.fail(branch);
        tree.branch = branch;
        tree.commit = repo.local.get(branch)!.commit;
        return failure === null
          ? Effect.void
          : fail(failure.kind, 'switch failed');
      }),
    addWorktree: (folder, at, to) =>
      Effect.suspend(() => {
        calls.push(`worktree add ${at} ${JSON.stringify(to)}`);
        const found = treeOf(folder);
        if (found === null) return fail('other', 'not a git repository');
        const { repo } = found;
        const failure = failsNow('addWorktree');
        if (failure !== null && !failure.half)
          return fail(failure.kind, 'worktree add failed');
        if (repo.trees.some((tree) => tree.path === at))
          return fail('exists', `${at} already exists`);
        const branch = branchFor(repo, to);
        if (branch instanceof GitError) return Effect.fail(branch);
        repo.trees.push({
          path: at,
          branch,
          commit: repo.local.get(branch)!.commit,
          changed: false,
        });
        return failure === null
          ? Effect.void
          : fail(failure.kind, 'worktree add failed');
      }),
    removeWorktree: (folder, at) =>
      Effect.sync(() => {
        calls.push(`worktree remove ${at}`);
        const repo = treeOf(folder)?.repo;
        const index = repo?.trees.findIndex((tree) => tree.path === at) ?? -1;
        if (repo !== undefined && index > 0) repo.trees.splice(index, 1);
      }),
    dropBranch: (folder, name, at) =>
      Effect.sync(() => {
        calls.push(`branch drop ${name}`);
        const repo = treeOf(folder)?.repo;
        if (repo === undefined || outIn(repo, name) !== null) return;
        if (repo.local.get(name)?.commit === at) repo.local.delete(name);
      }),
    renameBranch: (folder, from, to) =>
      Effect.suspend(() => {
        calls.push(`branch rename ${from} ${to}`);
        const repo = treeOf(folder)?.repo;
        const failure = failsNow('renameBranch');
        if (failure !== null) return fail(failure.kind, 'rename failed');
        if (repo === undefined) return fail('other', 'not a git repository');
        const branch = repo.local.get(from);
        if (branch === undefined) return fail('missing', from);
        if (repo.local.has(to)) return fail('exists', to);
        repo.local.delete(from);
        repo.local.set(to, branch);
        for (const tree of repo.trees)
          if (tree.branch === from) tree.branch = to;
        return Effect.void;
      }),
    isBranchName: (_, name) =>
      Effect.succeed(
        name !== '' &&
          !name.startsWith('-') &&
          !name.endsWith('/') &&
          !name.endsWith('.lock') &&
          !/\.\.|\/\/|@\{|[\s~^:?*[\\]/.test(name),
      ),
  });

  return {
    layer: Layer.succeed(Git, git),
    failNext: (step: Step, kind: GitFailure, half = false) =>
      void failing.set(step, { kind, half }),
    setChanged: (folder: string, changed: boolean) => {
      const found = treeOf(folder);
      if (found !== null) found.tree.changed = changed;
    },
    calls: calls as ReadonlyArray<string>,
    read: (folder: string) => Effect.runSync(git.read(folder)),
  };
};

export interface FakeRepo {
  readonly path: string;
  readonly branches?: ReadonlyArray<string>;
  readonly branch?: string | null;
  readonly remote?: ReadonlyArray<string>;
  readonly upstreams?: Readonly<Record<string, string>>;
  readonly worktrees?: Readonly<Record<string, string>>;
  readonly changed?: boolean;
  readonly empty?: boolean;
}

export type FakeGit = ReturnType<typeof fakeGit>;
