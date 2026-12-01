import { Effect, Exit, Semaphore } from 'effect';
import type { Git, GitState, Target } from '../../../edges/index.ts';
import {
  type GitFailed,
  type Project,
  type Session,
  type StartStep,
  SwitchNotConfirmed,
  type Where,
  WhereBlocked,
} from '../../../plugin.ts';
import { belowOf, joinPath } from '../folders/paths.ts';
import { describe, localName, sessionsIn } from './branches.ts';
import { type Doing, failedAs } from './words.ts';

export interface WhereInput {
  readonly project: Project;
  readonly where: Where;
  readonly session: string;
  readonly confirmed: boolean;
}

export interface Prepared {
  readonly folder: string;
  readonly branch: string | null;
  readonly unnamed: boolean;
}

export type Report = (
  step: Extract<StartStep, { _tag: 'Step' }>,
) => Effect.Effect<void>;

type Plan =
  | { readonly _tag: 'Stay'; readonly prepared: Prepared }
  | {
      readonly _tag: 'Switch';
      readonly to: Target;
      readonly back: { readonly branch: string } | { readonly commit: string };
      readonly prepared: Prepared & { readonly branch: string };
    }
  | {
      readonly _tag: 'Worktree';
      readonly at: string;
      readonly to: Target;
      readonly prepared: Prepared & { readonly branch: string };
    };

const NOT_GIT =
  'This folder is not a git repository, so a Session runs in it as it is.';
const RUNNING =
  'A Session is running in the main folder. Wait for it to finish, or open the branch in a worktree.';
const CHANGED =
  'The main folder has uncommitted changes. Commit or stash them first, or open the branch in a worktree.';
const EMPTY =
  'This Project has no commits yet, so there is nothing to branch from.';

const blocked = (why: string, sessions: ReadonlyArray<string> = []) =>
  Effect.fail(new WhereBlocked({ why, sessions }));

const stay = (folder: string, branch: string | null): Plan => ({
  _tag: 'Stay',
  prepared: { folder, branch, unnamed: false },
});

const has = (state: GitState, name: string) =>
  state.local.some((branch) => branch.name === name);

const existing = (state: GitState, name: string): Target | string => {
  if (has(state, name) || name === state.branch) return { branch: name };
  if (!state.remote.includes(name))
    return `There is no branch ${name} in this Project.`;
  const short = localName(name);
  const local = state.local.find((branch) => branch.name === short);
  if (local === undefined) return { create: short, from: name, track: true };
  return local.upstream === name
    ? { branch: short }
    : `A local branch ${short} already exists that does not follow ${name}.`;
};

const nameOfTarget = (to: Target) => ('branch' in to ? to.branch : to.create);

export const planOf = (
  git: Git['Service'],
  input: WhereInput,
  state: GitState | null,
  sessions: ReadonlyArray<Session>,
  worktrees: string,
) =>
  Effect.gen(function* () {
    const { project, where } = input;
    if (state === null)
      return where._tag === 'Here'
        ? stay(project.path, null)
        : yield* blocked(NOT_GIT);
    if (where._tag === 'Here') return stay(project.path, state.branch);
    const below = belowOf(state.top, project.path);
    const main = sessionsIn(state, sessions, state.top);

    const switching = (to: Target, unnamed: boolean) =>
      Effect.gen(function* () {
        const branch = nameOfTarget(to);
        if (main.running.length > 0)
          return yield* blocked(RUNNING, main.running);
        if (state.changed) return yield* blocked(CHANGED);
        if (main.idle.length > 0 && !input.confirmed)
          return yield* new SwitchNotConfirmed({ branch, sessions: main.idle });
        const back =
          state.branch !== null
            ? { branch: state.branch }
            : state.commit !== null
              ? { commit: state.commit }
              : null;
        if (back === null) return yield* blocked(EMPTY);
        return {
          _tag: 'Switch',
          to,
          back,
          prepared: { folder: project.path, branch, unnamed },
        } satisfies Plan;
      });

    const inWorktree = (to: Target, unnamed: boolean): Plan => {
      const at = joinPath(
        worktrees,
        `${project.id}/${input.session.toLowerCase()}`,
      );
      return {
        _tag: 'Worktree',
        at,
        to,
        prepared: {
          folder: joinPath(at, below),
          branch: nameOfTarget(to),
          unnamed,
        },
      };
    };

    if (where._tag === 'Branch') {
      const to = existing(state, where.branch);
      if (typeof to === 'string') return yield* blocked(to);
      const branch = nameOfTarget(to);
      if (branch === state.branch) return stay(project.path, branch);
      const tree = state.worktrees.find((each) => each.branch === branch);
      if (tree !== undefined) return stay(joinPath(tree.path, below), branch);
      return where.worktree
        ? inWorktree(to, false)
        : yield* switching(to, false);
    }

    const typed = where.name?.trim() ?? '';
    const name = typed === '' ? `code/${input.session.toLowerCase()}` : typed;
    if (!(yield* git.isBranchName(project.path, name)))
      return yield* blocked(`${name} cannot be a branch name.`);
    if (has(state, name))
      return yield* blocked(
        `A branch named ${name} already exists. Pick it as an existing branch instead.`,
      );
    if (where.base === state.branch && state.commit === null)
      return yield* blocked(EMPTY);
    if (!has(state, where.base) && !state.remote.includes(where.base))
      return yield* blocked(
        `There is no branch ${where.base} in this Project.`,
      );
    const to: Target = { create: name, from: where.base, track: false };
    return where.worktree
      ? inWorktree(to, typed === '')
      : yield* switching(to, typed === '');
  });

const undo = (git: Git['Service'], folder: string, plan: Plan) =>
  Effect.gen(function* () {
    if (plan._tag === 'Stay') return;
    if (plan._tag === 'Worktree') yield* git.removeWorktree(folder, plan.at);
    if (plan._tag === 'Switch') {
      const now = yield* git.read(folder);
      const moved =
        now !== null &&
        ('commit' in plan.back
          ? now.branch !== null || now.commit !== plan.back.commit
          : now.branch !== nameOfTarget(plan.back));
      if (moved)
        yield* git
          .switchTo(folder, plan.back)
          .pipe(
            Effect.catch((error) =>
              Effect.logWarning(
                'could not switch the main folder back',
                error.detail,
              ),
            ),
          );
    }
    if (!('create' in plan.to)) return;
    const made = plan.to.create;
    const after = yield* git.read(folder);
    const branch = after?.local.find(({ name }) => name === made);
    if (branch !== undefined)
      yield* git.dropBranch(folder, made, branch.commit);
  });

const STEPS: Readonly<
  Record<
    Exclude<Plan['_tag'], 'Stay'>,
    readonly [Extract<StartStep, { _tag: 'Step' }>['step'], Doing]
  >
> = {
  Switch: ['switchingBranch', 'switching'],
  Worktree: ['makingWorktree', 'worktree'],
};

const carryOut = (
  git: Git['Service'],
  folder: string,
  plan: Plan,
  report: Report,
): Effect.Effect<Prepared, GitFailed> => {
  if (plan._tag === 'Stay') return Effect.succeed(plan.prepared);
  const [step, doing] = STEPS[plan._tag];
  const run =
    plan._tag === 'Switch'
      ? git.switchTo(folder, plan.to)
      : git.addWorktree(folder, plan.at, plan.to);
  return Effect.gen(function* () {
    yield* report({ _tag: 'Step', step, state: 'running' });
    yield* Effect.catch(run, failedAs(doing, plan.prepared.branch));
    yield* report({ _tag: 'Step', step, state: 'done' });
    return plan.prepared;
  });
};

const SLUG_MAX = 40;
const MOST_TRIES = 100;

export const slugOf = (title: string) => {
  const slug = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length <= SLUG_MAX) return slug;
  const cut = slug.slice(0, SLUG_MAX + 1);
  const end = cut.lastIndexOf('-');
  return (end > 0 ? cut.slice(0, end) : slug.slice(0, SLUG_MAX)).replace(
    /-+$/,
    '',
  );
};

export const openWhere = (
  git: Git['Service'],
  worktrees: string,
  sessions: Effect.Effect<ReadonlyArray<Session>>,
  home: string,
) => {
  const locks = new Map<string, Semaphore.Semaphore>();
  const lockOf = (key: string) => {
    const known = locks.get(key);
    if (known !== undefined) return known;
    const made = Semaphore.makeUnsafe(1);
    locks.set(key, made);
    return made;
  };

  return {
    branches: (project: Project) =>
      Effect.gen(function* () {
        const state = yield* git.read(project.path);
        if (state === null) return { _tag: 'NotGit' } as const;
        return describe(state, project.path, yield* sessions, home);
      }),

    start: <A, E, R>(
      input: WhereInput,
      report: Report,
      start: (prepared: Prepared) => Effect.Effect<A, E, R>,
    ) =>
      Effect.gen(function* () {
        const folder = input.project.path;
        const first = yield* git.read(folder);
        const lock = lockOf(first?.worktrees[0]?.path ?? folder);
        return yield* lock.withPermits(1)(
          Effect.gen(function* () {
            const plan = yield* planOf(
              git,
              input,
              yield* git.read(folder),
              yield* sessions,
              worktrees,
            );
            return yield* carryOut(git, folder, plan, report).pipe(
              Effect.flatMap(start),
              Effect.onExit((exit) =>
                Exit.isSuccess(exit) ? Effect.void : undo(git, folder, plan),
              ),
            );
          }),
        );
      }),

    nameBranch: (folder: string, branch: string, title: string) =>
      Effect.gen(function* () {
        const slug = slugOf(title);
        const state = yield* git.read(folder);
        const own = state?.local.find(({ name }) => name === branch);
        if (
          slug === '' ||
          state === null ||
          own === undefined ||
          own.upstream !== null
        )
          return branch;
        const taken = new Set(state.local.map(({ name }) => name));
        for (let tries = 1; tries <= MOST_TRIES; tries++) {
          const name = tries === 1 ? `code/${slug}` : `code/${slug}-${tries}`;
          if (name === branch) return branch;
          if (taken.has(name)) continue;
          const renamed = yield* Effect.result(
            git.renameBranch(folder, branch, name),
          );
          if (renamed._tag === 'Success') return name;
          if (renamed.failure.kind !== 'exists') {
            yield* Effect.logWarning(
              `could not rename ${branch}`,
              renamed.failure.detail,
            );
            return branch;
          }
        }
        return branch;
      }),
  };
};

export type OpenWhere = ReturnType<typeof openWhere>;
