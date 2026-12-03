import { Effect, Layer, type Scope } from 'effect';
import type { Project, Session, StartStep, Where } from '../../../../plugin.ts';
import { sessionOf, withStore } from '../../../tests/world.ts';
import { fakeDisk } from '../../disk/fake/index.ts';
import { type FakeRepo, fakeGit } from '../../git/fake/index.ts';
import type { StoreService } from '../../store/contract/index.ts';
import type { Prepared, ProjectsService } from '../contract/index.ts';
import { openProjects } from '../real/projects.ts';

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

export interface World {
  readonly store: StoreService;
  readonly git: ReturnType<typeof fakeGit>;
  readonly projects: ProjectsService;
  readonly project: Project;
  readonly session: (
    id: string,
    folder: string,
    state?: Session['state'],
  ) => Effect.Effect<unknown>;
}

export const inWorld = <A, E>(
  repos: ReadonlyArray<FakeRepo>,
  test: (world: World) => Effect.Effect<A, E, Scope.Scope>,
  open = '~/app',
) =>
  withStore((store) =>
    Effect.gen(function* () {
      const git = fakeGit(repos);
      const edges = yield* Layer.build(
        Layer.merge(
          fakeDisk([], {
            folders: [APP, `${APP}/web`, `${HOME}/notes`],
          }),
          git.layer,
        ),
      );
      const projects = yield* openProjects(store).pipe(
        Effect.provideContext(edges),
      );
      const project = (yield* projects.open(open)).value;
      return yield* test({
        store,
        git,
        projects,
        project,
        session: (id, folder, state = 'idle') =>
          store.sessions.insert(
            sessionOf(id, { project: project.id, folder, state }),
          ),
      });
    }),
  );

export const startAt = (
  world: World,
  where: Where,
  options: {
    readonly id?: string;
    readonly confirmed?: boolean;
    readonly start?: (prepared: Prepared) => Effect.Effect<unknown, string>;
  } = {},
) =>
  Effect.gen(function* () {
    const steps: Array<string> = [];
    const id = options.id ?? 'S1';
    const prepared = yield* world.projects.start(
      {
        project: world.project.id,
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
