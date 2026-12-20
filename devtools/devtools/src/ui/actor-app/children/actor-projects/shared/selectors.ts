import type { InstanceOf } from '@kestack/kabuki/types';
import type { ProjectsShape } from '../shape.js';

type Data = InstanceOf<typeof ProjectsShape>['data'];
type Read = Data['known']['value'];
type PullRequestsRead = Data['pullRequests']['value'];
type Project = ReturnType<typeof projectsOf>[number];

interface Seen {
  readonly data?: {
    readonly known?: { readonly value: Read };
    readonly pullRequests?: { readonly value: PullRequestsRead };
  };
}

const NONE = [] as const;

export const readOf = ({ data }: Seen): Read =>
  data?.known?.value ?? { _tag: 'Pending' };

const knownOf = (seen: Seen) => {
  const read = readOf(seen);
  return read._tag === 'Pending' ? undefined : (read.value ?? undefined);
};

export const projectsOf = (seen: Seen) => knownOf(seen)?.projects ?? NONE;

const counted = (count: number, one: string) =>
  `${count} ${count === 1 ? one : `${one}s`}`;

export const captionOf = (seen: Seen, project: Project) => {
  if (!project.found) return 'Folder not found';
  const apps = (knownOf(seen)?.kept ?? NONE).filter(
    ({ where }) => where.repository === project.folder,
  ).length;
  return `${counted(project.worktrees, 'worktree')} · ${counted(apps, 'Fake App')}`;
};

export const pullRequestsReadOf = ({ data }: Seen): PullRequestsRead =>
  data?.pullRequests?.value ?? { _tag: 'Pending' };

export const pullRequestsShownOf = (seen: Seen) =>
  readOf(seen)._tag === 'Pending' || projectsOf(seen).length > 0;

export const pullRequestsOf = (seen: Seen) => {
  const read = pullRequestsReadOf(seen);
  return read._tag === 'Pending' ? NONE : (read.value?.projects ?? NONE);
};
