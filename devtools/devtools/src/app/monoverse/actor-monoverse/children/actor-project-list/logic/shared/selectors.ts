import type { InstanceOf } from '@kestack/kabuki/types';

import type { ProjectEntry } from '../../../../../server/rpc/projects/contract/index.js';
import type { ProjectListShape } from './shape.js';

export interface ListedProject {
  readonly project: ProjectEntry;
  readonly removed: boolean;
  readonly problem: string | null;
}

export const listedOf = ({
  model,
  props,
}: Pick<
  InstanceOf<typeof ProjectListShape>,
  'model' | 'props'
>): ReadonlyArray<ListedProject> | null => {
  if (props.projects === null) return null;
  const removed = new Map(model.removed.map((each) => [each.project.id, each]));
  const listed = props.projects.map((project) => ({
    project,
    removed: false,
    problem: removed.get(project.id)?.problem ?? null,
  }));
  const live = new Set(props.projects.map(({ id }) => id));
  const gone = model.removed
    .filter(({ project }) => !live.has(project.id))
    .map(({ project, problem }) => ({ project, removed: true, problem }));
  return [...listed, ...gone].sort(
    (one, other) => other.project.addedAt - one.project.addedAt,
  );
};
