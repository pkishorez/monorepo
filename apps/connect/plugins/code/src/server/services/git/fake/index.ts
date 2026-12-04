import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  Git,
  GitError,
  type GitFailure,
  type GitState,
  type Target,
} from '../contract/index.ts';

const FAKE_HOME = '/fake/home';
const FAKE_WORKTREES = '/fake/code/worktrees';

const Failure = Schema.Literals([
  'changes',
  'exists',
  'missing',
  'busy',
  'locked',
  'badName',
  'other',
]);

const Step = Schema.Literals(['switchTo', 'addWorktree', 'renameBranch']);

const Tree = Schema.Struct({
  path: Schema.String,
  branch: Schema.NullOr(Schema.String),
  commit: Schema.NullOr(Schema.String),
  changed: Schema.Boolean,
});

const Repo = Schema.Struct({
  trees: Schema.Array(Tree),
  local: Schema.Record(
    Schema.String,
    Schema.Struct({
      commit: Schema.String,
      upstream: Schema.NullOr(Schema.String),
    }),
  ),
  remote: Schema.Record(Schema.String, Schema.String),
});

export const Repos = Schema.Struct({
  repos: Schema.Array(Repo),
  made: Schema.Finite,
  failing: Schema.Record(
    Schema.String,
    Schema.Struct({ kind: Failure, half: Schema.Boolean }),
  ),
  calls: Schema.Array(Schema.String),
});

type Draft = {
  -readonly [K in keyof Repos]: Repos[K] extends ReadonlyArray<infer T>
    ? Array<Mutable<T>>
    : Mutable<Repos[K]>;
};

type Mutable<T> = { -readonly [K in keyof T]: Mutable<T[K]> };

type Tree = Mutable<typeof Tree.Type>;
type Repo = Mutable<typeof Repo.Type>;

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

export const reposOf = (seed: ReadonlyArray<FakeRepo>): Repos => {
  let made = 0;
  const commit = () => `c${++made}`;
  const repos = seed.map((given): Repo => {
    const names = given.empty ? [] : (given.branches ?? ['main']);
    const local: Repo['local'] = {};
    for (const name of names)
      local[name] = {
        commit: commit(),
        upstream: given.upstreams?.[name] ?? null,
      };
    const branch =
      given.branch === undefined
        ? (names[0] ?? given.branches?.[0] ?? 'main')
        : given.branch;
    const treeOn = (path: string, on: string | null): Tree => ({
      path,
      branch: on,
      commit: on === null ? commit() : (local[on]?.commit ?? null),
      changed: false,
    });
    const trees = [
      { ...treeOn(given.path, branch), changed: given.changed ?? false },
      ...Object.entries(given.worktrees ?? {}).map(([path, on]) =>
        treeOn(path, on),
      ),
    ];
    const remote: Repo['remote'] = {};
    for (const name of given.remote ?? []) remote[name] = commit();
    return { trees, local, remote };
  });
  return { repos, made, failing: {}, calls: [] };
};

const within = (top: string, folder: string) =>
  folder === top || folder.startsWith(`${top}/`);

const treeOf = (now: Draft, folder: string) =>
  now.repos
    .flatMap((repo) => repo.trees.map((tree) => ({ repo, tree })))
    .filter(({ tree }) => within(tree.path, folder))
    .sort((a, b) => b.tree.path.length - a.tree.path.length)[0] ?? null;

const failsNow = (now: Draft, step: typeof Step.Type) => {
  const found = now.failing[step];
  delete now.failing[step];
  return found ?? null;
};

const commitOf = (repo: Repo, name: string) =>
  repo.local[name]?.commit ?? repo.remote[name] ?? null;

const outIn = (repo: Repo, branch: string) =>
  repo.trees.find((tree) => tree.branch === branch) ?? null;

const branchFor = (repo: Repo, to: Target): GitError | string => {
  if ('branch' in to) {
    if (repo.local[to.branch] === undefined)
      return new GitError({ kind: 'missing', detail: to.branch });
    if (outIn(repo, to.branch) !== null)
      return new GitError({ kind: 'busy', detail: to.branch });
    return to.branch;
  }
  if (repo.local[to.create] !== undefined)
    return new GitError({ kind: 'exists', detail: to.create });
  const from = commitOf(repo, to.from);
  if (from === null) return new GitError({ kind: 'missing', detail: to.from });
  repo.local[to.create] = {
    commit: from,
    upstream: to.track ? to.from : null,
  };
  return to.create;
};

const failure = (kind: GitFailure, detail: string) =>
  new GitError({ kind, detail });

const readOf = (now: Draft, folder: string): GitState | null => {
  const found = treeOf(now, folder);
  if (found === null) return null;
  const { repo, tree } = found;
  return {
    top: tree.path,
    branch: tree.branch,
    commit: tree.commit,
    changed: tree.changed,
    local: Object.entries(repo.local).map(([name, { commit, upstream }]) => ({
      name,
      commit,
      upstream,
    })),
    remote: Object.keys(repo.remote),
    worktrees: repo.trees.map(({ path, branch }) => ({ path, branch })),
  };
};

const NONE = Schema.Struct({});

export const git = Fake.make({
  name: 'code.git',
  state: Repos,
  initial: reposOf(FAKE_REPOS),
  controls: {
    FailNext: Fake.control(
      Repos,
      Schema.Struct({ step: Step, kind: Failure, half: Schema.Boolean }),
      ({ step, kind, half }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          failing: { ...now.failing, [step]: { kind, half } },
        })),
    ),
    SetChanged: Fake.control(
      Repos,
      Schema.Struct({ folder: Schema.String, changed: Schema.Boolean }),
      ({ folder, changed }, state) =>
        Effect.flatMap(SubscriptionRef.get(state), (now) => {
          const draft = structuredClone(now) as Draft;
          const found = treeOf(draft, folder);
          if (found === null)
            return Effect.fail(`${folder} is in no repository`);
          found.tree.changed = changed;
          return SubscriptionRef.set(state, draft);
        }),
    ),
    ForgetCalls: Fake.control(Repos, NONE, (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, calls: [] })),
    ),
  },
  layer: (state) => {
    const change = <A>(write: (now: Draft) => A) =>
      SubscriptionRef.modify(state, (now): [A, Repos] => {
        const draft = structuredClone(now) as Draft;
        return [write(draft), draft];
      });
    const settle = <A>(write: (now: Draft) => GitError | A) =>
      Effect.flatMap(change(write), (result) =>
        result instanceof GitError ? Effect.fail(result) : Effect.void,
      );
    return Layer.succeed(
      Git,
      Git.of({
        read: (folder) =>
          Effect.map(SubscriptionRef.get(state), (now) =>
            readOf(structuredClone(now) as Draft, folder),
          ),
        switchTo: (folder, to) =>
          settle((now) => {
            now.calls.push(`switch ${JSON.stringify(to)}`);
            const found = treeOf(now, folder);
            if (found === null) return failure('other', 'not a git repository');
            const { repo, tree } = found;
            const failing = failsNow(now, 'switchTo');
            if (failing !== null && !failing.half)
              return failure(failing.kind, 'switch failed');
            if ('commit' in to) {
              tree.branch = null;
              tree.commit = to.commit;
              return undefined;
            }
            const branch = branchFor(repo, to);
            if (branch instanceof GitError) return branch;
            tree.branch = branch;
            tree.commit = repo.local[branch]!.commit;
            return failing === null
              ? undefined
              : failure(failing.kind, 'switch failed');
          }),
        addWorktree: (folder, at, to) =>
          settle((now) => {
            now.calls.push(`worktree add ${at} ${JSON.stringify(to)}`);
            const found = treeOf(now, folder);
            if (found === null) return failure('other', 'not a git repository');
            const { repo } = found;
            const failing = failsNow(now, 'addWorktree');
            if (failing !== null && !failing.half)
              return failure(failing.kind, 'worktree add failed');
            if (repo.trees.some((tree) => tree.path === at))
              return failure('exists', `${at} already exists`);
            const branch = branchFor(repo, to);
            if (branch instanceof GitError) return branch;
            repo.trees.push({
              path: at,
              branch,
              commit: repo.local[branch]!.commit,
              changed: false,
            });
            return failing === null
              ? undefined
              : failure(failing.kind, 'worktree add failed');
          }),
        removeWorktree: (folder, at) =>
          change((now) => {
            now.calls.push(`worktree remove ${at}`);
            const repo = treeOf(now, folder)?.repo;
            const index =
              repo?.trees.findIndex((tree) => tree.path === at) ?? -1;
            if (repo !== undefined && index > 0) repo.trees.splice(index, 1);
          }),
        dropBranch: (folder, name, commit) =>
          change((now) => {
            now.calls.push(`branch drop ${name}`);
            const repo = treeOf(now, folder)?.repo;
            if (repo === undefined || outIn(repo, name) !== null) return;
            if (repo.local[name]?.commit === commit) delete repo.local[name];
          }),
        renameBranch: (folder, from, to) =>
          settle((now) => {
            now.calls.push(`branch rename ${from} ${to}`);
            const repo = treeOf(now, folder)?.repo;
            const failing = failsNow(now, 'renameBranch');
            if (failing !== null) return failure(failing.kind, 'rename failed');
            if (repo === undefined)
              return failure('other', 'not a git repository');
            const branch = repo.local[from];
            if (branch === undefined) return failure('missing', from);
            if (repo.local[to] !== undefined) return failure('exists', to);
            delete repo.local[from];
            repo.local[to] = branch;
            for (const tree of repo.trees)
              if (tree.branch === from) tree.branch = to;
            return undefined;
          }),
        isBranchName: (_, name) =>
          Effect.succeed(
            name !== '' &&
              !name.startsWith('-') &&
              !name.endsWith('/') &&
              !name.endsWith('.lock') &&
              !/\.\.|\/\/|@\{|[\s~^:?*[\\]/.test(name),
          ),
      }),
    );
  },
});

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

export type Repos = typeof Repos.Type;
