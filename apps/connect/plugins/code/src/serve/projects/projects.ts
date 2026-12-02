import { Clock, Effect, Semaphore } from 'effect';
import { type Entity, nextUlid } from '@kestack/std-toolkit/core';
import { Disk, Git } from '../../edges/index.ts';
import {
  FolderNotFound,
  type Project,
  ProjectNotFound,
  type Where,
} from '../../plugin.ts';
import type { Store } from '../store/index.ts';
import { openFolders } from './folders/index.ts';
import { openWhere, type Prepared, type Report } from './where/index.ts';

export interface StartInput {
  readonly project: string;
  readonly where: Where;
  readonly session: string;
  readonly confirmed: boolean;
}

export const openProjects = (store: Store) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const git = yield* Git;
    const folders = openFolders(disk);
    const where = openWhere(
      git,
      yield* disk.worktrees,
      Effect.map(store.sessions.all, (sessions) =>
        sessions.filter(
          ({ settledAt, state }) => settledAt === null || state === 'running',
        ),
      ),
      yield* disk.home,
    );
    const opening = yield* Semaphore.make(1);

    const found = (id: string) =>
      Effect.gen(function* () {
        const project = yield* store.projects.get(id);
        if (project === null)
          return yield* new ProjectNotFound({ project: id });
        const there = yield* disk.look(project.path);
        if (there._tag !== 'Folder')
          return yield* new FolderNotFound({ path: project.path });
        return project;
      });

    return {
      list: (after: Entity<Project> | null) => store.projects.changes(after),
      listFolder: folders.list,
      createFolder: folders.create,
      open: (path: string) =>
        opening.withPermits(1)(
          Effect.gen(function* () {
            const folder = yield* folders.open(path);
            const known = (yield* store.projects.all).find(
              ({ value }) => value.path === folder.path,
            );
            if (known !== undefined) return known;
            return yield* store.projects.insert({
              id: yield* nextUlid,
              ...folder,
              createdAt: yield* Clock.currentTimeMillis,
            });
          }),
        ),
      branches: (id: string) => Effect.flatMap(found(id), where.branches),
      start: <A, E, R>(
        input: StartInput,
        report: Report,
        start: (prepared: Prepared) => Effect.Effect<A, E, R>,
      ) =>
        Effect.flatMap(found(input.project), (project) =>
          where.start({ ...input, project }, report, start),
        ),
      nameBranch: where.nameBranch,
    };
  });

export type Projects = Effect.Success<ReturnType<typeof openProjects>>;
