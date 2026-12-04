import { Clock, Effect } from 'effect';
import type { OperationsOf } from '@kestack/kabuki/types';
import { nextUlid } from '@kestack/std-toolkit/core';
import { FolderNotFound, ProjectNotFound } from '../../../../contract/index.ts';
import { projects, sessions } from '../../../db/index.ts';
import { Disk } from '../../../services/disk/contract/index.ts';
import { Git } from '../../../services/git/contract/index.ts';
import type { CodeShape } from '../shared/index.ts';
import { type Asking, holding, synced, told } from './asking.ts';
import { openFolders } from './folders.ts';
import { openWhere } from './where.ts';

const OPENING = 'opening a Project';

export const unsettled = Effect.map(sessions.all, (all) =>
  all.filter(
    ({ settledAt, state }) => settledAt === null || state === 'running',
  ),
);

export const whereOf = (self: Asking) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    return openWhere(
      yield* Git,
      yield* disk.worktrees,
      unsettled,
      yield* disk.home,
      holding(self),
    );
  });

export const projectOf = (id: string) =>
  Effect.gen(function* () {
    const project = yield* projects.get(id);
    if (project === null) return yield* new ProjectNotFound({ project: id });
    const there = yield* (yield* Disk).look(project.path);
    if (there._tag !== 'Folder')
      return yield* new FolderNotFound({ path: project.path });
    return project;
  });

export const projectOperations = {
  projects: (self, { after }) =>
    synced(self, projects.after, ({ model }) => model.projectsAt)(after),
  listFolder: (_, { path, query }) =>
    Effect.flatMap(Disk, (disk) => openFolders(disk).list(path, query)),
  createFolder: (_, { parent, name }) =>
    Effect.flatMap(Disk, (disk) => openFolders(disk).create(parent, name)),
  openProject: (self, { path }) =>
    Effect.gen(function* () {
      const folder = yield* openFolders(yield* Disk).open(path);
      return yield* holding(self)(OPENING)(
        Effect.gen(function* () {
          const known = (yield* projects.all).find(
            ({ value }) => value.path === folder.path,
          );
          if (known !== undefined) return known;
          return yield* projects
            .insert({
              id: yield* nextUlid,
              ...folder,
              createdAt: yield* Clock.currentTimeMillis,
            })
            .pipe(told(self, { _tag: 'ProjectsChanged' }));
        }),
      );
    }),
  branches: (self, { project }) =>
    Effect.gen(function* () {
      const found = yield* projectOf(project);
      return yield* (yield* whereOf(self)).branches(found);
    }),
} satisfies OperationsOf<typeof CodeShape>;
