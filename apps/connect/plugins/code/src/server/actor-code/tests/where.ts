import {
  Context,
  Effect,
  Layer,
  Option,
  type Scope,
  Semaphore,
  Stream,
} from 'effect';
import { FakeWorld } from '@kestack/kabuki/fake';
import type {
  Project,
  Session,
  StartStep,
  Where,
} from '../../../contract/index.ts';
import { type CodeTable, projects, sessions } from '../../db/index.ts';
import { Disk } from '../../services/disk/contract/index.ts';
import { diskInMemory } from '../../services/disk/memory/index.ts';
import { Git } from '../../services/git/contract/index.ts';
import {
  type FakeRepo,
  git,
  type Repos,
  reposOf,
} from '../../services/git/fake/index.ts';
import { sessionOf, withTable } from '../../tests/world.ts';
import { openFolders } from '../logic/operations/folders.ts';
import { projectOf, unsettled } from '../logic/operations/projects.ts';
import { openWhere, type Prepared } from '../logic/operations/where.ts';

export const HOME = '/fake/home';
export const APP = `${HOME}/app`;
export const WORKTREES = '/fake/code/worktrees';

export const REPO: FakeRepo = {
  path: APP,
  branches: ['main', 'feature', 'fix'],
  remote: ['origin/main', 'origin/release', 'origin/fix'],
  upstreams: { main: 'origin/main' },
  worktrees: { [`${WORKTREES}/old/feature`]: 'feature' },
};

type Step = 'switchTo' | 'addWorktree' | 'renameBranch';

type Kind =
  | 'changes'
  | 'exists'
  | 'missing'
  | 'busy'
  | 'locked'
  | 'badName'
  | 'other';

const lockOf = () => {
  const held = new Map<string, Semaphore.Semaphore>();
  return (key: string) =>
    <A, E, R>(effect: Effect.Effect<A, E, R>) => {
      const one = held.get(key) ?? Semaphore.makeUnsafe(1);
      held.set(key, one);
      return one.withPermits(1)(effect);
    };
};

const opened = (repos: ReadonlyArray<FakeRepo>, open: string) =>
  Effect.gen(function* () {
    const world = FakeWorld.make([git], {
      start: { 'code.git': reposOf(repos) },
    });
    const services = yield* Layer.build(
      Layer.merge(
        world.layer,
        diskInMemory({ folders: [APP, `${APP}/web`, `${HOME}/notes`] }),
      ),
    );
    const disk = Context.get(services, Disk);
    const repo = Context.get(services, Git);
    const where = openWhere(
      repo,
      yield* disk.worktrees,
      unsettled,
      yield* disk.home,
      lockOf(),
    );
    const folder = yield* openFolders(disk).open(open);
    const project: Project = yield* projects
      .insert({
        id: 'P1',
        ...folder,
        createdAt: 1,
      })
      .pipe(Effect.map(({ value }) => value));
    return {
      where,
      project,
      read: repo.read,
      calls: Effect.map(Stream.runHead(world.fakes), (fakes) => {
        const now = Option.getOrThrow(fakes).find(
          ({ name }) => name === 'code.git',
        );
        return (now!.value as Repos).calls;
      }),
      failNext: (step: Step, kind: Kind, half = false) =>
        Effect.orDie(
          world.control('code.git', 'FailNext', { step, kind, half }),
        ),
      branches: (id: string) =>
        Effect.flatMap(
          Effect.provideService(projectOf(id), Disk, disk),
          where.branches,
        ),
      session: (id: string, folder: string, state: Session['state'] = 'idle') =>
        sessions.insert(sessionOf(id, { project: project.id, folder, state })),
    };
  });

export type World = Effect.Success<ReturnType<typeof opened>>;

export const inWorld = <A, E>(
  repos: ReadonlyArray<FakeRepo>,
  test: (world: World) => Effect.Effect<A, E, Scope.Scope | CodeTable>,
  open = '~/app',
) => withTable(Effect.flatMap(opened(repos, open), test));

export const startAt = (
  world: World,
  where: Where,
  options: {
    readonly id?: string;
    readonly confirmed?: boolean;
    readonly start?: (
      prepared: Prepared,
    ) => Effect.Effect<unknown, string, CodeTable>;
  } = {},
) =>
  Effect.gen(function* () {
    const steps: Array<string> = [];
    const id = options.id ?? 'S1';
    const prepared = yield* world.where.start(
      {
        project: world.project,
        where,
        session: id,
        confirmed: options.confirmed ?? false,
      },
      (step: Extract<StartStep, { _tag: 'Step' }>) =>
        Effect.sync(() => void steps.push(`${step.step} ${step.state}`)),
      (prepared) =>
        Effect.as(
          options.start?.(prepared) ??
            world.session(id, prepared.folder, 'running'),
          prepared,
        ),
    );
    return { steps, prepared };
  });
