import type { InstanceOf } from '@kestack/kabuki/types';
import type { WorktreeShape } from './shape.js';

type Model = InstanceOf<typeof WorktreeShape>['model'];

export const currentOf = (model: Model) =>
  model.worktrees?.find((one) => one.path === model.path) ?? null;

export const projectNameOf = (model: Model) =>
  model.worktrees
    ?.find((one) => one.main)
    ?.path.split('/')
    .at(-1) ?? null;

export const nameOf = (worktree: {
  readonly branch: string | null;
  readonly path: string;
}) => worktree.branch ?? `detached · ${worktree.path.split('/').at(-1) ?? ''}`;
