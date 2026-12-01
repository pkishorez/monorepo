import type { Entity } from '@kestack/std-toolkit/core';
import type { Project } from '../../plugin.ts';
import type { Store } from '../store/index.ts';

export const openProjects = (store: Store) => ({
  list: (after: Entity<Project> | null) => store.projects.changes(after),
});

export type Projects = ReturnType<typeof openProjects>;
